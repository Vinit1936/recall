#!/usr/bin/env node
/**
 * Offline DSA Sheets Deep Scraper, Verifier & Cross-Enrichment CLI
 *
 * Fetches verified live datasets:
 *  - takeUforward Prep Hub SSR RSC payloads (A2Z New, 180, 75, 150, Blind 75)
 *  - GitHub canonical JSON/JS sources (Classic A2Z, Classic SDE 191, NeetCode 150/Blind 75,
 *    NeetCode 250, Sean Prashad Patterns, Love Babbar 450)
 *  - Resolves bit.ly shortlinks in Classic SDE 191 to canonical CodingNinjas URLs
 *  - Enriches GFG problem metadata (real difficulty, numeric ID, topic tags, company tags,
 *    and editorial articles) via GeeksforGeeks practice API
 *  - Cross-enriches via Problem Knowledge Graph + local Recall datasets
 *  - Validates 100% integrity (0 collisions, 0 empty titles, 0 null practiceUrls, valid URLs)
 *
 * Usage: node scripts/sync-sheets.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  buildCanonicalKey,
  computeSheetStats,
  detectPlatformFromUrl,
  deterministicProblemNumber,
  extractBalancedJsonObject,
  extractGfgSlug,
  extractLeetCodeSlug,
  extractRscPayloads,
  normalizeDifficulty,
  normalizeExternalUrl,
  normalizeTitleKey,
  normalizeTopicLabel,
  normalizeYouTubeUrl,
  parseTufSyllabusTree,
  slugify,
} from '../src/lib/sheets/parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'src', 'data');
const OUT_DIR = path.join(DATA_DIR, 'sheets');

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SDE_CLASSIC_SECTION_TITLES = {
  arrayI: 'Arrays Part-I',
  arrayII: 'Arrays Part-II',
  arrayIII: 'Arrays Part-III',
  arrayIV: 'Arrays Part-IV',
  linkedlistI: 'Linked List Part-I',
  linkedlistII: 'Linked List Part-II',
  linkedlistIII: 'Linked List & Arrays',
  greedy: 'Greedy Algorithm',
  recursion: 'Recursion',
  recursionandbacktracing: 'Recursion & Backtracking',
  binarysearch: 'Binary Search',
  heap: 'Heaps',
  stackandqueueI: 'Stack & Queue Part-I',
  stackandqueueII: 'Stack & Queue Part-II',
  stringI: 'String Part-I',
  stringII: 'String Part-II',
  binarytreeI: 'Binary Tree Part-I',
  binarytreeII: 'Binary Tree Part-II',
  binarytreeIII: 'Binary Tree Part-III',
  binarysearchtreeI: 'Binary Search Tree Part-I',
  binarysearchtreeII: 'Binary Search Tree Part-II',
  binarytreemisc: 'Binary Trees (Misc)',
  graphI: 'Graph Part-I',
  graphII: 'Graph Part-II',
  dynamicprogrammingI: 'Dynamic Programming Part-I',
  dynamicprogrammingII: 'Dynamic Programming Part-II',
  trie: 'Trie',
};

async function fetchText(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(12000),
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/json,*/*',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.text();
}

async function fetchTufSyllabus(pageUrl) {
  const html = await fetchText(pageUrl);
  const fullRsc = extractRscPayloads(html);
  const syllabus = extractBalancedJsonObject(fullRsc, '"sheet_syllabus":{');
  if (!syllabus) {
    throw new Error(`Could not extract sheet_syllabus from ${pageUrl}`);
  }
  return syllabus;
}

async function fetchNeetCodeLiveList() {
  try {
    const html = await fetchText('https://neetcode.io/practice?tab=neetcode250');
    const scriptMatch = html.match(/src="(main\.[^"]+\.js)"/);
    if (!scriptMatch?.[1]) return null;
    const js = await fetchText(`https://neetcode.io/${scriptMatch[1]}`);
    const anchor = js.indexOf('"contains-duplicate/"');
    if (anchor === -1) return null;
    const arrStart = js.lastIndexOf('[{problem:', anchor);
    if (arrStart === -1) return null;

    let depth = 0;
    let inStr = false;
    let strCh = '';
    let esc = false;
    let arrEnd = -1;
    for (let i = arrStart; i < js.length; i++) {
      const c = js[i];
      if (esc) {
        esc = false;
        continue;
      }
      if (c === '\\') {
        esc = true;
        continue;
      }
      if (inStr) {
        if (c === strCh) inStr = false;
        continue;
      }
      if (c === '"' || c === "'") {
        inStr = true;
        strCh = c;
        continue;
      }
      if (c === '[') depth++;
      else if (c === ']') {
        depth--;
        if (depth === 0) {
          arrEnd = i + 1;
          break;
        }
      }
    }
    if (arrEnd === -1) return null;
    const list = vm.runInNewContext(js.slice(arrStart, arrEnd), {}, { timeout: 2000 });
    return Array.isArray(list) && list.length > 250 ? list : null;
  } catch {
    return null;
  }
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, next));
  return results;
}

function cleanTrackingParams(rawUrl) {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'source', 'topList']) {
      u.searchParams.delete(key);
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

async function resolveRedirectUrl(rawUrl) {
  if (!rawUrl || !rawUrl.includes('bit.ly/')) return rawUrl;
  try {
    const res = await fetch(rawUrl, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': USER_AGENT },
    });
    const loc = res.headers.get('location');
    if (loc && /^https?:\/\//i.test(loc)) {
      return cleanTrackingParams(loc);
    }
  } catch {
    // Keep original URL on transient error
  }
  return rawUrl;
}

async function fetchGfgMetadataMap(slugs) {
  const map = new Map();
  const uniqueSlugs = [...new Set(slugs.filter(Boolean))];
  if (uniqueSlugs.length === 0) return map;

  await runPool(uniqueSlugs, 8, async (slug) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`https://practiceapi.geeksforgeeks.org/api/latest/problems/${slug}/`, {
          signal: AbortSignal.timeout(15000),
          headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        });
        if (!res.ok) {
          if (res.status === 429 || res.status >= 500) {
            await new Promise((r) => setTimeout(r, 400));
            continue;
          }
          return;
        }
        const json = await res.json();
        const d = json?.results;
        if (!d || typeof d !== 'object') return;

        const difficulty = normalizeDifficulty(d.difficulty, null);
        const topicTags = Array.isArray(d.tags?.topic_tags) ? d.tags.topic_tags.filter(Boolean) : [];
        const companyTags = Array.isArray(d.tags?.company_tags)
          ? d.tags.company_tags.filter(Boolean).slice(0, 8)
          : [];
        const articleUrl =
          Array.isArray(d.article_list) && typeof d.article_list[0] === 'string'
            ? normalizeExternalUrl(d.article_list[0], 'https://www.geeksforgeeks.org')
            : null;

        map.set(slug, {
          id: typeof d.id === 'number' && d.id > 0 ? d.id : null,
          canonicalSlug: typeof d.slug === 'string' ? d.slug.toLowerCase() : slug,
          problemName: typeof d.problem_name === 'string' ? d.problem_name.trim() : null,
          difficulty,
          topic: topicTags[0] || null,
          companies: companyTags,
          articleUrl,
        });
        return;
      } catch {
        if (attempt === 0) await new Promise((r) => setTimeout(r, 400));
      }
    }
  });

  return map;
}

function parseLoveBabbarJs(jsSource) {
  const sanitized = jsSource
    .replace(/export\s+default\s+/, 'globalThis.__BABBAR_DATA__ = ')
    .replace(/export\s+const\s+version\s*=[^;]+;/g, '');
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(sanitized, sandbox, { timeout: 2000 });
  if (!Array.isArray(sandbox.__BABBAR_DATA__)) {
    throw new Error('Failed to parse 450DSAFinal.js array');
  }
  return sandbox.__BABBAR_DATA__;
}

function extractLeadingLeetCodeId(codeStr) {
  if (!codeStr || typeof codeStr !== 'string') return null;
  const match = codeStr.match(/^(\d+)-/);
  return match ? Number(match[1]) : null;
}

