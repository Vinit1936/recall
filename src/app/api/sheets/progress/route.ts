// POST /api/sheets/progress — toggle sheet checkbox completion and/or 1-click track in Recall

import type { NextRequest } from 'next/server';
import type { Difficulty, Platform } from '@prisma/client';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { getSheetBySlug } from '@/data/sheets';
import { addDays, getInitialSchedule } from '@/lib/scheduling';
import {
  buildItemUserState,
  findSheetItem,
  resolveSafeProblemNumber,
  type UserProblemSnapshot,
} from '@/lib/sheets/server';

const VALID_PLATFORMS = new Set([
  'LEETCODE',
  'CODEFORCES',
  'GFG',
  'HACKERRANK',
  'CODECHEF',
  'TUF',
  'CODINGNINJAS',
  'OTHER',
]);
const VALID_DIFFICULTIES = new Set(['EASY', 'MEDIUM', 'HARD']);

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.user.id;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const {
      sheetSlug,
      itemId,
      canonicalKey: rawCanonicalKey,
      completed: rawCompleted,
      bookmarked: rawBookmarked,
      trackInRecall = false,
      solvedPreset,
      dateSolved: rawDateSolved,
      notes,
      fallbackMeta,
    } = body as {
      sheetSlug?: string;
      itemId?: string;
      canonicalKey?: string;
      completed?: boolean;
      bookmarked?: boolean;
      trackInRecall?: boolean;
      solvedPreset?: 'today' | '3d_ago' | '7d_ago';
      dateSolved?: string;
      notes?: string;
      fallbackMeta?: {
        platform?: string;
        problemNumber?: number;
        title?: string;
        url?: string;
        difficulty?: string;
        topic?: string;
      };
    };

    let sheetItem = null;
    if (sheetSlug) {
      const sheet = await getSheetBySlug(sheetSlug);
      if (!sheet) {
        return Response.json({ error: 'Sheet not found' }, { status: 404 });
      }
      sheetItem = findSheetItem(sheet, { itemId, canonicalKey: rawCanonicalKey });
    }

    const canonicalKey = (sheetItem?.canonicalKey || rawCanonicalKey || '').trim();
    if (!canonicalKey) {
      return Response.json({ error: 'canonicalKey or valid sheetSlug + itemId is required' }, { status: 400 });
    }

    const hasCompletedPatch = typeof rawCompleted === 'boolean' || Boolean(trackInRecall);
    const hasBookmarkPatch = typeof rawBookmarked === 'boolean';
    const shouldSetCompleted = typeof rawCompleted === 'boolean' ? rawCompleted : Boolean(trackInRecall);

    // 1. Update SheetItemProgress without clobbering untouched fields
    const progressRecord = await prisma.sheetItemProgress.upsert({
      where: { userId_canonicalKey: { userId, canonicalKey } },
      update: {
        ...(hasCompletedPatch ? { completed: shouldSetCompleted, completedAt: new Date() } : {}),
        ...(hasBookmarkPatch ? { bookmarked: rawBookmarked } : {}),
      },
      create: {
        userId,
        canonicalKey,
        completed: hasCompletedPatch ? shouldSetCompleted : false,
        bookmarked: hasBookmarkPatch ? rawBookmarked : false,
      },
    });

    let problemRecord: UserProblemSnapshot | null = null;

    // 2. Optionally enroll/track into the spaced-repetition Problem table
    if (trackInRecall) {
      const metaSource = sheetItem
        ? {
            platform: sheetItem.platform,
            problemNumber: resolveSafeProblemNumber({
              platform: sheetItem.platform,
              problemNumber: sheetItem.problemNumber,
              slug: sheetItem.slug,
              url: sheetItem.links.practiceUrl,
              title: sheetItem.title,
            }),
            title: sheetItem.title,
            url: sheetItem.links.practiceUrl || sheetItem.links.tufUrl || '#',
            difficulty: sheetItem.difficulty,
            topic: sheetItem.topic || 'General',
          }
        : fallbackMeta
          ? {
              platform: String(fallbackMeta.platform || '').toUpperCase(),
              problemNumber: resolveSafeProblemNumber({
                platform: String(fallbackMeta.platform || 'OTHER').toUpperCase(),
                problemNumber: fallbackMeta.problemNumber,
                url: fallbackMeta.url,
                title: fallbackMeta.title,
              }),
              title: String(fallbackMeta.title || '').trim(),
              url: String(fallbackMeta.url || '#').trim(),
              difficulty: String(fallbackMeta.difficulty || 'MEDIUM').toUpperCase(),
              topic: String(fallbackMeta.topic || 'General').trim(),
            }
          : null;

      if (!metaSource || !metaSource.title || !VALID_PLATFORMS.has(metaSource.platform) || !VALID_DIFFICULTIES.has(metaSource.difficulty)) {
        return Response.json(
          { error: 'Valid sheet item or problem metadata is required to track in Recall' },
          { status: 400 }
        );
      }

      const existing = await prisma.problem.findUnique({
        where: {
          userId_platform_problemNumber: {
            userId,
            platform: metaSource.platform as Platform,
            problemNumber: metaSource.problemNumber,
          },
        },
        select: {
          id: true,
          platform: true,
          problemNumber: true,
          title: true,
          url: true,
          status: true,
          currentStep: true,
          nextRevisionAt: true,
          revisionCount: true,
          notes: true,
          revisions: {
            orderBy: { revisedAt: 'desc' },
            take: 1,
            select: { confidence: true, revisedAt: true },
          },
        },
      });

      if (existing) {
        problemRecord = existing as UserProblemSnapshot;
      } else {
        const now = new Date();
        let solvedAt = rawDateSolved ? new Date(rawDateSolved) : now;
        if (isNaN(solvedAt.getTime())) solvedAt = now;

        if (solvedPreset === '3d_ago') solvedAt = addDays(now, -3);
        else if (solvedPreset === '7d_ago') solvedAt = addDays(now, -7);

        const initial = getInitialSchedule(solvedAt);
        // Backdated items ("Solved 3+ days ago" / "last week") are due immediately today
        const nextRevisionAt =
          solvedPreset === '3d_ago' || solvedPreset === '7d_ago' ? now : initial.nextRevisionAt;

        try {
          const created = await prisma.problem.create({
            data: {
              userId,
              platform: metaSource.platform as Platform,
              problemNumber: metaSource.problemNumber,
              title: metaSource.title,
              url: metaSource.url,
              difficulty: metaSource.difficulty as Difficulty,
              topic: metaSource.topic,
              dateSolved: solvedAt,
              notes: typeof notes === 'string' && notes.trim() ? notes.trim() : null,
              customFields: sheetSlug ? { sheet: sheetSlug } : {},
              currentStep: initial.currentStep,
              nextRevisionAt,
              status: initial.status,
            },
            select: {
              id: true,
              platform: true,
              problemNumber: true,
              title: true,
              url: true,
              status: true,
              currentStep: true,
              nextRevisionAt: true,
              revisionCount: true,
              notes: true,
            },
          });
          problemRecord = created as UserProblemSnapshot;
        } catch (err: unknown) {
          if ((err as { code?: string })?.code === 'P2002') {
            const raceExisting = await prisma.problem.findUnique({
              where: {
                userId_platform_problemNumber: {
                  userId,
                  platform: metaSource.platform as Platform,
                  problemNumber: metaSource.problemNumber,
                },
              },
              select: {
                id: true,
                platform: true,
                problemNumber: true,
                title: true,
                url: true,
                status: true,
                currentStep: true,
                nextRevisionAt: true,
                revisionCount: true,
                notes: true,
              },
            });
            problemRecord = raceExisting as UserProblemSnapshot | null;
          } else {
            throw err;
          }
        }
      }
    }

    const isBookmarked = Boolean(progressRecord.bookmarked);
    const state = buildItemUserState(problemRecord, progressRecord.completed, new Date(), isBookmarked);

    return Response.json({
      canonicalKey,
      completed: state.completed,
      sheetDone: progressRecord.completed,
      bookmarked: isBookmarked,
      tracked: state.tracked,
      state,
    });
  } catch (e) {
    console.error('[POST /api/sheets/progress]', e);
    return Response.json({ error: 'Failed to update sheet progress' }, { status: 500 });
  }
}
