import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { auth } from '@/auth';
import { getSheetSummary, isValidSheetSlug } from '@/data/sheets';
import { getUserSheetPayload } from '@/lib/sheets/server';
import { buildSheetJsonLd, buildSheetMetadata } from '@/lib/sheets/seo';
import { SheetsShell } from '@/components/sheets/sheets-shell';
import { SheetWorkspace } from '@/components/sheets/sheet-workspace';

export const dynamic = 'force-dynamic';

type SheetPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: SheetPageProps): Promise<Metadata> {
  const { slug } = await params;
  const summary = getSheetSummary(slug);
  if (!summary) {
    return { title: 'Sheet Not Found' };
  }
  return buildSheetMetadata(summary);
}

export default async function SheetDetailPage({ params }: SheetPageProps) {
  const { slug } = await params;
  if (!isValidSheetSlug(slug)) {
    notFound();
  }

  const session = await auth();
  const userId = session?.user?.id ?? null;
  const payload = await getUserSheetPayload(slug, userId);

  if (!payload) {
    notFound();
  }

  const jsonLd = buildSheetJsonLd(payload.sheet);

  return (
    <SheetsShell authenticated={payload.authenticated}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SheetWorkspace
        initialSheet={payload.sheet}
        initialUserStateByKey={payload.userStateByKey}
        initialIsPinned={payload.isPinned}
        authenticated={payload.authenticated}
      />
    </SheetsShell>
  );
}
