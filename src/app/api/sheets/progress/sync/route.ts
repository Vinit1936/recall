// POST /api/sheets/progress/sync — merges guest localStorage checkmarks into Postgres on sign-in

import type { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

const BATCH_SIZE = 200;
const MAX_KEYS = 2500;

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.user.id;

    const body = (await request.json().catch(() => null)) as { canonicalKeys?: unknown } | null;
    const rawKeys: unknown[] | null = Array.isArray(body?.canonicalKeys) ? body.canonicalKeys : null;
    if (!rawKeys) {
      return Response.json({ error: 'canonicalKeys array is required' }, { status: 400 });
    }

    const uniqueKeys: string[] = Array.from(
      new Set<string>(
        rawKeys
          .filter((k): k is string => typeof k === 'string')
          .map((k) => k.trim())
          .filter((k) => k.includes(':') && k.length <= 160)
      )
    ).slice(0, MAX_KEYS);

    if (uniqueKeys.length === 0) {
      return Response.json({ synced: 0 });
    }

    for (let i = 0; i < uniqueKeys.length; i += BATCH_SIZE) {
      const slice = uniqueKeys.slice(i, i + BATCH_SIZE);
      await prisma.sheetItemProgress.createMany({
        data: slice.map((canonicalKey) => ({
          userId,
          canonicalKey,
          completed: true,
        })),
        skipDuplicates: true,
      });

      await prisma.sheetItemProgress.updateMany({
        where: {
          userId,
          canonicalKey: { in: slice },
          completed: false,
        },
        data: {
          completed: true,
          completedAt: new Date(),
        },
      });
    }

    return Response.json({ synced: uniqueKeys.length });
  } catch (e) {
    console.error('[POST /api/sheets/progress/sync]', e);
    return Response.json({ error: 'Failed to sync guest sheet progress' }, { status: 500 });
  }
}
