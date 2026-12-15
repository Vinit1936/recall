// GET /api/sheets/[slug] — returns static sheet tree merged with user's Recall & sheet progress (auth optional)

import type { NextRequest } from 'next/server';
import { auth } from '@/auth';
import { isValidSheetSlug } from '@/data/sheets';
import { getUserSheetPayload } from '@/lib/sheets/server';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!isValidSheetSlug(slug)) {
      return Response.json({ error: 'Sheet not found' }, { status: 404 });
    }

    const session = await auth();
    const userId = session?.user?.id ?? null;
    const payload = await getUserSheetPayload(slug, userId);

    if (!payload) {
      return Response.json({ error: 'Sheet not found' }, { status: 404 });
    }

    return Response.json(payload, {
      headers: {
        'Cache-Control': userId
          ? 'no-store, max-age=0'
          : 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (e) {
    console.error('[GET /api/sheets/[slug]]', e);
    return Response.json({ error: 'Failed to load DSA sheet' }, { status: 500 });
  }
}