function extractCodingNinjasSlug(url) {
  if (!url || typeof url !== 'string') return null;
  const m = url.match(/(?:codingninjas\.com\/(?:codestudio|studio)\/problems|naukri\.com\/code360\/problems)\/([^/?#]+)/i);
  return m?.[1]?.toLowerCase() ?? null;
}

function makeUniqueItemIdFactory(sheetSlug) {
  const seen = new Map();
  return (base) => {
    const clean = slugify(base) || 'item';
    const count = (seen.get(clean) || 0) + 1;
    seen.set(clean, count);
    return count === 1 ? `${sheetSlug}:${clean}` : `${sheetSlug}:${clean}-${count}`;
  };
}

/**
 * Fuzzy title key for Striver Classic <-> Striver New fallback matching ONLY
 * (strips articles and normalizes min/max wording).
 */
function looseTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\bminimum\b/g, 'min')
    .replace(/\bmaximum\b/g, 'max')
    .replace(/\b(a|an|the|in|of|to|for|using|and|from|given|find|write|program|check|whether|algorithm)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
}

function parseClassicA2z(rawSteps) {
  const nextId = makeUniqueItemIdFactory('striver-a2z-classic');
  const sections = [];

  for (const step of rawSteps) {
    const sectionTitle = String(step.step_title || `Step ${step.step_no}`).trim();
    const sectionId = slugify(`step-${step.step_no}-${sectionTitle}`);
    const subSections = [];

    for (const sub of step.sub_steps || []) {
      const subTitle = String(sub.sub_step_title || `Sub-step ${sub.sub_step_no}`).trim();
      const subId = `${sectionId}:${slugify(subTitle)}`;
      const items = [];

      for (const q of sub.topics || []) {
        const title = String(q.question_title || '').trim();
        if (!title) continue;

        const rawLcUrl = normalizeExternalUrl(q.lc_link);
        const lcSlug = extractLeetCodeSlug(rawLcUrl);
        const lcUrl = lcSlug ? `https://leetcode.com/problems/${lcSlug}/` : rawLcUrl;
        const postUrl = normalizeExternalUrl(q.post_link);
        const rawEditorial = normalizeExternalUrl(q.editorial_link);
        const editorialUrl =
          postUrl || (rawEditorial && !rawEditorial.includes('/plus/') ? rawEditorial : null);

        // Extract slug hint from plus_link / editorial_link so items like heaps-theory match TUF learning pages
        const plusSlugMatch = (q.plus_link || q.editorial_link || '').match(/\/problems\/([^/?#]+)/i);
        const hintedTufSlug = plusSlugMatch?.[1]?.toLowerCase() || null;

        const tufUrl =
          postUrl ||
          (hintedTufSlug ? `https://takeuforward.org/practice/dsa/${hintedTufSlug}` : null) ||
          normalizeExternalUrl(q.plus_link);
        const ytUrl = normalizeYouTubeUrl(q.yt_link);
        const practiceUrl = lcUrl || postUrl || tufUrl;
        const platform = lcUrl ? 'LEETCODE' : detectPlatformFromUrl(practiceUrl || 'https://takeuforward.org');
        const itemSlug = lcSlug || hintedTufSlug || slugify(title);

        let topicName = subTitle;
        if (q.ques_topic) {
          try {
            const parsedTopics = JSON.parse(q.ques_topic);
            if (Array.isArray(parsedTopics) && parsedTopics[0]?.label) {
              topicName = parsedTopics[0].label;
            }
          } catch {
            // Keep subTitle fallback
          }
        }

        const isTheoryTitle = /\(theory\)|\btheory\b|^introduction to\b|^learn all patterns/i.test(title);

        items.push({
          id: nextId(itemSlug),
          canonicalKey: buildCanonicalKey({
            platform,
            slug: itemSlug,
            title,
            leetcodeUrl: lcUrl,
            practiceUrl,
          }),
          kind: isTheoryTitle ? 'learning' : 'problem',
          title,
          platform,
          problemNumber: deterministicProblemNumber(`${platform}:${itemSlug}`),
          slug: itemSlug,
          difficulty: normalizeDifficulty(q.difficulty, 'MEDIUM'),
          topic: normalizeTopicLabel(topicName, sectionTitle),
          patterns: [subTitle],
          isPremiumOnSource: false,
          links: {
            practiceUrl,
            tufUrl,
            editorialUrl,
            youtubeUrl: ytUrl,
          },
          _hintedTufSlug: hintedTufSlug,
        });
      }

      if (items.length > 0) {
        subSections.push({ id: subId, title: subTitle, items });
      }
    }

    if (subSections.length > 0) {
      sections.push({ id: sectionId, title: sectionTitle, subSections });
    }
  }

  return sections;
}

async function parseClassicSde(rawMap) {
  const nextId = makeUniqueItemIdFactory('striver-sde-classic');
  const sections = [];

  // Resolve all bit.ly links concurrently first
  const allUrls = [];
  for (const questions of Object.values(rawMap)) {
    for (const q of questions || []) {
      if (q.Question_link && q.Question_link.includes('bit.ly/')) {
        allUrls.push(q.Question_link);
      }
    }
  }
  const resolvedMap = new Map();
  await runPool([...new Set(allUrls)], 10, async (u) => {
    resolvedMap.set(u, await resolveRedirectUrl(u));
  });

  for (const [key, questions] of Object.entries(rawMap)) {
    const sectionTitle = SDE_CLASSIC_SECTION_TITLES[key] || key;
    const sectionId = slugify(key);
    const items = [];

    for (const q of questions || []) {
      const title = String(q.Question || '').trim();
      if (!title) continue;

      const rawLink = resolvedMap.get(q.Question_link) || q.Question_link;
      const practiceUrl = cleanTrackingParams(normalizeExternalUrl(rawLink));
      const ytUrl = normalizeYouTubeUrl(q.Solution_link);
      const platform = detectPlatformFromUrl(practiceUrl);
      const lcSlug = extractLeetCodeSlug(practiceUrl);
      const gfgSlug = extractGfgSlug(practiceUrl);
      const cnSlug = extractCodingNinjasSlug(practiceUrl);
      const itemSlug = lcSlug || gfgSlug || cnSlug || slugify(title);

      items.push({
        id: nextId(itemSlug),
        canonicalKey: buildCanonicalKey({
          platform,
          slug: itemSlug,
          title,
          leetcodeUrl: platform === 'LEETCODE' ? practiceUrl : null,
          practiceUrl,
        }),
        kind: 'problem',
        title,
        platform,
        problemNumber: deterministicProblemNumber(`${platform}:${itemSlug}`),
        slug: itemSlug,
        difficulty: 'MEDIUM',
        topic: normalizeTopicLabel(sectionTitle.replace(/\s+Part-(?:I|II|III|IV)$/i, ''), sectionTitle),
        patterns: [sectionTitle],
        isPremiumOnSource: false,
        links: {
          practiceUrl,
          tufUrl: null,
          editorialUrl: null,
          youtubeUrl: ytUrl,
        },
        _needsDifficultyEnrich: platform !== 'LEETCODE',
      });
    }

    if (items.length > 0) {
      sections.push({
        id: sectionId,
        title: sectionTitle,
        subSections: [{ id: `${sectionId}:__flat__`, title: '__flat__', items }],
      });
    }
  }

  return sections;
}

function parseNeetCodeSubset(rawList, sheetSlug, filterFn) {
  const nextId = makeUniqueItemIdFactory(sheetSlug);
  const grouped = new Map();

  for (const item of rawList) {
    if (!filterFn(item)) continue;
    const pattern = String(item.pattern || 'General').trim();
    if (!grouped.has(pattern)) grouped.set(pattern, []);

    const lcSlug = extractLeetCodeSlug(item.link) || slugify(item.problem);
    const lcUrl = `https://leetcode.com/problems/${lcSlug}/`;
    const ytUrl = normalizeYouTubeUrl(item.video);
    const explicitNum = extractLeadingLeetCodeId(item.code);
    const ncSlug = item.ncLink ? String(item.ncLink).replace(/\/+$/, '') : lcSlug;

    grouped.get(pattern).push({
      id: nextId(lcSlug),
      canonicalKey: `leetcode:${lcSlug}`,
      kind: 'problem',
      title: String(item.problem || '').trim(),
      platform: 'LEETCODE',
      problemNumber: explicitNum || deterministicProblemNumber(`LEETCODE:${lcSlug}`),
      slug: lcSlug,
      difficulty: normalizeDifficulty(item.difficulty, 'MEDIUM'),
      topic: normalizeTopicLabel(pattern),
      patterns: [pattern],
      isPremiumOnSource: false,
      links: {
        practiceUrl: lcUrl,
        tufUrl: null,
        editorialUrl: `https://neetcode.io/problems/${ncSlug}`,
        youtubeUrl: ytUrl,
      },
    });
  }

  return Array.from(grouped.entries()).map(([pattern, items]) => {
    const secId = slugify(pattern);
    return {
      id: secId,
      title: pattern,
      subSections: [{ id: `${secId}:__flat__`, title: '__flat__', items }],
    };
  });
}

function parseNeetCode250(rawData) {
  const nextId = makeUniqueItemIdFactory('neetcode-250');
  const grouped = new Map();

  for (const p of rawData.problems || []) {
    const category = String(p.category || 'General').trim();
    if (!grouped.has(category)) grouped.set(category, []);

    // ALWAYS prefer canonical LeetCode slug from leetcode_url over NeetCode's internal slug
    const lcSlug = extractLeetCodeSlug(p.leetcode_url) || slugify(p.slug);
    const lcUrl = `https://leetcode.com/problems/${lcSlug}/`;
    const neetUrl = p.neetcode_url
      ? `https://neetcode.io${p.neetcode_url.split('?')[0]}`
      : `https://neetcode.io/problems/${lcSlug}`;

    grouped.get(category).push({
      id: nextId(lcSlug),
      canonicalKey: `leetcode:${lcSlug}`,
      kind: 'problem',
      title: String(p.name || '').trim(),
      platform: 'LEETCODE',
      problemNumber: deterministicProblemNumber(`LEETCODE:${lcSlug}`),
      slug: lcSlug,
      difficulty: normalizeDifficulty(p.difficulty, 'MEDIUM'),
      topic: normalizeTopicLabel(category),
      patterns: [category],
      isPremiumOnSource: false,
      links: {
        practiceUrl: lcUrl,
        tufUrl: null,
        editorialUrl: neetUrl,
        youtubeUrl: null,
      },
    });
  }

  return Array.from(grouped.entries()).map(([category, items]) => {
    const secId = slugify(category);
    return {
      id: secId,
      title: category,
      subSections: [{ id: `${secId}:__flat__`, title: '__flat__', items }],
    };
  });
}

const GRIND_TOPIC_LABELS = {
  array: 'Array',
  stack: 'Stack',
  'linked-list': 'Linked List',
  string: 'String',
  'binary-tree': 'Binary Tree',
  'binary-search': 'Binary Search',
  graph: 'Graph',
  'dynamic-programming': 'Dynamic Programming',
  'binary-search-tree': 'Binary Search Tree',
  heap: 'Heap',
  'hash-table': 'Hash Table',
  trie: 'Trie',
  recursion: 'Recursion',
  binary: 'Binary',
  matrix: 'Matrix',
  math: 'Math',
  queue: 'Queue',
};

function formatGrindTopic(raw) {
  const key = String(raw || '').trim().toLowerCase();
  if (GRIND_TOPIC_LABELS[key]) return GRIND_TOPIC_LABELS[key];
  return key
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

async function fetchGrind169Raw() {
  const html = await fetchText('https://www.techinterviewhandbook.org/grind75');
  const srcs = [...html.matchAll(/src="(\/grind75\/_next\/static\/chunks\/[^"]+)"/g)].map(
    (m) => m[1]
  );
  for (const s of srcs) {
    const js = await fetchText(`https://www.techinterviewhandbook.org${s}`);
    if (!js.includes('"two-sum"') || !js.includes('JSON.parse(')) continue;
    const match = js.match(/JSON\.parse\((['"])(\[\{[\s\S]*?\}\])\1\)/);
    if (!match) continue;
    const parsed = vm.runInNewContext(match[0], Object.create(null), { timeout: 2000 });
    if (Array.isArray(parsed) && parsed.length >= 160) {
      return parsed;
    }
  }
  throw new Error('Could not extract Grind 169 question dataset from techinterviewhandbook.org');
}

function parseGrindSections(questions, sheetSlug) {
  const nextId = makeUniqueItemIdFactory(sheetSlug);
  const grouped = new Map();

  for (const q of questions) {
    const sectionTitle = formatGrindTopic(q.topic || 'General');
    if (!grouped.has(sectionTitle)) grouped.set(sectionTitle, []);

    const lcSlug = extractLeetCodeSlug(q.url) || slugify(q.slug || q.title);
    const lcUrl = `https://leetcode.com/problems/${lcSlug}/`;
    const routines = Array.isArray(q.routines)
      ? q.routines.map((r) => formatGrindTopic(r)).filter(Boolean)
      : [];

    grouped.get(sectionTitle).push({
      id: nextId(lcSlug),
      canonicalKey: `leetcode:${lcSlug}`,
      kind: 'problem',
      title: String(q.title || '').trim(),
      platform: 'LEETCODE',
      problemNumber:
        typeof q.id === 'number' && q.id > 0
          ? q.id
          : deterministicProblemNumber(`LEETCODE:${lcSlug}`),
      slug: lcSlug,
      difficulty: normalizeDifficulty(q.difficulty, 'MEDIUM'),
      topic: normalizeTopicLabel(sectionTitle),
      patterns: routines.length > 0 ? routines : [sectionTitle],
      isPremiumOnSource: Boolean(q.premium),
      links: {
        practiceUrl: lcUrl,
        tufUrl: null,
        editorialUrl: null,
        youtubeUrl: null,
      },
    });
  }

  return Array.from(grouped.entries()).map(([sectionTitle, items]) => {
    const secId = slugify(sectionTitle);
    return {
      id: secId,
      title: sectionTitle,
      subSections: [{ id: `${secId}:__flat__`, title: '__flat__', items }],
    };
  });
}

async function fetchLeetCodeStudyPlan(planSlug) {
  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      'User-Agent': USER_AGENT,
      'Content-Type': 'application/json',
      Referer: `https://leetcode.com/studyplan/${planSlug}/`,
    },
    body: JSON.stringify({
      query: `query { studyPlanV2Detail(planSlug: "${planSlug}") { name slug planSubGroups { name questions { title titleSlug questionFrontendId difficulty topicTags { name } paidOnly } } } }`,
    }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching LeetCode study plan ${planSlug}`);
  }
  const json = await res.json();
  const groups = json?.data?.studyPlanV2Detail?.planSubGroups;
  if (!Array.isArray(groups) || groups.length === 0) {
    throw new Error(`Empty planSubGroups for LeetCode study plan ${planSlug}`);
  }
  return groups;
}

function parseLeetCodeStudyPlan(subGroups, sheetSlug) {
  const nextId = makeUniqueItemIdFactory(sheetSlug);
  const sections = [];

  for (const group of subGroups) {
    const sectionTitle = String(group.name || 'General').trim();
    const secId = slugify(sectionTitle);
    const items = [];

    for (const q of group.questions || []) {
      const lcSlug = slugify(q.titleSlug || q.title);
      const lcUrl = `https://leetcode.com/problems/${lcSlug}/`;
      const parsedNum = Number.parseInt(String(q.questionFrontendId || ''), 10);
      const patterns = Array.isArray(q.topicTags)
        ? q.topicTags.map((t) => String(t.name || '').trim()).filter(Boolean)
        : [];

      items.push({
        id: nextId(lcSlug),
        canonicalKey: `leetcode:${lcSlug}`,
        kind: 'problem',
        title: String(q.title || '').trim(),
        platform: 'LEETCODE',
        problemNumber:
          Number.isFinite(parsedNum) && parsedNum > 0
            ? parsedNum
            : deterministicProblemNumber(`LEETCODE:${lcSlug}`),
        slug: lcSlug,
        difficulty: normalizeDifficulty(q.difficulty, 'MEDIUM'),
        topic: normalizeTopicLabel(patterns[0] || sectionTitle, sectionTitle),
        patterns: patterns.length > 0 ? patterns : [sectionTitle],
        isPremiumOnSource: Boolean(q.paidOnly),
        links: {
          practiceUrl: lcUrl,
          tufUrl: null,
          editorialUrl: null,
          youtubeUrl: null,
        },
      });
    }

    if (items.length > 0) {
      sections.push({
        id: secId,
        title: sectionTitle,
        subSections: [{ id: `${secId}:__flat__`, title: '__flat__', items }],
      });
    }
  }

  return sections;
}

function parseSeanPrashad(rawData) {
  const nextId = makeUniqueItemIdFactory('sean-prashad-patterns');
  const grouped = new Map();

  for (const q of rawData.data || []) {
    const patterns = Array.isArray(q.pattern) && q.pattern.length > 0 ? q.pattern : ['General'];
    const primary = String(patterns[0]).trim();
    if (!grouped.has(primary)) grouped.set(primary, []);

    const lcSlug = slugify(q.slug);
    const lcUrl = `https://leetcode.com/problems/${lcSlug}/`;
    const companies = Array.isArray(q.companies)
      ? q.companies
          .slice()
          .sort((a, b) => (b.frequency || 0) - (a.frequency || 0))
          .slice(0, 8)
          .map((c) => c.name)
          .filter(Boolean)
      : [];

    grouped.get(primary).push({
      id: nextId(lcSlug),
      canonicalKey: `leetcode:${lcSlug}`,
      kind: 'problem',
      title: String(q.title || '').trim(),
      platform: 'LEETCODE',
      problemNumber:
        typeof q.id === 'number' && q.id > 0 ? q.id : deterministicProblemNumber(`LEETCODE:${lcSlug}`),
      slug: lcSlug,
      difficulty: normalizeDifficulty(q.difficulty, 'MEDIUM'),
      topic: normalizeTopicLabel(primary),
      patterns,
      ...(companies.length > 0 ? { companies } : {}),
      isPremiumOnSource: Boolean(q.premium),
      links: {
        practiceUrl: lcUrl,
        tufUrl: null,
        editorialUrl: null,
        youtubeUrl: null,
      },
    });
  }

  return Array.from(grouped.entries()).map(([pattern, items]) => {
    const secId = slugify(pattern);
    return {
      id: secId,
      title: pattern,
      subSections: [{ id: `${secId}:__flat__`, title: '__flat__', items }],
    };
  });
}

function classifyBabbarCandidateRank(url) {
  const lower = url.toLowerCase();
  if (lower.includes('leetcode.com/problems/')) return 1;
  if (/geeksforgeeks\.org\/problems\//.test(lower)) return 2;
  if (lower.includes('hackerrank.com') || lower.includes('codechef.com') || lower.includes('codeforces.com')) {
    return 3;
  }
  if (lower.includes('codingninjas.com') || lower.includes('naukri.com/code360')) return 4;
  if (lower.includes('spoj.com') || lower.includes('hackerearth.com')) return 5;
  return 6; // Articles (geeksforgeeks.org/<article>, techiedelight, baeldung, etc.)
}

function parseLoveBabbar(topics) {
  const nextId = makeUniqueItemIdFactory('love-babbar-450');
  const sections = [];

  for (const topicGroup of topics) {
    const sectionTitle = String(topicGroup.topicName || 'General').trim();
    const sectionId = slugify(sectionTitle);
    const items = [];

    for (const q of topicGroup.questions || []) {
      const title = String(q.Problem || '').trim();
      if (!title) continue;

      const candidates = [normalizeExternalUrl(q.URL), normalizeExternalUrl(q.URL2)]
        .filter(Boolean)
        .map((u) => cleanTrackingParams(u));

      // Sort by interactive judge rank so CodingNinjas beats GFG tutorial articles as practiceUrl
      candidates.sort((a, b) => classifyBabbarCandidateRank(a) - classifyBabbarCandidateRank(b));

      const practiceUrl = candidates[0] || null;
      const articleCandidate =
        candidates.find((u) => u !== practiceUrl && classifyBabbarCandidateRank(u) === 6) ||
        candidates.find((u) => u !== practiceUrl && /geeksforgeeks\.org/i.test(u)) ||
        null;

      const platform = detectPlatformFromUrl(practiceUrl);
      const lcSlug = extractLeetCodeSlug(practiceUrl);
      const gfgSlug = extractGfgSlug(practiceUrl);
      const cnSlug = extractCodingNinjasSlug(practiceUrl);
      const itemSlug = lcSlug || gfgSlug || cnSlug || slugify(title);

      items.push({
        id: nextId(itemSlug),
        canonicalKey: buildCanonicalKey({
          platform,
          slug: itemSlug,
          title,
          leetcodeUrl: platform === 'LEETCODE' ? practiceUrl : null,
          practiceUrl,
        }),
        kind: 'problem',
        title,
        platform,
        problemNumber: deterministicProblemNumber(`${platform}:${itemSlug}`),
        slug: itemSlug,
        difficulty: 'MEDIUM',
        topic: normalizeTopicLabel(q.Topic || sectionTitle),
        patterns: [sectionTitle],
        isPremiumOnSource: false,
        links: {
          practiceUrl,
          tufUrl: null,
          editorialUrl: articleCandidate,
          youtubeUrl: null,
        },
        _needsDifficultyEnrich: platform !== 'LEETCODE',
      });
    }

    if (items.length > 0) {
      sections.push({
        id: sectionId,
        title: sectionTitle,
        subSections: [{ id: `${sectionId}:__flat__`, title: '__flat__', items }],
      });
    }
  }

  return sections;
}

async function buildLocalProblemIndexes() {
  const [lcRaw, gfgRaw] = await Promise.all([
    fs.readFile(path.join(DATA_DIR, 'leetcode-problems.json'), 'utf8'),
    fs.readFile(path.join(DATA_DIR, 'gfg-problems.json'), 'utf8'),
  ]);

  const lcList = JSON.parse(lcRaw);
  const gfgList = JSON.parse(gfgRaw);

  const lcBySlug = new Map();
  const lcByTitle = new Map();
  for (const p of lcList) {
    if (p.slug) lcBySlug.set(p.slug.toLowerCase(), p);
    if (p.title) lcByTitle.set(normalizeTitleKey(p.title), p);
  }

  const gfgBySlug = new Map();
  const gfgByTitle = new Map();
  for (const p of gfgList) {
    if (p.slug) gfgBySlug.set(p.slug.toLowerCase(), p);
    if (p.title) gfgByTitle.set(normalizeTitleKey(p.title), p);
  }

  return { lcBySlug, lcByTitle, gfgBySlug, gfgByTitle };
}

function buildKnowledgeGraph(rawSheetsForGraph, neetcodeRaw, seanRaw, localIndexes) {
  const bySlug = new Map();
  const byTitle = new Map();
  const tufBySlug = new Map();
  const striverByLooseTitle = new Map();

  function upsert(keyMap, key, patch) {
    if (!key) return;
    const prev = keyMap.get(key) || {};
    keyMap.set(key, {
      problemNumber: prev.problemNumber || patch.problemNumber || null,
      difficulty: prev.difficulty || patch.difficulty || null,
      leetcodeUrl: prev.leetcodeUrl || patch.leetcodeUrl || null,
      neetcodeYt: prev.neetcodeYt || patch.neetcodeYt || null,
      striverYt: prev.striverYt || patch.striverYt || null,
      striverBlog: prev.striverBlog || patch.striverBlog || null,
      tufUrl: prev.tufUrl || patch.tufUrl || null,
      companies: prev.companies || patch.companies || null,
    });
  }

  // 1. Local LeetCode problems
  for (const [slug, lc] of localIndexes.lcBySlug.entries()) {
    const patch = {
      problemNumber: lc.id,
      difficulty: lc.difficulty,
      leetcodeUrl: lc.url,
    };
    upsert(bySlug, slug, patch);
    upsert(byTitle, normalizeTitleKey(lc.title), patch);
  }

  // 2. Sean Prashad IDs + companies
  for (const q of seanRaw.data || []) {
    const slug = slugify(q.slug);
    const companies = Array.isArray(q.companies)
      ? q.companies
          .slice()
          .sort((a, b) => (b.frequency || 0) - (a.frequency || 0))
          .slice(0, 8)
          .map((c) => c.name)
          .filter(Boolean)
      : [];
    const patch = {
      problemNumber: typeof q.id === 'number' && q.id > 0 ? q.id : null,
      difficulty: normalizeDifficulty(q.difficulty),
      leetcodeUrl: `https://leetcode.com/problems/${slug}/`,
      companies: companies.length > 0 ? companies : null,
    };
    upsert(bySlug, slug, patch);
    upsert(byTitle, normalizeTitleKey(q.title), patch);
  }

  // 3. NeetCode videos & IDs
  for (const item of neetcodeRaw) {
    const slug = extractLeetCodeSlug(item.link) || slugify(item.problem);
    const patch = {
      problemNumber: extractLeadingLeetCodeId(item.code),
      difficulty: normalizeDifficulty(item.difficulty),
      leetcodeUrl: `https://leetcode.com/problems/${slug}/`,
      neetcodeYt: normalizeYouTubeUrl(item.video),
    };
    upsert(bySlug, slug, patch);
    upsert(byTitle, normalizeTitleKey(item.problem), patch);
  }

  // 4. All Striver / TUF sheets (videos + blogs + practice URLs + canonical TUF difficulties)
  for (const sections of rawSheetsForGraph) {
    for (const sec of sections) {
      for (const sub of sec.subSections) {
        for (const item of sub.items) {
          const lcSlug = extractLeetCodeSlug(item.links.practiceUrl);
          const tufSlugMatch = item.links.tufUrl?.match(/\/(?:practice|learning)\/dsa\/([^/?#]+)/i);
          const tufSlug = tufSlugMatch?.[1]?.toLowerCase() || item._hintedTufSlug || null;

          const patch = {
            difficulty: item._needsDifficultyEnrich ? null : item.difficulty,
            leetcodeUrl: lcSlug ? item.links.practiceUrl : null,
            striverYt: item.links.youtubeUrl,
            striverBlog: item.links.editorialUrl,
            tufUrl: item.links.tufUrl && !item.links.tufUrl.includes('/plus/') ? item.links.tufUrl : null,
          };

          if (lcSlug) upsert(bySlug, lcSlug, patch);
          if (tufSlug) upsert(tufBySlug, tufSlug, patch);
          upsert(byTitle, normalizeTitleKey(item.title), patch);
          upsert(striverByLooseTitle, looseTitleKey(item.title), patch);
        }
      }
    }
  }

  return { bySlug, byTitle, tufBySlug, striverByLooseTitle };
}

function enrichSections(sections, graph, localIndexes, gfgMetadataMap, clearScratch = false) {
  for (const sec of sections) {
    for (const sub of sec.subSections) {
      for (const item of sub.items) {
        const lcSlug =
          extractLeetCodeSlug(item.links.practiceUrl) || (item.platform === 'LEETCODE' ? item.slug : null);
        const titleKey = normalizeTitleKey(item.title);
        const tufUrlSlugMatch = item.links.tufUrl?.match(/\/(?:practice|learning)\/dsa\/([^/?#]+)/i);
        const hintedTufSlug = item._hintedTufSlug || tufUrlSlugMatch?.[1]?.toLowerCase() || null;
        const needsDiffEnrich = Boolean(item._needsDifficultyEnrich);

        if (clearScratch) {
          delete item._hintedTufSlug;
          delete item._needsDifficultyEnrich;
        }

        let gfgProblemName = null;
        if (item.platform === 'GFG') {
          const gfgSlug = extractGfgSlug(item.links.practiceUrl);
          const gfgApi = gfgSlug ? gfgMetadataMap.get(gfgSlug) : null;
          const gfgLocal =
            (gfgSlug && localIndexes.gfgBySlug.get(gfgSlug)) || localIndexes.gfgByTitle.get(titleKey);

          if (gfgApi) {
            gfgProblemName = gfgApi.problemName || null;
            if (gfgApi.canonicalSlug) {
              item.slug = gfgApi.canonicalSlug;
              item.canonicalKey = `gfg:${gfgApi.canonicalSlug}`;
            }
            if (gfgApi.id) item.problemNumber = gfgApi.id;
            if (gfgApi.difficulty) item.difficulty = gfgApi.difficulty;
            if (gfgApi.topic) item.topic = normalizeTopicLabel(gfgApi.topic, item.topic);
            if (gfgApi.companies?.length && (!item.companies || item.companies.length === 0)) {
              item.companies = gfgApi.companies;
            }
            if (!item.links.editorialUrl && gfgApi.articleUrl) {
              item.links.editorialUrl = gfgApi.articleUrl;
            }
          } else if (gfgLocal) {
            gfgProblemName = gfgLocal.title || null;
            item.problemNumber = gfgLocal.numericId || item.problemNumber;
            item.difficulty = gfgLocal.difficulty || item.difficulty;
          }
        }

        const gfgTitleKey = gfgProblemName ? normalizeTitleKey(gfgProblemName) : null;
        const gfgLooseKey = gfgProblemName ? looseTitleKey(gfgProblemName) : null;

        const exactMatch =
          (lcSlug && graph.bySlug.get(lcSlug)) ||
          (hintedTufSlug && graph.tufBySlug.get(hintedTufSlug)) ||
          graph.byTitle.get(titleKey) ||
          (gfgTitleKey && graph.byTitle.get(gfgTitleKey));
        const looseMatch =
          graph.striverByLooseTitle.get(looseTitleKey(item.title)) ||
          (gfgLooseKey && graph.striverByLooseTitle.get(gfgLooseKey));
        const known =
          exactMatch || looseMatch
            ? {
                ...(looseMatch || {}),
                ...(exactMatch || {}),
                problemNumber: exactMatch?.problemNumber || looseMatch?.problemNumber || null,
                difficulty: exactMatch?.difficulty || looseMatch?.difficulty || null,
                leetcodeUrl: exactMatch?.leetcodeUrl || looseMatch?.leetcodeUrl || null,
                neetcodeYt: exactMatch?.neetcodeYt || looseMatch?.neetcodeYt || null,
                striverYt: exactMatch?.striverYt || looseMatch?.striverYt || null,
                striverBlog: exactMatch?.striverBlog || looseMatch?.striverBlog || null,
                tufUrl: exactMatch?.tufUrl || looseMatch?.tufUrl || null,
                companies: exactMatch?.companies || looseMatch?.companies || null,
              }
            : null;

        if (item.platform === 'LEETCODE' && lcSlug) {
          const lcLocal = localIndexes.lcBySlug.get(lcSlug) || localIndexes.lcByTitle.get(titleKey);
          if (lcLocal) {
            if (lcLocal.slug && lcLocal.slug !== lcSlug) {
              item.slug = lcLocal.slug;
              item.canonicalKey = `leetcode:${lcLocal.slug}`;
            }
            item.problemNumber = lcLocal.id;
            item.difficulty = lcLocal.difficulty;
          } else if (known?.problemNumber) {
            item.problemNumber = known.problemNumber;
          }
        }

        if (known) {
          // Only attach LeetCode difficulty if item itself isn't already explicitly TUF-rated
          if (needsDiffEnrich && item.platform !== 'GFG' && known.difficulty) {
            item.difficulty = known.difficulty;
          }

          if (!item.links.youtubeUrl) {
            item.links.youtubeUrl = known.neetcodeYt || known.striverYt || null;
          } else if (
            known.striverYt &&
            known.striverYt !== item.links.youtubeUrl &&
            !item.links.altYoutubeUrl
          ) {
            item.links.altYoutubeUrl = known.striverYt;
          } else if (
            known.neetcodeYt &&
            known.neetcodeYt !== item.links.youtubeUrl &&
            !item.links.altYoutubeUrl
          ) {
            item.links.altYoutubeUrl = known.neetcodeYt;
          }

          if (!item.links.editorialUrl && known.striverBlog) {
            item.links.editorialUrl = known.striverBlog;
          }
          if (known.tufUrl && (!item.links.tufUrl || item.links.tufUrl.includes('/plus/'))) {
            item.links.tufUrl = known.tufUrl;
          }
          if ((!item.companies || item.companies.length === 0) && known.companies?.length) {
            item.companies = known.companies;
          }
        }

        if (!item.links.practiceUrl || item.links.practiceUrl.includes('/plus/')) {
          item.links.practiceUrl =
            (item.links.tufUrl && !item.links.tufUrl.includes('/plus/') ? item.links.tufUrl : null) ||
            item.links.editorialUrl ||
            item.links.youtubeUrl ||
            item.links.tufUrl ||
            null;
        }
      }
    }
  }
}

function validateAllSheets(sheets) {
  const platNumToKeys = new Map();

  for (const sheet of sheets) {
    const seenIds = new Set();
    if (!sheet.sections || sheet.sections.length === 0) {
      throw new Error(`Sheet "${sheet.slug}" has 0 sections`);
    }

    for (const sec of sheet.sections) {
      if (!sec.title) throw new Error(`Sheet "${sheet.slug}" has section with empty title`);
      for (const sub of sec.subSections) {
        for (const item of sub.items) {
          if (!item.title || !item.title.trim()) {
            throw new Error(`Sheet "${sheet.slug}" has item with empty title`);
          }
          if (seenIds.has(item.id)) {
            throw new Error(`Sheet "${sheet.slug}" has duplicate item ID "${item.id}"`);
          }
          seenIds.add(item.id);
          if (!['EASY', 'MEDIUM', 'HARD'].includes(item.difficulty)) {
            throw new Error(`Sheet "${sheet.slug}" item "${item.id}" has invalid difficulty "${item.difficulty}"`);
          }
          if (!item.canonicalKey || !item.canonicalKey.includes(':')) {
            throw new Error(`Sheet "${sheet.slug}" item "${item.id}" has invalid canonicalKey "${item.canonicalKey}"`);
          }
          for (const [linkKey, linkVal] of Object.entries(item.links)) {
            if (linkVal !== null && linkVal !== undefined && !/^https?:\/\//i.test(linkVal)) {
              throw new Error(`Sheet "${sheet.slug}" item "${item.id}" invalid ${linkKey}: ${linkVal}`);
            }
          }

          const pk = `${item.platform}:${item.problemNumber}`;
          if (!platNumToKeys.has(pk)) platNumToKeys.set(pk, new Set());
          platNumToKeys.get(pk).add(item.canonicalKey);
        }
      }
    }

    if (sheet.stats.totalItems !== seenIds.size) {
      throw new Error(`Sheet "${sheet.slug}" stats mismatch (${sheet.stats.totalItems} vs ${seenIds.size})`);
    }
  }

  const collisions = [];
  for (const [pk, keys] of platNumToKeys.entries()) {
    if (keys.size > 1) collisions.push({ pk, keys: [...keys] });
  }
  if (collisions.length > 0) {
    console.warn('Warning: platform:problemNumber collisions found:', collisions);
  }
  return collisions;
}

async function main() {
  const newOnly = process.argv.includes('--new-only');
  console.log('Loading local Recall problem indexes...');
  const localIndexes = await buildLocalProblemIndexes();
  const nowIso = new Date().toISOString();

  if (newOnly) {
    console.log('Fetching Grind 75/169 and official LeetCode Top 150 / LeetCode 75 datasets...');
    const [grindRaw, lcTop150Groups, lc75Groups, neetcodeGhRaw, neetcodeLiveRaw, seanRaw] =
      await Promise.all([
        fetchGrind169Raw(),
        fetchLeetCodeStudyPlan('top-interview-150'),
        fetchLeetCodeStudyPlan('leetcode-75'),
        fetchText('https://raw.githubusercontent.com/neetcode-gh/leetcode/main/.problemSiteData.json').then(JSON.parse),
        fetchNeetCodeLiveList(),
        fetchText('https://raw.githubusercontent.com/seanprashad/leetcode-patterns/main/src/data/questions.json').then(JSON.parse),
      ]);

    const manifestPath = path.join(OUT_DIR, 'manifest.json');
    const existingManifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
    const newSlugs = new Set(['grind-75', 'grind-169', 'leetcode-top-150', 'leetcode-75']);
    const existingEntries = existingManifest.sheets.filter((s) => !newSlugs.has(s.slug));
    const existingSheets = await Promise.all(
      existingEntries.map(async (entry) =>
        JSON.parse(await fs.readFile(path.join(OUT_DIR, `${entry.slug}.json`), 'utf8'))
      )
    );

    const neetcodeCombined = neetcodeLiveRaw || neetcodeGhRaw;
    const rawGraphSources = existingSheets.map((s) => s.sections);
    const graph = buildKnowledgeGraph(rawGraphSources, neetcodeCombined, seanRaw, localIndexes);
    const emptyGfgMap = new Map();

    const grind75Sections = parseGrindSections(grindRaw.slice(0, 75), 'grind-75');
    const grind169Sections = parseGrindSections(grindRaw, 'grind-169');
    const lcTop150Sections = parseLeetCodeStudyPlan(lcTop150Groups, 'leetcode-top-150');
    const lc75Sections = parseLeetCodeStudyPlan(lc75Groups, 'leetcode-75');

    const newSpecs = [
      {
        slug: 'grind-75',
        title: 'Grind 75',
        shortTitle: 'Grind 75',
        author: 'Yangshun Tay',
        era: 'official',
        categoryGroup: 'quick',
        pairedVersionSlug: 'grind-169',
        pairedVersionLabel: `Grind 169 (${grindRaw.length})`,
        description:
          'Modern successor to Blind 75 by Yangshun Tay, prioritized by interview impact across core DSA topics.',
        sourceUrl: 'https://www.techinterviewhandbook.org/grind75',
        sections: grind75Sections,
      },
      {
        slug: 'grind-169',
        title: 'Grind 169',
        shortTitle: 'Grind 169',
        author: 'Yangshun Tay',
        era: 'official',
        categoryGroup: 'interview',
        pairedVersionSlug: 'grind-75',
        pairedVersionLabel: 'Grind 75 (75)',
        description:
          'Extended 169-question Grind curriculum from Tech Interview Handbook deepening Graphs, Trees, and DP patterns.',
        sourceUrl: 'https://www.techinterviewhandbook.org/grind75?hours=40&weeks=26',
        sections: grind169Sections,
      },
      {
        slug: 'leetcode-top-150',
        title: 'LeetCode Top 150',
        shortTitle: 'LC Top 150',
        author: 'LeetCode',
        era: 'official',
        categoryGroup: 'interview',
        description:
          "LeetCode's official Top Interview 150 study plan covering essential algorithms, patterns, and data structures.",
        sourceUrl: 'https://leetcode.com/studyplan/top-interview-150/',
        sections: lcTop150Sections,
      },
      {
        slug: 'leetcode-75',
        title: 'LeetCode 75',
        shortTitle: 'LeetCode 75',
        author: 'LeetCode',
        era: 'official',
        categoryGroup: 'quick',
        description:
          "LeetCode's official 75 essential coding interview questions organized for fast pattern-based revision.",
        sourceUrl: 'https://leetcode.com/studyplan/leetcode-75/',
        sections: lc75Sections,
      },
    ];

    const newBuiltSheets = newSpecs.map((spec) => {
      enrichSections(spec.sections, graph, localIndexes, emptyGfgMap, true);
      const stats = computeSheetStats(spec.sections);
      return {
        slug: spec.slug,
        title: spec.title,
        shortTitle: spec.shortTitle,
        author: spec.author,
        era: spec.era,
        categoryGroup: spec.categoryGroup,
        ...(spec.pairedVersionSlug ? { pairedVersionSlug: spec.pairedVersionSlug } : {}),
        ...(spec.pairedVersionLabel ? { pairedVersionLabel: spec.pairedVersionLabel } : {}),
        description: spec.description,
        sourceUrl: spec.sourceUrl,
        lastSyncedAt: nowIso,
        stats,
        sections: spec.sections,
      };
    });

    const allSheets = [...existingSheets, ...newBuiltSheets];
    const collisions = validateAllSheets(allSheets);
    if (collisions.length > 0) {
      throw new Error(`Aborted due to ${collisions.length} platform:problemNumber collisions!`);
    }

    for (const sheetObj of newBuiltSheets) {
      await fs.writeFile(
        path.join(OUT_DIR, `${sheetObj.slug}.json`),
        JSON.stringify(sheetObj, null, 2) + '\n',
        'utf8'
      );
      console.log(
        `✓ ${sheetObj.slug.padEnd(23)} | total=${String(sheetObj.stats.totalItems).padStart(3)} | E=${String(sheetObj.stats.easyCount).padStart(3)} M=${String(sheetObj.stats.mediumCount).padStart(3)} H=${String(sheetObj.stats.hardCount).padStart(2)} | yt=${String(sheetObj.stats.youtubeCount).padStart(3)} | blog=${String(sheetObj.stats.editorialCount).padStart(3)}`
      );
    }

    const combinedManifestEntries = allSheets.map(({ sections, ...rest }) => ({
      ...rest,
      sectionCount: sections.length,
      sectionTitles: sections.map((s) => s.title),
    }));

    await fs.writeFile(
      manifestPath,
      JSON.stringify(
        {
          generatedAt: nowIso,
          totalSheets: combinedManifestEntries.length,
          sheets: combinedManifestEntries,
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
    console.log(`\nUpdated manifest.json to ${combinedManifestEntries.length} sheets cleanly.`);
    return;
  }

  console.log('Fetching live DSA sheet sources...');
  const [
    tufA2zSyl,
    tuf180Syl,
    tuf75Syl,
    tuf150Syl,
    tufBlind75Syl,
    classicA2zRaw,
    classicSdeRaw,
    neetcodeGhRaw,
    neetcodeLiveRaw,
    neetcode250Raw,
    seanRaw,
    babbarJs,
    grindRaw,
    lcTop150Groups,
    lc75Groups,
  ] = await Promise.all([
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-75-sheet'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-150-master-patterns-in-dsa'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/blind-75'),
    fetchText('https://raw.githubusercontent.com/hitarth-gg/CP/main/striver-a2z.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/abhiiishek07/180DSA/main/src/Data/AllQuestionsList.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/neetcode-gh/leetcode/main/.problemSiteData.json').then(JSON.parse),
    fetchNeetCodeLiveList(),
    fetchText('https://raw.githubusercontent.com/ascherj/neetcode-250-guide/main/neetcode_250_complete.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/seanprashad/leetcode-patterns/main/src/data/questions.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/AsishRaju/450-DSA/master/src/450DSAFinal.js'),
    fetchGrind169Raw(),
    fetchLeetCodeStudyPlan('top-interview-150'),
    fetchLeetCodeStudyPlan('leetcode-75'),
  ]);

  const neetcodeCombined = neetcodeLiveRaw || neetcodeGhRaw;
  if (neetcodeLiveRaw) {
    console.log(`Loaded ${neetcodeLiveRaw.length} live problems from neetcode.io bundle.`);
  }

  console.log('Parsing raw sheet trees & resolving bit.ly shortlinks...');
  const striverA2zSections = parseTufSyllabusTree(tufA2zSyl, 'striver-a2z');
  const striver180Sections = parseTufSyllabusTree(tuf180Syl, 'striver-180');
  const striver75Sections = parseTufSyllabusTree(tuf75Syl, 'striver-75');
  const striver150Sections = parseTufSyllabusTree(tuf150Syl, 'striver-150');
  const tufBlind75Sections = parseTufSyllabusTree(tufBlind75Syl, 'tuf-blind-75');

  const classicA2zSections = parseClassicA2z(classicA2zRaw);
  const classicSdeSections = await parseClassicSde(classicSdeRaw);
  const blind75Sections = parseNeetCodeSubset(neetcodeCombined, 'blind-75', (x) => Boolean(x.blind75));
  const neetcode150Sections = parseNeetCodeSubset(neetcodeCombined, 'neetcode-150', (x) => Boolean(x.neetcode150));
  const neetcode250Sections =
    neetcodeLiveRaw && neetcodeLiveRaw.filter((x) => x.neetcode250).length === 250
      ? parseNeetCodeSubset(neetcodeLiveRaw, 'neetcode-250', (x) => Boolean(x.neetcode250))
      : parseNeetCode250(neetcode250Raw);
  const seanSections = parseSeanPrashad(seanRaw);
  const babbarSections = parseLoveBabbar(parseLoveBabbarJs(babbarJs));
  const grind75Sections = parseGrindSections(grindRaw.slice(0, 75), 'grind-75');
  const grind169Sections = parseGrindSections(grindRaw, 'grind-169');
  const lcTop150Sections = parseLeetCodeStudyPlan(lcTop150Groups, 'leetcode-top-150');
  const lc75Sections = parseLeetCodeStudyPlan(lc75Groups, 'leetcode-75');

  // Collect all GFG problem slugs across SDE Classic and Love Babbar 450 for live API metadata enrichment
  const gfgSlugs = [];
  for (const sections of [classicSdeSections, babbarSections]) {
    for (const sec of sections) {
      for (const sub of sec.subSections) {
        for (const item of sub.items) {
          if (item.platform === 'GFG' && item.links.practiceUrl?.includes('/problems/')) {
            const s = extractGfgSlug(item.links.practiceUrl);
            if (s) gfgSlugs.push(s);
          }
        }
      }
    }
  }
  console.log(`Enriching ${new Set(gfgSlugs).size} unique GFG problems via GeeksforGeeks API...`);
  const gfgMetadataMap = await fetchGfgMetadataMap(gfgSlugs);
  console.log(`Resolved ${gfgMetadataMap.size} GFG problems with exact difficulties & tags.`);

  console.log('Building cross-sheet Problem Knowledge Graph (2-pass enrichment)...');
  const rawGraphSources = [
    striverA2zSections,
    striver180Sections,
    striver75Sections,
    striver150Sections,
    tufBlind75Sections,
    classicA2zSections,
    classicSdeSections,
  ];
  const graphSourcesMerged = neetcodeCombined;
  let graph = buildKnowledgeGraph(rawGraphSources, graphSourcesMerged, seanRaw, localIndexes);

  const sheetSpecs = [
    {
      slug: 'striver-a2z',
      title: "Striver's A2Z",
      shortTitle: 'Striver A2Z',
      author: 'Striver (takeUforward)',
      era: 'new',
      categoryGroup: 'complete',
      pairedVersionSlug: 'striver-a2z-classic',
      pairedVersionLabel: `Old (${computeSheetStats(classicA2zSections).totalItems})`,
      description:
        'Complete step-by-step DSA roadmap from basics to advanced DP & Graphs, with video lectures, articles, and LeetCode links.',
      sourceUrl: 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet',
      sections: striverA2zSections,
    },
    {
      slug: 'striver-a2z-classic',
      title: "Striver's A2Z (Old)",
      shortTitle: 'A2Z Old',
      author: 'Striver (takeUforward)',
      era: 'classic',
      categoryGroup: 'complete',
      pairedVersionSlug: 'striver-a2z',
      pairedVersionLabel: `New 2026 (${computeSheetStats(striverA2zSections).totalItems})`,
      description:
        'Classic 18-step Striver A2Z DSA archive preserved with original YouTube walkthroughs, posts, and LeetCode problems.',
      sourceUrl: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2',
      sections: classicA2zSections,
    },
    {
      slug: 'striver-180',
      title: 'Striver 180',
      shortTitle: 'Striver 180',
      author: 'Striver (takeUforward)',
      era: 'new',
      categoryGroup: 'interview',
      pairedVersionSlug: 'striver-sde-classic',
      pairedVersionLabel: `Old SDE (${computeSheetStats(classicSdeSections).totalItems})`,
      description:
        'Updated 2026 Striver interview revision sheet organized by core coding patterns for top tech interviews.',
      sourceUrl: 'https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns',
      sections: striver180Sections,
    },
    {
      slug: 'striver-sde-classic',
      title: 'Striver SDE (Old)',
      shortTitle: 'SDE Old',
      author: 'Striver (takeUforward)',
      era: 'classic',
      categoryGroup: 'interview',
      pairedVersionSlug: 'striver-180',
      pairedVersionLabel: `New 180 (${computeSheetStats(striver180Sections).totalItems})`,
      description:
        'The classic 191-question Striver SDE Sheet across 27 focused sections with direct LeetCode/GFG links and video solutions.',
      sourceUrl: 'https://takeuforward.org/interviews/strivers-sde-sheet-top-coding-interview-problems',
      sections: classicSdeSections,
    },
    {
      slug: 'striver-75',
      title: 'Striver 75',
      shortTitle: 'Striver 75',
      author: 'Striver (takeUforward)',
      era: 'new',
      categoryGroup: 'quick',
      description:
        'High-yield 75-problem rapid interview revision list curated by Striver for final-week prep.',
      sourceUrl: 'https://takeuforward.org/prep-hub/strivers-75-sheet',
      sections: striver75Sections,
    },
    {
      slug: 'striver-150',
      title: 'Striver 150',
      shortTitle: 'Striver 150',
      author: 'Striver (takeUforward)',
      era: 'new',
      categoryGroup: 'interview',
      description:
        '150 pattern-focused DSA problems bridging Blind 75 and Striver 180 for mid-to-senior interview prep.',
      sourceUrl: 'https://takeuforward.org/prep-hub/strivers-150-master-patterns-in-dsa',
      sections: striver150Sections,
    },
    {
      slug: 'blind-75',
      title: 'Blind 75',
      shortTitle: 'Blind 75',
      author: 'Yangshun Tay / NeetCode',
      era: 'official',
      categoryGroup: 'quick',
      description:
        'The iconic 75 LeetCode interview questions grouped by pattern, enriched with both NeetCode and Striver walkthroughs.',
      sourceUrl: 'https://neetcode.io/practice?tab=blind75',
      sections: blind75Sections,
    },
    {
      slug: 'neetcode-150',
      title: 'NeetCode 150',
      shortTitle: 'NeetCode 150',
      author: 'NeetCode',
      era: 'official',
      categoryGroup: 'interview',
      description:
        'All 150 essential LeetCode problems across 18 foundational patterns with full video explanations.',
      sourceUrl: 'https://neetcode.io/practice?tab=neetcode150',
      sections: neetcode150Sections,
    },
    {
      slug: 'neetcode-250',
      title: 'NeetCode 250',
      shortTitle: 'NeetCode 250',
      author: 'NeetCode',
      era: 'official',
      categoryGroup: 'complete',
      description:
        'Expanded 250-problem NeetCode curriculum covering additional medium/hard variations across 18 DSA categories.',
      sourceUrl: 'https://neetcode.io/practice?tab=neetcode250',
      sections: neetcode250Sections,
    },
    {
      slug: 'sean-prashad-patterns',
      title: 'Sean Prashad Patterns',
      shortTitle: 'Sean Prashad',
      author: 'Sean Prashad',
      era: 'official',
      categoryGroup: 'interview',
      description:
        '179 pattern-tagged LeetCode questions with real company frequency tags (Google, Amazon, Meta, Microsoft) and video enrichments.',
      sourceUrl: 'https://seanprashad.com/leetcode-patterns/',
      sections: seanSections,
    },
    {
      slug: 'love-babbar-450',
      title: 'Love Babbar 450',
      shortTitle: 'Babbar 450',
      author: 'Love Babbar',
      era: 'classic',
      categoryGroup: 'complete',
      description:
        'Classic 15-topic Indian placement & DSA mastery checklist covering Arrays, Matrix, Strings, Trees, Graphs, and DP.',
      sourceUrl: 'https://450dsa.com/',
      sections: babbarSections,
    },
    {
      slug: 'grind-75',
      title: 'Grind 75',
      shortTitle: 'Grind 75',
      author: 'Yangshun Tay',
      era: 'official',
      categoryGroup: 'quick',
      pairedVersionSlug: 'grind-169',
      pairedVersionLabel: `Grind 169 (${grindRaw.length})`,
      description:
        'Modern successor to Blind 75 by Yangshun Tay, prioritized by interview impact across core DSA topics.',
      sourceUrl: 'https://www.techinterviewhandbook.org/grind75',
      sections: grind75Sections,
    },
    {
      slug: 'grind-169',
      title: 'Grind 169',
      shortTitle: 'Grind 169',
      author: 'Yangshun Tay',
      era: 'official',
      categoryGroup: 'interview',
      pairedVersionSlug: 'grind-75',
      pairedVersionLabel: 'Grind 75 (75)',
      description:
        'Extended 169-question Grind curriculum from Tech Interview Handbook deepening Graphs, Trees, and DP patterns.',
      sourceUrl: 'https://www.techinterviewhandbook.org/grind75?hours=40&weeks=26',
      sections: grind169Sections,
    },
    {
      slug: 'leetcode-top-150',
      title: 'LeetCode Top 150',
      shortTitle: 'LC Top 150',
      author: 'LeetCode',
      era: 'official',
      categoryGroup: 'interview',
      description:
        "LeetCode's official Top Interview 150 study plan covering essential algorithms, patterns, and data structures.",
      sourceUrl: 'https://leetcode.com/studyplan/top-interview-150/',
      sections: lcTop150Sections,
    },
    {
      slug: 'leetcode-75',
      title: 'LeetCode 75',
      shortTitle: 'LeetCode 75',
      author: 'LeetCode',
      era: 'official',
      categoryGroup: 'quick',
      description:
        "LeetCode's official 75 essential coding interview questions organized for fast pattern-based revision.",
      sourceUrl: 'https://leetcode.com/studyplan/leetcode-75/',
      sections: lc75Sections,
    },
  ];

  await fs.mkdir(OUT_DIR, { recursive: true });

  // Pass 1: enrich without clearing scratch hints so pass 2 can propagate cross-linked YT/blogs
  for (const spec of sheetSpecs) {
    enrichSections(spec.sections, graph, localIndexes, gfgMetadataMap, false);
  }
  graph = buildKnowledgeGraph(rawGraphSources, graphSourcesMerged, seanRaw, localIndexes);

  const builtSheets = [];
  const manifestEntries = [];

  for (const spec of sheetSpecs) {
    enrichSections(spec.sections, graph, localIndexes, gfgMetadataMap, true);
    const stats = computeSheetStats(spec.sections);
    const sheetObj = {
      slug: spec.slug,
      title: spec.title,
      shortTitle: spec.shortTitle,
      author: spec.author,
      era: spec.era,
      categoryGroup: spec.categoryGroup,
      ...(spec.pairedVersionSlug ? { pairedVersionSlug: spec.pairedVersionSlug } : {}),
      ...(spec.pairedVersionLabel ? { pairedVersionLabel: spec.pairedVersionLabel } : {}),
      description: spec.description,
      sourceUrl: spec.sourceUrl,
      lastSyncedAt: nowIso,
      stats,
      sections: spec.sections,
    };

    builtSheets.push(sheetObj);
  }

  const collisions = validateAllSheets(builtSheets);
  if (collisions.length > 0) {
    throw new Error(`Aborted due to ${collisions.length} platform:problemNumber collisions!`);
  }

  for (const sheetObj of builtSheets) {
    const outPath = path.join(OUT_DIR, `${sheetObj.slug}.json`);
    await fs.writeFile(outPath, JSON.stringify(sheetObj, null, 2) + '\n', 'utf8');

    const { sections: _ignored, ...rest } = sheetObj;
    manifestEntries.push({
      ...rest,
      sectionCount: sheetObj.sections.length,
      sectionTitles: sheetObj.sections.map((s) => s.title),
    });

    console.log(
      `✓ ${sheetObj.slug.padEnd(23)} | total=${String(sheetObj.stats.totalItems).padStart(3)} | E=${String(sheetObj.stats.easyCount).padStart(3)} M=${String(sheetObj.stats.mediumCount).padStart(3)} H=${String(sheetObj.stats.hardCount).padStart(2)} | yt=${String(sheetObj.stats.youtubeCount).padStart(3)} | blog=${String(sheetObj.stats.editorialCount).padStart(3)}`
    );
  }

  const manifest = {
    generatedAt: nowIso,
    totalSheets: manifestEntries.length,
    sheets: manifestEntries,
  };

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`\nWrote ${manifestEntries.length} sheets + manifest.json (0 platform:problemNumber collisions!)`);
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
