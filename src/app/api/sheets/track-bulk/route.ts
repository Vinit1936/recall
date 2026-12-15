// POST /api/sheets/track-bulk — stagger-schedule a sheet section or selected items into Recall

import type { NextRequest } from 'next/server';
import type { Difficulty, Platform } from '@prisma/client';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { getSheetBySlug } from '@/data/sheets';
import { computeStaggerSchedule } from '@/lib/import-utils';
import { addDays } from '@/lib/scheduling';
import {
  buildProblemLookupMaps,
  collectSheetItems,
  matchSheetItemProblem,
  resolveSafeProblemNumber,
  type UserProblemSnapshot,
} from '@/lib/sheets/server';

const BATCH_SIZE = 100;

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
      itemIds,
      sectionId,
      subSectionId,
      perDay: rawPerDay = 3,
      startMode = 'today',
      markCompleted = true,
      includeLearning = false,
    } = body as {
      sheetSlug?: string;
      itemIds?: string[];
      sectionId?: string;
      subSectionId?: string;
      perDay?: number;
      startMode?: 'today' | 'in_3_days';
      markCompleted?: boolean;
      includeLearning?: boolean;
    };

    if (!sheetSlug) {
      return Response.json({ error: 'sheetSlug is required' }, { status: 400 });
    }

    const sheet = await getSheetBySlug(sheetSlug);
    if (!sheet) {
      return Response.json({ error: 'Sheet not found' }, { status: 404 });
    }

    const targetedItems = collectSheetItems(sheet, {
      itemIds: Array.isArray(itemIds) && itemIds.length > 0 ? itemIds : undefined,
      sectionId,
      subSectionId,
      includeLearning,
    });

    if (targetedItems.length === 0) {
      return Response.json({ error: 'No matching sheet problems found to track' }, { status: 400 });
    }

    const perDay = Math.min(20, Math.max(1, Math.floor(Number(rawPerDay) || 3)));

    const existingProblems = await prisma.problem.findMany({
      where: { userId },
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

    const lookupMaps = buildProblemLookupMaps(existingProblems as UserProblemSnapshot[]);
    const itemsToInsert = targetedItems.filter((item) => !matchSheetItemProblem(item, lookupMaps));

    const now = new Date();
    const baseRevisionDate = startMode === 'in_3_days' ? addDays(now, 3) : now;

    let added = 0;
    const seenPlatNum = new Set<string>();
    const problemRows: {
      userId: string;
      platform: Platform;
      problemNumber: number;
      title: string;
      url: string;
      difficulty: Difficulty;
      topic: string;
      dateSolved: Date;
      customFields: Record<string, string>;
      currentStep: number;
      nextRevisionAt: Date;
      status: 'ACTIVE';
    }[] = [];

    for (const item of itemsToInsert) {
      const problemNumber = resolveSafeProblemNumber({
        platform: item.platform,
        problemNumber: item.problemNumber,
        slug: item.slug,
        url: item.links.practiceUrl,
        title: item.title,
      });

      const pk = `${item.platform}:${problemNumber}`;
      if (seenPlatNum.has(pk)) continue;
      seenPlatNum.add(pk);

      const nextRevisionAt = computeStaggerSchedule(
        problemRows.length,
        itemsToInsert.length,
        baseRevisionDate,
        perDay
      );

      problemRows.push({
        userId,
        platform: item.platform as Platform,
        problemNumber,
        title: item.title,
        url: item.links.practiceUrl || item.links.tufUrl || '#',
        difficulty: item.difficulty as Difficulty,
        topic: item.topic || 'General',
        dateSolved: now,
        customFields: { sheet: sheetSlug },
        currentStep: 0,
        nextRevisionAt,
        status: 'ACTIVE',
      });
    }

    for (let i = 0; i < problemRows.length; i += BATCH_SIZE) {
      const batch = problemRows.slice(i, i + BATCH_SIZE);
      const res = await prisma.problem.createMany({
        data: batch,
        skipDuplicates: true,
      });
      added += res.count;
    }

    if (markCompleted) {
      const progressRows = targetedItems.map((item) => ({
        userId,
        canonicalKey: item.canonicalKey,
        completed: true,
      }));
      for (let i = 0; i < progressRows.length; i += BATCH_SIZE) {
        await prisma.sheetItemProgress.createMany({
          data: progressRows.slice(i, i + BATCH_SIZE),
          skipDuplicates: true,
        });
      }
    }

    const skipped = targetedItems.length - added;
    const daysSpanned = problemRows.length > 0 ? Math.ceil(problemRows.length / perDay) : 0;

    return Response.json(
      {
        added,
        skipped,
        totalTargeted: targetedItems.length,
        perDay,
        daysSpanned,
      },
      { status: 201 }
    );
  } catch (e) {
    console.error('[POST /api/sheets/track-bulk]', e);
    return Response.json({ error: 'Failed to schedule sheet problems' }, { status: 500 });
  }
}
