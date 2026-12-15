import manifestData from './manifest.json';
import type { NormalizedSheet, SheetManifest, SheetManifestEntry } from '@/lib/sheets/types';

export const SHEET_MANIFEST: SheetManifest = manifestData as SheetManifest;

export const SHEET_CATALOG: SheetManifestEntry[] = SHEET_MANIFEST.sheets;

const SHEET_SLUGS = new Set(SHEET_CATALOG.map((s) => s.slug));

export function isValidSheetSlug(slug: string): boolean {
  return SHEET_SLUGS.has(slug);
}

export function getSheetSummary(slug: string): SheetManifestEntry | null {
  return SHEET_CATALOG.find((s) => s.slug === slug) ?? null;
}

/**
 * Dynamically loads a single normalized sheet JSON by slug.
 * Keeps individual sheet payloads out of unrelated client bundles.
 */
export async function getSheetBySlug(slug: string): Promise<NormalizedSheet | null> {
  if (!isValidSheetSlug(slug)) return null;

  switch (slug) {
    case 'striver-a2z':
      return (await import('./striver-a2z.json')).default as NormalizedSheet;
    case 'striver-a2z-classic':
      return (await import('./striver-a2z-classic.json')).default as NormalizedSheet;
    case 'striver-180':
      return (await import('./striver-180.json')).default as NormalizedSheet;
    case 'striver-sde-classic':
      return (await import('./striver-sde-classic.json')).default as NormalizedSheet;
    case 'striver-75':
      return (await import('./striver-75.json')).default as NormalizedSheet;
    case 'striver-150':
      return (await import('./striver-150.json')).default as NormalizedSheet;
    case 'blind-75':
      return (await import('./blind-75.json')).default as NormalizedSheet;
    case 'neetcode-150':
      return (await import('./neetcode-150.json')).default as NormalizedSheet;
    case 'neetcode-250':
      return (await import('./neetcode-250.json')).default as NormalizedSheet;
    case 'sean-prashad-patterns':
      return (await import('./sean-prashad-patterns.json')).default as NormalizedSheet;
    case 'love-babbar-450':
      return (await import('./love-babbar-450.json')).default as NormalizedSheet;
    case 'grind-75':
      return (await import('./grind-75.json')).default as NormalizedSheet;
    case 'grind-169':
      return (await import('./grind-169.json')).default as NormalizedSheet;
    case 'leetcode-top-150':
      return (await import('./leetcode-top-150.json')).default as NormalizedSheet;
    case 'leetcode-75':
      return (await import('./leetcode-75.json')).default as NormalizedSheet;
    default:
      return null;
  }
}
