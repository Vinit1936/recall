import type { PlatformResolver, ResolveResult, ProblemMeta } from './types';

let cachedProblemMap: Map<number, ProblemMeta> | null = null;
let cachedProblems: ProblemMeta[] | null = null;

async function ensureProblemsLoaded(): Promise<{ map: Map<number, ProblemMeta>; list: ProblemMeta[] }> {
  if (!cachedProblemMap || !cachedProblems) {
    const raw = (await import('../../data/leetcode-problems.json')).default as any[];
    cachedProblems = raw.map((p) => ({
      problemNumber: p.id,
      title: p.title,
      difficulty: p.difficulty,
      topic: p.topic,
      url: p.url,
    }));
    cachedProblemMap = new Map<number, ProblemMeta>(
      cachedProblems.map((p) => [p.problemNumber!, p])
    );
  }
  return { map: cachedProblemMap, list: cachedProblems };
}

export async function searchLeetCodeProblems(query: string, limit = 6): Promise<ProblemMeta[]> {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  const { list } = await ensureProblemsLoaded();
  const isNumeric = /^\d+$/.test(trimmed);
  const scored: { item: ProblemMeta; rank: number }[] = [];

  for (const item of list) {
    const titleLower = item.title.toLowerCase();
    const numStr = String(item.problemNumber ?? '');

    if (isNumeric) {
      if (numStr === trimmed) {
        scored.push({ item, rank: 0 });
      } else if (numStr.startsWith(trimmed)) {
        scored.push({ item, rank: 2 });
      } else if (titleLower.includes(trimmed)) {
        scored.push({ item, rank: 3 });
      }
      continue;
    }

    if (titleLower === trimmed) {
      scored.push({ item, rank: 1 });
    } else if (titleLower.startsWith(trimmed)) {
      scored.push({ item, rank: 2 });
    } else if (titleLower.includes(trimmed)) {
      scored.push({ item, rank: 3 });
    }
  }

  scored.sort((a, b) => a.rank - b.rank || (a.item.problemNumber ?? 0) - (b.item.problemNumber ?? 0));
  return scored.slice(0, limit).map((s) => s.item);
}

class LeetCodeResolver implements PlatformResolver {
  async resolve(identifier: string): Promise<ResolveResult> {
    const id = parseInt(identifier, 10);
    if (isNaN(id)) return { found: false };
    const { map } = await ensureProblemsLoaded();
    const data = map.get(id);
    if (!data) return { found: false };
    return { found: true, data };
  }
}

export const leetcodeResolver = new LeetCodeResolver();
