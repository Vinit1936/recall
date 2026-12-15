import { prisma } from '@/lib/prisma';
import { getSheetBySlug, SHEET_CATALOG } from '@/data/sheets';
import { buildCanonicalKey, deterministicProblemNumber, extractLeetCodeSlug } from './parser.mjs';
import type { NormalizedSheet, NormalizedSheetItem } from './types';

export type UserProblemSnapshot = {
  id: string;
  platform: string;
  problemNumber: number;
  title: string;
  url: string;
  status: 'ACTIVE' | 'MASTERED' | 'RETIRED';
  currentStep: number;
  nextRevisionAt: Date;
  revisionCount: number;
  notes: string | null;
  revisions?: {
    confidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED';
    revisedAt: Date;
  }[];
};

export type SheetProgressRow = {
  canonicalKey: string;
  completed: boolean;
  bookmarked?: boolean;
};

export type SheetItemUserState = {
  completed: boolean;
  sheetDone: boolean;
  bookmarked: boolean;
  tracked: boolean;
  problemId: string | null;
  status: 'ACTIVE' | 'MASTERED' | 'RETIRED' | null;
  currentStep: number | null;
  nextRevisionAt: string | null;
  revisionCount: number;
  lastConfidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED' | null;
  notes: string | null;
  isDue: boolean;
  overdueDays: number;
};

export type SheetUserSummary = {
  totalItems: number;
  problemCount: number;
  completedCount: number;
  completedProblemCount: number;
  bookmarkedCount: number;
  trackedCount: number;
  masteredCount: number;
  dueCount: number;
};

export type SheetCatalogItemProgress = {
  completedCount: number;
  trackedCount: number;
  masteredCount: number;
  pinned: boolean;
};

/**
 * Derive a Problem row's canonical key using the same rules as sheet normalization.
 */
export function deriveProblemCanonicalKey(problem: {
  platform: string;
  problemNumber: number;
  title: string;
  url: string;
}): string {
  const lcSlug = problem.platform === 'LEETCODE' ? extractLeetCodeSlug(problem.url) : null;
  if (lcSlug) return `leetcode:${lcSlug}`;
  return buildCanonicalKey({
    platform: problem.platform,
    title: problem.title,
    practiceUrl: problem.url,
    leetcodeUrl: lcSlug ? problem.url : null,
  });
}

export function buildProblemLookupMaps(problems: UserProblemSnapshot[]) {
  const byCanonicalKey = new Map<string, UserProblemSnapshot>();
  const byPlatformNum = new Map<string, UserProblemSnapshot>();

  for (const p of problems) {
    const key = deriveProblemCanonicalKey(p);
    if (!byCanonicalKey.has(key)) byCanonicalKey.set(key, p);
    const pk = `${p.platform}:${p.problemNumber}`;
    if (!byPlatformNum.has(pk)) byPlatformNum.set(pk, p);
  }

  return { byCanonicalKey, byPlatformNum };
}

export function matchSheetItemProblem(
  item: { canonicalKey: string; platform: string; problemNumber: number },
  maps: ReturnType<typeof buildProblemLookupMaps>
): UserProblemSnapshot | null {
  return (
    maps.byCanonicalKey.get(item.canonicalKey) ??
    maps.byPlatformNum.get(`${item.platform}:${item.problemNumber}`) ??
    null
  );
}

export function computeDueStatus(
  problem: Pick<UserProblemSnapshot, 'status' | 'nextRevisionAt'>,
  now: Date = new Date()
): { isDue: boolean; overdueDays: number } {
  if (problem.status !== 'ACTIVE') {
    return { isDue: false, overdueDays: 0 };
  }
  const dueMidnight = new Date(
    problem.nextRevisionAt.getFullYear(),
    problem.nextRevisionAt.getMonth(),
    problem.nextRevisionAt.getDate()
  );
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (dueMidnight > todayMidnight) {
    return { isDue: false, overdueDays: 0 };
  }
  const overdueDays = Math.max(0, Math.round((todayMidnight.getTime() - dueMidnight.getTime()) / 86_400_000));
  return { isDue: true, overdueDays };
}

