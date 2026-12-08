// GET /api/streak — fetch the current streak for the logged-in user

import type { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { calculateStreakWithHolds, toLocalDateKey } from '@/lib/hold';

export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;

    const today = new Date();

    // Fetch streak logs
    const logs = await prisma.streakLog.findMany({
      where: { userId, completed: true },
    });

    // Also fetch revisions for the user to count any problem revised on a date
    const problems = await prisma.problem.findMany({
      where: { userId },
      select: { id: true },
    });
    const problemIds = problems.map((p) => p.id);

    const [revisions, holds] = await Promise.all([
      problemIds.length > 0
        ? prisma.revision.findMany({
            where: { problemId: { in: problemIds } },
            select: { revisedAt: true },
          })
        : Promise.resolve([]),
      prisma.revisionHold.findMany({
        where: { userId },
        select: { startedAt: true, endedAt: true },
      }),
    ]);

    const activeDates = new Set<string>();
    for (const log of logs) {
      activeDates.add(toLocalDateKey(log.date));
    }
    for (const rev of revisions) {
      activeDates.add(toLocalDateKey(rev.revisedAt));
    }

    const { currentStreak, todayCompleted } = calculateStreakWithHolds({
      activeDates,
      holds,
      today,
    });

    const isOnHold = holds.some((h) => h.endedAt === null);

    return Response.json({ currentStreak, todayCompleted, isOnHold });
  } catch (e) {
    console.error('[GET /api/streak]', e);
    return Response.json({ error: 'Failed to fetch streak' }, { status: 500 });
  }
}


