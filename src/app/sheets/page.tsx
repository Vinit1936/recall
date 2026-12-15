import type { Metadata } from 'next';
import { auth } from '@/auth';
import { SHEET_CATALOG } from '@/data/sheets';
import { getCatalogProgressForUser } from '@/lib/sheets/server';
import { buildCatalogJsonLd, buildCatalogMetadata } from '@/lib/sheets/seo';
import { SheetsShell } from '@/components/sheets/sheets-shell';
import { SheetsCatalog } from '@/components/sheets/sheets-catalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildCatalogMetadata(SHEET_CATALOG);

export default async function SheetsPage() {
  const session = await auth();
  const userId = session?.user?.id ?? null;
  const progressBySlug = userId ? await getCatalogProgressForUser(userId) : {};
  const jsonLd = buildCatalogJsonLd(SHEET_CATALOG);

  return (
    <SheetsShell authenticated={Boolean(userId)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SheetsCatalog
        sheets={SHEET_CATALOG}
        progressBySlug={progressBySlug}
        authenticated={Boolean(userId)}
      />
    </SheetsShell>
  );
}
