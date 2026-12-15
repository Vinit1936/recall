import type { Metadata } from 'next';
import type { NormalizedSheet, SheetManifestEntry } from './types';

export function getSiteBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://recallx.tech').replace(/\/$/, '');
}

export function buildCatalogMetadata(sheets: SheetManifestEntry[]): Metadata {
  const baseUrl = getSiteBaseUrl();
  const canonicalUrl = `${baseUrl}/sheets`;
  const title = 'Curated DSA Sheets — Striver A2Z, NeetCode 150, Blind 75 & Babbar 450';
  const description = `Interactive tracker for ${sheets.length} curated DSA sheets (Striver A2Z New & Classic, Striver 180, SDE 191, Blind 75, NeetCode 150 & 250, Sean Prashad, Love Babbar 450) with YouTube walkthroughs, cross-sheet sync, and spaced repetition.`;

  return {
    title,
    description,
    keywords: [
      'Striver A2Z DSA Sheet',
      'Striver SDE Sheet',
      'Striver 180',
      'Blind 75',
      'NeetCode 150',
      'NeetCode 250',
      'Love Babbar 450 DSA',
      'Sean Prashad LeetCode Patterns',
      'DSA Sheet Tracker',
      'Spaced Repetition DSA',
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      title: `${title} | Recall`,
      description,
      siteName: 'Recall',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | Recall`,
      description,
    },
  };
}

export function buildSheetMetadata(summary: SheetManifestEntry): Metadata {
  const baseUrl = getSiteBaseUrl();
  const canonicalUrl = `${baseUrl}/sheets/${summary.slug}`;
  const title = `${summary.title} (${summary.stats.totalItems} Problems) — Tracker & Spaced Repetition`;
  const description = `${summary.description} Includes ${summary.stats.youtubeCount} YouTube walkthroughs, ${summary.stats.editorialCount} editorials, cross-sheet progress sync, and 3/7/14/30-day spaced repetition.`;

  return {
    title,
    description,
    keywords: [
      summary.title,
      summary.shortTitle,
      summary.author,
      `${summary.shortTitle} tracker`,
      `${summary.shortTitle} spaced repetition`,
      ...summary.sectionTitles.slice(0, 8),
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'article',
      url: canonicalUrl,
      title: `${summary.title} | Recall`,
      description,
      siteName: 'Recall',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${summary.title} | Recall`,
      description,
    },
  };
}

export function buildCatalogJsonLd(sheets: SheetManifestEntry[]) {
  const baseUrl = getSiteBaseUrl();

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Recall', item: baseUrl },
          { '@type': 'ListItem', position: 2, name: 'DSA Sheets', item: `${baseUrl}/sheets` },
        ],
      },
      {
        '@type': 'CollectionPage',
        name: 'Curated DSA Sheets Hub',
        url: `${baseUrl}/sheets`,
        description:
          'Curated coding interview DSA sheets with cross-sheet progress sync, YouTube walkthroughs, and spaced repetition.',
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: sheets.length,
          itemListElement: sheets.map((s, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: s.title,
            url: `${baseUrl}/sheets/${s.slug}`,
          })),
        },
      },
    ],
  };
}

export function buildSheetJsonLd(sheet: NormalizedSheet) {
  const baseUrl = getSiteBaseUrl();
  const sheetUrl = `${baseUrl}/sheets/${sheet.slug}`;

  // Include first 50 coding problems in ItemList to keep SSR HTML payload lean
  const flatItems: { title: string; url: string | null }[] = [];
  for (const sec of sheet.sections) {
    for (const sub of sec.subSections) {
      for (const item of sub.items) {
        if (flatItems.length >= 50) break;
        flatItems.push({
          title: item.title,
          url: item.links.practiceUrl || item.links.tufUrl,
        });
      }
      if (flatItems.length >= 50) break;
    }
    if (flatItems.length >= 50) break;
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Recall', item: baseUrl },
          { '@type': 'ListItem', position: 2, name: 'DSA Sheets', item: `${baseUrl}/sheets` },
          { '@type': 'ListItem', position: 3, name: sheet.title, item: sheetUrl },
        ],
      },
      {
        '@type': 'ItemList',
        name: sheet.title,
        description: sheet.description,
        url: sheetUrl,
        numberOfItems: sheet.stats.totalItems,
        itemListElement: flatItems.map((it, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: it.title,
          ...(it.url ? { url: it.url } : {}),
        })),
      },
    ],
  };
}
