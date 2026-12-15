// POST /api/sheets/pin — pin or unpin a DSA sheet to the user's profile

import type { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { isValidSheetSlug } from '@/data/sheets';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = session.user.id;

    const body = await request.json().catch(() => null);
    const sheetSlug = typeof body?.sheetSlug === 'string' ? body.sheetSlug.trim() : '';
    const pinned = Boolean(body?.pinned);

    if (!sheetSlug || !isValidSheetSlug(sheetSlug)) {
      return Response.json({ error: 'Invalid or unknown sheetSlug' }, { status: 404 });
    }

    if (pinned) {
      await prisma.userSheetPin.upsert({
        where: { userId_sheetSlug: { userId, sheetSlug } },
        update: { pinnedAt: new Date() },
        create: { userId, sheetSlug },
      });
    } else {
      await prisma.userSheetPin.deleteMany({
        where: { userId, sheetSlug },
      });
    }

    return Response.json({ sheetSlug, pinned });
  } catch (e) {
    console.error('[POST /api/sheets/pin]', e);
    return Response.json({ error: 'Failed to update sheet pin' }, { status: 500 });
  }
}
