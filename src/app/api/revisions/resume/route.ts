// POST /api/revisions/resume — remove active hold and shift active problems' nextRevisionAt

import type { NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import {
  calendarDayDiff,
  computeEffectiveShiftDays,
} from '@/lib/hold';

function sanitizeTzOffset(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= -840 && val <= 840) {
    return Math.trunc(val);
  }
  return fallback;
}

const CHUNK_SIZE = 500;

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;

    let body: { tzOffsetMinutes?: unknown } = {};
    try {
      body = (await request.json()) as { tzOffsetMinutes?: unknown };
    } catch {
      body = {};
    }

    const activeHold = await prisma.revisionHold.findFirst({
      where: { userId, endedAt: null },
      orderBy: { startedAt: 'desc' },
    });

    if (!activeHold) {
      return Response.json({ error: 'No active revision hold found' }, { status: 404 });
    }

    const resumedAt = new Date();
    const tzOffsetMinutes = sanitizeTzOffset(
      body?.tzOffsetMinutes,
      activeHold.tzOffsetMinutes
    );
    const totalHoldDays = Math.max(
      0,
      calendarDayDiff(activeHold.startedAt, resumedAt, tzOffsetMinutes)
    );

    const result = await prisma.$transaction(
      async (tx) => {
        let problemsUpdated = 0;

        if (totalHoldDays > 0) {
          const activeProblems = await tx.problem.findMany({
            where: { userId, status: 'ACTIVE' },
            select: {
              id: true,
              status: true,
              nextRevisionAt: true,
              createdAt: true,
              revisions: {
                orderBy: { revisedAt: 'desc' },
                take: 1,
                select: { revisedAt: true },
              },
            },
          });

          // Group problem IDs by shiftDays so we issue one bulk UPDATE per group
          // instead of N individual round-trips (which can hit transaction timeouts).
          const idsByShift = new Map<number, string[]>();
          for (const p of activeProblems) {
            const shiftDays = computeEffectiveShiftDays({
              holdStartedAt: activeHold.startedAt,
              resumedAt,
              tzOffsetMinutes,
              problemStatus: p.status,
              nextRevisionAt: p.nextRevisionAt,
              createdAt: p.createdAt,
              latestRevisedAt: p.revisions[0]?.revisedAt ?? null,
            });
            if (shiftDays > 0) {
              problemsUpdated++;
              const list = idsByShift.get(shiftDays) ?? [];
              list.push(p.id);
              idsByShift.set(shiftDays, list);
            }
          }

          for (const [shiftDays, ids] of idsByShift.entries()) {
            for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
              const chunk = ids.slice(i, i + CHUNK_SIZE);
              await tx.$executeRaw`
                UPDATE "Problem"
                SET "nextRevisionAt" = "nextRevisionAt" + (${shiftDays}::int * INTERVAL '1 day'),
                    "updatedAt" = ${resumedAt}
                WHERE "userId" = ${userId}
                  AND "id" IN (${Prisma.join(chunk)})
              `;
            }
          }
        }

        const closedHold = await tx.revisionHold.update({
          where: { id: activeHold.id },
          data: {
            endedAt: resumedAt,
            daysShifted: totalHoldDays,
          },
        });

        return { closedHold, problemsUpdated };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return Response.json({
      resumed: true,
      daysShifted: totalHoldDays,
      problemsUpdated: result.problemsUpdated,
      hold: result.closedHold,
    });
  } catch (e) {
    console.error('[POST /api/revisions/resume]', e);
    return Response.json({ error: 'Failed to resume revisions' }, { status: 500 });
  }
}
