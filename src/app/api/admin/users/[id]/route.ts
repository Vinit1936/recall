// GET /api/admin/users/[id] — detailed drilldown for one user (problems, revisions, timeline, holds)

import type { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { isAdminEmail } from '@/lib/admin';
import { computeAdminUserRow } from '@/lib/admin-metrics';
import { toLocalDateKey } from '@/lib/hold';

export type AdminTimelineEvent = {
  id: string;
  kind: 'REVISION' | 'PROBLEM_ADDED' | 'HOLD_STARTED' | 'HOLD_RESUMED' | 'SIGNED_UP';
  at: string;
  title: string;
  detail: string;
  meta?: string;
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminEmail(session.user.email)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;

    const [user, problems, streakLogs, customColumns, holds] = await Promise.all([
      prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          emailVerified: true,
          password: true,
          createdAt: true,
          accounts: {
            select: { provider: true, type: true },
          },
        },
      }),
      prisma.problem.findMany({
        where: { userId: id },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          platform: true,
          problemNumber: true,
          title: true,
          url: true,
          difficulty: true,
          topic: true,
          status: true,
          currentStep: true,
          revisionCount: true,
          nextRevisionAt: true,
          dateSolved: true,
          notes: true,
          isFavorite: true,
          createdAt: true,
          updatedAt: true,
          revisions: {
            orderBy: { revisedAt: 'desc' },
            select: {
              id: true,
              revisedAt: true,
              confidence: true,
              type: true,
              stepBefore: true,
              stepAfter: true,
            },
          },
        },
      }),
      prisma.streakLog.findMany({
        where: { userId: id },
        orderBy: { date: 'desc' },
        select: { date: true, completed: true },
      }),
      prisma.userColumnConfig.findMany({
        where: { userId: id },
        orderBy: { order: 'asc' },
        select: { id: true, name: true, order: true },
      }),
      prisma.revisionHold.findMany({
        where: { userId: id },
        orderBy: { startedAt: 'desc' },
        select: {
          id: true,
          startedAt: true,
          endedAt: true,
          daysShifted: true,
          tzOffsetMinutes: true,
        },
      }),
    ]);

    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    const allRevisions = problems.flatMap((p) =>
      p.revisions.map((r) => ({
        ...r,
        problemId: p.id,
        problemTitle: p.title,
        platform: p.platform,
        problemNumber: p.problemNumber,
      }))
    );

    const providers = Array.from(
      new Set([
        ...user.accounts.map((a) => a.provider),
        ...(user.password ? ['credentials'] : []),
      ])
    );

    const summary = computeAdminUserRow({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      emailVerified: user.emailVerified,
      hasPassword: Boolean(user.password),
      createdAt: user.createdAt,
      providers,
      customColumnsCount: customColumns.length,
      holds: holds.map((h) => ({ startedAt: h.startedAt, endedAt: h.endedAt })),
      problems: problems.map((p) => ({
        id: p.id,
        platform: p.platform,
        difficulty: p.difficulty,
        status: p.status,
        isFavorite: p.isFavorite,
        nextRevisionAt: p.nextRevisionAt,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      revisions: allRevisions.map((r) => ({
        revisedAt: r.revisedAt,
        confidence: r.confidence,
        type: r.type,
      })),
      streakLogs,
    });

    // Activity calendar counts (YYYY-MM-DD -> count)
    const activityCounts: Record<string, number> = {};
    for (const p of problems) {
      const k = toLocalDateKey(p.createdAt);
      activityCounts[k] = (activityCounts[k] ?? 0) + 1;
    }
    for (const r of allRevisions) {
      const k = toLocalDateKey(r.revisedAt);
      activityCounts[k] = (activityCounts[k] ?? 0) + 1;
    }

    // Chronological activity timeline
    const timeline: AdminTimelineEvent[] = [];

    for (const r of allRevisions) {
      timeline.push({
        id: `rev-${r.id}`,
        kind: 'REVISION',
        at: r.revisedAt.toISOString(),
        title: `Revised ${r.problemTitle}`,
        detail: `${r.confidence.charAt(0) + r.confidence.slice(1).toLowerCase()} · Step ${r.stepBefore} → ${r.stepAfter}`,
        meta: r.type === 'RECHECK' ? 'Recheck' : 'Regular',
      });
    }

    for (const p of problems) {
      timeline.push({
        id: `prob-${p.id}`,
        kind: 'PROBLEM_ADDED',
        at: p.createdAt.toISOString(),
        title: `Added ${p.title}`,
        detail: `${p.platform} · ${p.difficulty.charAt(0) + p.difficulty.slice(1).toLowerCase()}${p.topic ? ` · ${p.topic}` : ''}`,
      });
    }

    for (const h of holds) {
      timeline.push({
        id: `hold-start-${h.id}`,
        kind: 'HOLD_STARTED',
        at: h.startedAt.toISOString(),
        title: 'Put revisions on hold',
        detail: h.endedAt ? 'Schedule paused' : 'Currently active',
      });
      if (h.endedAt) {
        timeline.push({
          id: `hold-end-${h.id}`,
          kind: 'HOLD_RESUMED',
          at: h.endedAt.toISOString(),
          title: 'Resumed revisions',
          detail: h.daysShifted != null ? `Shifted +${h.daysShifted}d` : 'Hold removed',
        });
      }
    }

    timeline.push({
      id: `signup-${user.id}`,
      kind: 'SIGNED_UP',
      at: user.createdAt.toISOString(),
      title: 'Signed up',
      detail: `Via ${providers.length > 0 ? providers.join(', ') : 'unknown'}`,
    });

    timeline.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

    return Response.json(
      {
        summary,
        customColumns,
        holds: holds.map((h) => ({
          id: h.id,
          startedAt: h.startedAt.toISOString(),
          endedAt: h.endedAt ? h.endedAt.toISOString() : null,
          daysShifted: h.daysShifted,
        })),
        problems: problems.map((p) => ({
          id: p.id,
          platform: p.platform,
          problemNumber: p.problemNumber,
          title: p.title,
          url: p.url,
          difficulty: p.difficulty,
          topic: p.topic,
          status: p.status,
          currentStep: p.currentStep,
          revisionCount: p.revisionCount,
          nextRevisionAt: p.nextRevisionAt.toISOString(),
          dateSolved: p.dateSolved.toISOString(),
          notes: p.notes,
          isFavorite: p.isFavorite,
          createdAt: p.createdAt.toISOString(),
        })),
        activityCounts,
        timeline,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (e) {
    console.error('[GET /api/admin/users/[id]]', e);
    return Response.json({ error: 'Failed to load user details' }, { status: 500 });
  }
}