export function buildItemUserState(
  problem: UserProblemSnapshot | null,
  sheetDone: boolean,
  now: Date = new Date(),
  bookmarked: boolean = false
): SheetItemUserState {
  const completed =
    sheetDone || (problem !== null && (problem.revisionCount > 0 || problem.status === 'MASTERED'));

  if (!problem) {
    return {
      completed,
      sheetDone,
      bookmarked,
      tracked: false,
      problemId: null,
      status: null,
      currentStep: null,
      nextRevisionAt: null,
      revisionCount: 0,
      lastConfidence: null,
      notes: null,
      isDue: false,
      overdueDays: 0,
    };
  }

  const { isDue, overdueDays } = computeDueStatus(problem, now);
  return {
    completed,
    sheetDone,
    bookmarked,
    tracked: true,
    problemId: problem.id,
    status: problem.status,
    currentStep: problem.currentStep,
    nextRevisionAt: problem.nextRevisionAt.toISOString(),
    revisionCount: problem.revisionCount,
    lastConfidence: problem.revisions?.[0]?.confidence ?? null,
    notes: problem.notes,
    isDue,
    overdueDays,
  };
}

/**
 * Pure O(N) merge of static sheet tree with user's Problem[] and SheetItemProgress[].
 */
export function mergeSheetWithUserState(
  sheet: NormalizedSheet,
  problems: UserProblemSnapshot[],
  progressRows: SheetProgressRow[],
  now: Date = new Date()
): {
  userStateByKey: Record<string, SheetItemUserState>;
  summary: SheetUserSummary;
} {
  const maps = buildProblemLookupMaps(problems);
  const progressMap = new Map<string, { completed: boolean; bookmarked: boolean }>();
  for (const row of progressRows) {
    progressMap.set(row.canonicalKey, {
      completed: Boolean(row.completed),
      bookmarked: Boolean(row.bookmarked),
    });
  }

  const userStateByKey: Record<string, SheetItemUserState> = {};
  let completedCount = 0;
  let completedProblemCount = 0;
  let bookmarkedCount = 0;
  let trackedCount = 0;
  let masteredCount = 0;
  let dueCount = 0;

  for (const sec of sheet.sections) {
    for (const sub of sec.subSections) {
      for (const item of sub.items) {
        const problem = matchSheetItemProblem(item, maps);
        const prog = progressMap.get(item.canonicalKey);
        const sheetDone = prog?.completed ?? false;
        const bookmarked = prog?.bookmarked ?? false;
        const state = buildItemUserState(problem, sheetDone, now, bookmarked);

        userStateByKey[item.canonicalKey] = state;

        if (state.completed) {
          completedCount++;
          if (item.kind === 'problem') completedProblemCount++;
        }
        if (state.bookmarked) bookmarkedCount++;
        if (state.tracked) trackedCount++;
        if (state.status === 'MASTERED') masteredCount++;
        if (state.isDue) dueCount++;
      }
    }
  }

  return {
    userStateByKey,
    summary: {
      totalItems: sheet.stats.totalItems,
      problemCount: sheet.stats.problemCount,
      completedCount,
      completedProblemCount,
      bookmarkedCount,
      trackedCount,
      masteredCount,
      dueCount,
    },
  };
}

export function findSheetItem(
  sheet: NormalizedSheet,
  criteria: { itemId?: string | null; canonicalKey?: string | null }
): NormalizedSheetItem | null {
  for (const sec of sheet.sections) {
    for (const sub of sec.subSections) {
      for (const item of sub.items) {
        if (criteria.itemId && item.id === criteria.itemId) return item;
        if (criteria.canonicalKey && item.canonicalKey === criteria.canonicalKey) return item;
      }
    }
  }
  return null;
}

