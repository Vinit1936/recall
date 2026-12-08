// GET  /api/revisions/hold — fetch active revision hold (and recent hold history)
// POST /api/revisions/hold — put revisions on hold (freezes schedule & streak)

import type { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { calendarDayDiff } from '@/lib/hold';

function sanitizeTzOffset(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= -840 && val <= 840) {
    return Math.trunc(val);
  }
  return fallback;
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const userId = session.user.id;

    const tzParam = request.nextUrl.searchParams.get('tzOffset');
    const parsedTz = tzParam !== null ? Number(tzParam) : undefined;

    const activeHold = await prisma.revisionHold.findFirst({
      where: { userId, endedAt: null },
      orderBy: { startedAt: 'desc' },
    });

    const now = new Date();
    const formattedHold = activeHold
      ? {
          id: activeHold.id,
          startedAt: activeHold.startedAt.toISOString(),
          tzOffsetMinutes: activeHold.tzOffsetMinutes,
          pausedDays: Math.max(
            0,
            calendarDayDiff(
              activeHold.startedAt,
              now,
              sanitizeTzOffset(parsedTz, activeHold.tzOffsetMinutes)
            )
          ),
        }
      : null;

    return Response.json(
      { activeHold: formattedHold },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (e) {
    console.error('[GET /api/revisions/hold]', e);
    return Response.json({ error: 'Failed to fetch revision hold state' }, { status: 500 });
  }
}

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
    const tzOffsetMinutes = sanitizeTzOffset(body?.tzOffsetMinutes, 0);

    const existing = await prisma.revisionHold.findFirst({
      where: { userId, endedAt: null },
    });

    if (existing) {
      return Response.json(
        { error: 'Revisions are already on hold', activeHold: existing },
        { status: 409 }
      );
    }

    const created = await prisma.revisionHold.create({
      data: {
        userId,
        tzOffsetMinutes,
      },
    });

    return Response.json(
      {
        activeHold: {
          id: created.id,
          startedAt: created.startedAt.toISOString(),
          tzOffsetMinutes: created.tzOffsetMinutes,
          pausedDays: 0,
        },
      },
      { status: 201 }
    );
  } catch (e) {
    console.error('[POST /api/revisions/hold]', e);
    return Response.json({ error: 'Failed to put revisions on hold' }, { status: 500 });
  }
}
