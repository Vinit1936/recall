import { auth } from '@/auth';
import { SHEET_CATALOG } from '@/data/sheets';
import { getCatalogProgressForUser } from '@/lib/sheets/server';
import { SheetsShell } from '@/components/sheets/sheets-shell';
import { SheetsCatalog } from '@/components/sheets/sheets-catalog';

export const dynamic = 'force-dynamic';

export default async function SheetsPage() {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  const progressBySlug = userId ? await getCatalogProgressForUser(userId) : {};

  return (
    <SheetsShell authenticated={Boolean(userId)}>
      <SheetsCatalog
        sheets={SHEET_CATALOG}
        progressBySlug={progressBySlug}
        authenticated={Boolean(userId)}
      />
    </SheetsShell>
  );
}