export function collectSheetItems(
  sheet: NormalizedSheet,
  filter?: {
    itemIds?: string[];
    sectionId?: string;
    subSectionId?: string;
    includeLearning?: boolean;
  }
): NormalizedSheetItem[] {
  const idSet = filter?.itemIds ? new Set(filter.itemIds) : null;
  const result: NormalizedSheetItem[] = [];
  const seenCanonical = new Set<string>();

  for (const sec of sheet.sections) {
    if (filter?.sectionId && sec.id !== filter.sectionId) continue;
    for (const sub of sec.subSections) {
      if (filter?.subSectionId && sub.id !== filter.subSectionId) continue;
      for (const item of sub.items) {
        if (idSet && !idSet.has(item.id)) continue;
        if (!idSet && !filter?.includeLearning && item.kind === 'learning') continue;
        if (seenCanonical.has(item.canonicalKey)) continue;
        seenCanonical.add(item.canonicalKey);
        result.push(item);
      }
    }
  }
  return result;
}

export function resolveSafeProblemNumber(item: {
  platform: string;
  problemNumber?: number | null;
  slug?: string | null;
  url?: string | null;
  title?: string | null;
}): number {
  if (typeof item.problemNumber === 'number' && item.problemNumber > 0) {
    return item.problemNumber;
  }
  return deterministicProblemNumber(`${item.platform}:${item.slug || item.url || item.title || 'item'}`);
}

let cachedCatalogIndex:
  | Map<string, { canonicalKey: string; platform: string; problemNumber: number }[]>
  | null = null;

async function getCatalogKeyIndex() {
  if (cachedCatalogIndex) return cachedCatalogIndex;
  const map = new Map<string, { canonicalKey: string; platform: string; problemNumber: number }[]>();

  await Promise.all(
    SHEET_CATALOG.map(async (entry) => {
      const sheet = await getSheetBySlug(entry.slug);
      if (!sheet) return;
      const items: { canonicalKey: string; platform: string; problemNumber: number }[] = [];
      for (const sec of sheet.sections) {
        for (const sub of sec.subSections) {
          for (const it of sub.items) {
            items.push({
              canonicalKey: it.canonicalKey,
              platform: it.platform,
              problemNumber: it.problemNumber,
            });
          }
        }
      }
      map.set(entry.slug, items);
    })
  );

  cachedCatalogIndex = map;
  return map;
}

type CatalogMembershipIndex = {
  byCanonicalKey: Map<string, string[]>;
  byPlatformNum: Map<string, string[]>;
};

let cachedMembershipIndex: CatalogMembershipIndex | null = null;

export async function getCatalogMembershipIndex(): Promise<CatalogMembershipIndex> {
  if (cachedMembershipIndex) return cachedMembershipIndex;
  const catalogIndex = await getCatalogKeyIndex();
  const byCanonicalKey = new Map<string, string[]>();
  const byPlatformNum = new Map<string, string[]>();

  for (const [slug, items] of catalogIndex.entries()) {
    const seenCanonical = new Set<string>();
    const seenPlatNum = new Set<string>();
    for (const item of items) {
      if (!seenCanonical.has(item.canonicalKey)) {
        seenCanonical.add(item.canonicalKey);
        const list = byCanonicalKey.get(item.canonicalKey) ?? [];
        list.push(slug);
        byCanonicalKey.set(item.canonicalKey, list);
      }
      const pk = `${item.platform}:${item.problemNumber}`;
      if (!seenPlatNum.has(pk)) {
        seenPlatNum.add(pk);
        const list = byPlatformNum.get(pk) ?? [];
        list.push(slug);
        byPlatformNum.set(pk, list);
      }
    }
  }

  cachedMembershipIndex = { byCanonicalKey, byPlatformNum };
  return cachedMembershipIndex;
}

export function resolveProblemSheetSlugs(
  problem: { platform: string; problemNumber: number; title: string; url: string },
  membership: CatalogMembershipIndex
): string[] {
  const key = deriveProblemCanonicalKey(problem);
  const byKey = membership.byCanonicalKey.get(key);
  if (byKey && byKey.length > 0) return byKey;
  const byPk = membership.byPlatformNum.get(`${problem.platform}:${problem.problemNumber}`);
  return byPk ?? [];
}

const FAST_RETRY_DB_ERROR_RE = /connection.*closed|econnreset|p1017/i;

async function withDbRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!FAST_RETRY_DB_ERROR_RE.test(msg)) throw err;
    await new Promise((r) => setTimeout(r, 250));
    return await fn();
  }
}

