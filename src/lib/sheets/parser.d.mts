import type { NormalizedSection, SheetDifficulty, SheetPlatform, SheetStats } from './types';

export function extractRscPayloads(html: string): string;
export function extractBalancedJsonObject(text: string, anchorKey?: string): Record<string, unknown> | null;
export function resolveRscPointer<T = unknown>(value: T, rows: unknown[][], depth?: number): T;
export function decodeTufRow(row: unknown[], fields: string[][], rows: unknown[][]): Record<string, unknown> | null;
export function deterministicProblemNumber(seed: string): number;
export function slugify(input: string): string;
export function normalizeTitleKey(title: string): string;
export function extractLeetCodeSlug(urlOrSlug: string | null | undefined): string | null;
export function extractGfgSlug(url: string | null | undefined): string | null;
export function detectPlatformFromUrl(url: string | null | undefined): SheetPlatform;
export function buildCanonicalKey(input: {
  platform?: string | null;
  slug?: string | null;
  title?: string | null;
  leetcodeUrl?: string | null;
  practiceUrl?: string | null;
}): string;
export function parseYouTubeInfo(rawUrl: string | null | undefined): { videoId: string; startSeconds: number } | null;
export function parseYouTubeTimestamp(raw: string | null | undefined): number;
export function normalizeYouTubeUrl(rawUrl: string | null | undefined): string | null;
export function toYouTubeEmbedUrl(rawUrl: string | null | undefined): string | null;
export function normalizeDifficulty(raw: unknown, fallback?: SheetDifficulty): SheetDifficulty;
export function buildTufDirectUrl(obj: Record<string, unknown> | null | undefined): string | null;
export function normalizeTopicLabel(rawTopic: string | null | undefined, fallback?: string): string;
export function normalizeExternalUrl(rawUrl: string | null | undefined, baseOrigin?: string): string | null;
export function parseTufSyllabusTree(syllabus: unknown, sheetSlug: string): NormalizedSection[];
export function computeSheetStats(sections: NormalizedSection[]): SheetStats;
