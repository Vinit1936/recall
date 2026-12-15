import { notFound } from 'next/navigation';
import { auth } from '@/auth';
import { isValidSheetSlug } from '@/data/sheets';
import { getUserSheetPayload } from '@/lib/sheets/server';
import { SheetsShell } from '@/components/sheets/sheets-shell';
import { SheetWorkspace } from '@/components/sheets/sheet-workspace';

export const dynamic = 'force-dynamic';

export default async function SheetDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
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

  return (
    <SheetsShell authenticated={payload.authenticated}>
      <SheetWorkspace
        initialSheet={payload.sheet}
        initialUserStateByKey={payload.userStateByKey}
        initialIsPinned={payload.isPinned}
        authenticated={payload.authenticated}
      />
    </SheetsShell>
  );
}