export async function getUserSheetPayload(slug: string, userId: string | null) {
  const sheet = await getSheetBySlug(slug);
  if (!sheet) return null;

  if (!userId) {
    return {
      sheet,
      userStateByKey: {} as Record<string, SheetItemUserState>,
      summary: null as SheetUserSummary | null,
      isPinned: false,
      authenticated: false,
    };
  }

  try {
    const [problems, progressRows, pin] = await withDbRetry(() =>
      Promise.all([
        prisma.problem.findMany({
          where: { userId },
          select: {
            id: true,
            platform: true,
            problemNumber: true,
            title: true,
            url: true,
            status: true,
            currentStep: true,
            nextRevisionAt: true,
            revisionCount: true,
            notes: true,
            revisions: {
              orderBy: { revisedAt: 'desc' },
              take: 1,
              select: {
                confidence: true,
                revisedAt: true,
              },
            },
          },
        }),
        prisma.sheetItemProgress.findMany({
          where: { userId, OR: [{ completed: true }, { bookmarked: true }] },
          select: { canonicalKey: true, completed: true, bookmarked: true },
        }),
        prisma.userSheetPin.findUnique({
          where: { userId_sheetSlug: { userId, sheetSlug: slug } },
          select: { id: true },
        }),
      ])
    );

    const { userStateByKey, summary } = mergeSheetWithUserState(
      sheet,
      problems as UserProblemSnapshot[],
      progressRows
    );

    return {
      sheet,
      userStateByKey,
      summary,
      isPinned: Boolean(pin),
      authenticated: true,
    };
  } catch (err) {
    console.warn('[getUserSheetPayload] DB fallback due to connection error:', err instanceof Error ? err.message : err);
    const { userStateByKey, summary } = mergeSheetWithUserState(sheet, [], []);
    return {
      sheet,
      userStateByKey,
      summary,
      isPinned: false,
      authenticated: true,
    };
  }
}

export async function getCatalogProgressForUser(
  userId: string
): Promise<Record<string, SheetCatalogItemProgress>> {
  const keyIndex = await getCatalogKeyIndex();
  let problems: UserProblemSnapshot[] = [];
  let progressRows: { canonicalKey: string }[] = [];
  let pins: { sheetSlug: string }[] = [];

  try {
    const res = await withDbRetry(() =>
      Promise.all([
        prisma.problem.findMany({
          where: { userId },
          select: {
            id: true,
            platform: true,
            problemNumber: true,
            title: true,
            url: true,
            status: true,
            currentStep: true,
            nextRevisionAt: true,
            revisionCount: true,
            notes: true,
          },
        }),
        prisma.sheetItemProgress.findMany({
          where: { userId, completed: true },
          select: { canonicalKey: true },
        }),
        prisma.userSheetPin.findMany({
          where: { userId },
          select: { sheetSlug: true },
        }),
      ])
    );
    problems = res[0] as UserProblemSnapshot[];
    progressRows = res[1];
    pins = res[2];
  } catch (err) {
    console.warn('[getCatalogProgressForUser] DB fallback due to connection error:', err instanceof Error ? err.message : err);
  }

  const maps = buildProblemLookupMaps(problems);
  const doneKeys = new Set(progressRows.map((r) => r.canonicalKey));
  const pinnedSet = new Set(pins.map((p) => p.sheetSlug));

  const out: Record<string, SheetCatalogItemProgress> = {};
  for (const [slug, items] of keyIndex.entries()) {
    let completedCount = 0;
    let trackedCount = 0;
    let masteredCount = 0;

    for (const item of items) {
      const p = matchSheetItemProblem(item, maps);
      const isDone =
        doneKeys.has(item.canonicalKey) ||
        (p !== null && (p.revisionCount > 0 || p.status === 'MASTERED'));
      if (isDone) completedCount++;
      if (p) {
        trackedCount++;
        if (p.status === 'MASTERED') masteredCount++;
      }
    }

    out[slug] = {
      completedCount,
      trackedCount,
      masteredCount,
      pinned: pinnedSet.has(slug),
    };
  }

  return out;
}
