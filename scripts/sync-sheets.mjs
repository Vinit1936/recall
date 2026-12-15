#!/usr/bin/env node
/**
 * Offline DSA Sheets Scraper, Normalizer & Cross-Enrichment CLI
 *
 * Fetches verified live datasets (takeUforward Prep Hub SSR RSC + GitHub JSONs),
 * cross-enriches with local Recall problem datasets (`leetcode-problems.json`, `gfg-problems.json`),
 * validates integrity, and writes static JSON files under `src/data/sheets/`.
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

function parseLoveBabbarJs(jsSource) {
  // Strip ES module exports and evaluate in an isolated vm context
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

function makeUniqueItemIdFactory(sheetSlug) {
  const seen = new Map();
  return (base) => {
    const clean = slugify(base) || 'item';
    const count = (seen.get(clean) || 0) + 1;
    seen.set(clean, count);
    return count === 1 ? `${sheetSlug}:${clean}` : `${sheetSlug}:${clean}-${count}`;
  };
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

        const lcUrl = normalizeExternalUrl(q.lc_link);
        const postUrl = normalizeExternalUrl(q.post_link);
        const rawEditorial = normalizeExternalUrl(q.editorial_link);
        const editorialUrl =
          postUrl || (rawEditorial && !rawEditorial.includes('/plus/') ? rawEditorial : null);
        const tufUrl = normalizeExternalUrl(q.plus_link) || postUrl;
        const ytUrl = normalizeYouTubeUrl(q.yt_link);
        const practiceUrl = lcUrl || postUrl || tufUrl;
        const platform = lcUrl ? 'LEETCODE' : detectPlatformFromUrl(practiceUrl || 'https://takeuforward.org');
        const lcSlug = extractLeetCodeSlug(lcUrl);
        const itemSlug = lcSlug || slugify(q.id ? `${title}` : title);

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

        items.push({
          id: nextId(itemSlug),
          canonicalKey: buildCanonicalKey({
            platform,
            slug: itemSlug,
            title,
            leetcodeUrl: lcUrl,
            practiceUrl,
          }),
          kind: 'problem',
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

function parseClassicSde(rawMap) {
  const nextId = makeUniqueItemIdFactory('striver-sde-classic');
  const sections = [];

  for (const [key, questions] of Object.entries(rawMap)) {
    const sectionTitle = SDE_CLASSIC_SECTION_TITLES[key] || key;
    const sectionId = slugify(key);
    const items = [];

    for (const q of questions || []) {
      const title = String(q.Question || '').trim();
      if (!title) continue;

      const practiceUrl = normalizeExternalUrl(q.Question_link);
      const ytUrl = normalizeYouTubeUrl(q.Solution_link);
      const platform = detectPlatformFromUrl(practiceUrl);
      const lcSlug = extractLeetCodeSlug(practiceUrl);
      const gfgSlug = extractGfgSlug(practiceUrl);
      const itemSlug = lcSlug || gfgSlug || slugify(title);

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
        editorialUrl: `https://neetcode.io/problems/${lcSlug}`,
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

    const lcSlug = p.slug ? slugify(p.slug) : extractLeetCodeSlug(p.leetcode_url);
    const lcUrl = normalizeExternalUrl(p.leetcode_url) || `https://leetcode.com/problems/${lcSlug}/`;
    const neetUrl = p.neetcode_url ? `https://neetcode.io${p.neetcode_url.split('?')[0]}` : `https://neetcode.io/problems/${lcSlug}`;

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
      problemNumber: typeof q.id === 'number' && q.id > 0 ? q.id : deterministicProblemNumber(`LEETCODE:${lcSlug}`),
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

      const url1 = normalizeExternalUrl(q.URL);
      const url2 = normalizeExternalUrl(q.URL2);
      // Prefer LeetCode > GFG > CodingNinjas > any valid URL
      const candidates = [url1, url2].filter(Boolean);
      const lcUrl = candidates.find((u) => u.toLowerCase().includes('leetcode.com')) || null;
      const gfgUrl = candidates.find((u) => u.toLowerCase().includes('geeksforgeeks.org')) || null;
      const practiceUrl = lcUrl || gfgUrl || candidates[0] || null;
      const platform = detectPlatformFromUrl(practiceUrl);
      const lcSlug = extractLeetCodeSlug(lcUrl);
      const gfgSlug = extractGfgSlug(gfgUrl);
      const itemSlug = lcSlug || gfgSlug || slugify(title);

      items.push({
        id: nextId(itemSlug),
        canonicalKey: buildCanonicalKey({
          platform,
          slug: itemSlug,
          title,
          leetcodeUrl: lcUrl,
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
          editorialUrl: gfgUrl && gfgUrl !== practiceUrl ? gfgUrl : null,
          youtubeUrl: null,
        },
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

  // 4. All Striver / TUF sheets (videos + blogs + practice URLs)
  for (const sections of rawSheetsForGraph) {
    for (const sec of sections) {
      for (const sub of sec.subSections) {
        for (const item of sub.items) {
          const lcSlug = extractLeetCodeSlug(item.links.practiceUrl);
          const patch = {
            leetcodeUrl: lcSlug ? item.links.practiceUrl : null,
            striverYt: item.links.youtubeUrl,
            striverBlog: item.links.editorialUrl,
            tufUrl: item.links.tufUrl,
          };
          if (lcSlug) upsert(bySlug, lcSlug, patch);
          upsert(byTitle, normalizeTitleKey(item.title), patch);
        }
      }
    }
  }

  return { bySlug, byTitle };
}

function enrichSections(sections, graph, localIndexes) {
  for (const sec of sections) {
    for (const sub of sec.subSections) {
      for (const item of sub.items) {
        const lcSlug = extractLeetCodeSlug(item.links.practiceUrl) || (item.platform === 'LEETCODE' ? item.slug : null);
        const titleKey = normalizeTitleKey(item.title);
        const known = (lcSlug && graph.bySlug.get(lcSlug)) || graph.byTitle.get(titleKey);

        if (item.platform === 'LEETCODE' && lcSlug) {
          const lcLocal = localIndexes.lcBySlug.get(lcSlug);
          if (lcLocal) {
            item.problemNumber = lcLocal.id;
            item.difficulty = lcLocal.difficulty;
          } else if (known?.problemNumber) {
            item.problemNumber = known.problemNumber;
          }
        }

        if (item.platform === 'GFG') {
          const gfgSlug = extractGfgSlug(item.links.practiceUrl);
          const gfgLocal =
            (gfgSlug && localIndexes.gfgBySlug.get(gfgSlug)) || localIndexes.gfgByTitle.get(titleKey);
          if (gfgLocal) {
            item.problemNumber = gfgLocal.numericId || item.problemNumber;
            item.difficulty = gfgLocal.difficulty || item.difficulty;
          }
        }

        if (known) {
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
          // If Love Babbar / Classic SDE had default MEDIUM and no LC/GFG match, pull canonical difficulty
          if (
            known.difficulty &&
            item.platform !== 'LEETCODE' &&
            item.difficulty === 'MEDIUM' &&
            known.leetcodeUrl &&
            !item.links.practiceUrl
          ) {
            item.links.practiceUrl = known.leetcodeUrl;
          }
        }

        if (!item.links.practiceUrl) {
          item.links.practiceUrl = item.links.tufUrl || item.links.editorialUrl || item.links.youtubeUrl || null;
        } else if (item.links.practiceUrl.includes('/plus/') && item.links.tufUrl && !item.links.tufUrl.includes('/plus/')) {
          item.links.practiceUrl = item.links.tufUrl;
        }
      }
    }
  }
}

function validateSheet(sheet) {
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
      }
    }
  }

  if (sheet.stats.totalItems !== seenIds.size) {
    throw new Error(`Sheet "${sheet.slug}" stats mismatch (${sheet.stats.totalItems} vs ${seenIds.size})`);
  }
}

async function main() {
  console.log('Loading local Recall problem indexes...');
  const localIndexes = await buildLocalProblemIndexes();

  console.log('Fetching live DSA sheet sources...');
  const [
    tufA2zSyl,
    tuf180Syl,
    tuf75Syl,
    tuf150Syl,
    tufBlind75Syl,
    classicA2zRaw,
    classicSdeRaw,
    neetcodeRaw,
    neetcode250Raw,
    seanRaw,
    babbarJs,
  ] = await Promise.all([
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-75-sheet'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/strivers-150-master-patterns-in-dsa'),
    fetchTufSyllabus('https://takeuforward.org/prep-hub/blind-75'),
    fetchText('https://raw.githubusercontent.com/hitarth-gg/CP/main/striver-a2z.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/abhiiishek07/180DSA/main/src/Data/AllQuestionsList.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/neetcode-gh/leetcode/main/.problemSiteData.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/ascherj/neetcode-250-guide/main/neetcode_250_complete.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/seanprashad/leetcode-patterns/main/src/data/questions.json').then(JSON.parse),
    fetchText('https://raw.githubusercontent.com/AsishRaju/450-DSA/master/src/450DSAFinal.js'),
  ]);

  console.log('Parsing raw sheet trees...');
  const striverA2zSections = parseTufSyllabusTree(tufA2zSyl, 'striver-a2z');
  const striver180Sections = parseTufSyllabusTree(tuf180Syl, 'striver-180');
  const striver75Sections = parseTufSyllabusTree(tuf75Syl, 'striver-75');
  const striver150Sections = parseTufSyllabusTree(tuf150Syl, 'striver-150');
  const tufBlind75Sections = parseTufSyllabusTree(tufBlind75Syl, 'tuf-blind-75');

  const classicA2zSections = parseClassicA2z(classicA2zRaw);
  const classicSdeSections = parseClassicSde(classicSdeRaw);
  const blind75Sections = parseNeetCodeSubset(neetcodeRaw, 'blind-75', (x) => Boolean(x.blind75));
  const neetcode150Sections = parseNeetCodeSubset(neetcodeRaw, 'neetcode-150', (x) => Boolean(x.neetcode150));
  const neetcode250Sections = parseNeetCode250(neetcode250Raw);
  const seanSections = parseSeanPrashad(seanRaw);
  const babbarSections = parseLoveBabbar(parseLoveBabbarJs(babbarJs));

  console.log('Building cross-sheet Problem Knowledge Graph...');
  const graph = buildKnowledgeGraph(
    [
      striverA2zSections,
      striver180Sections,
      striver75Sections,
      striver150Sections,
      tufBlind75Sections,
      classicA2zSections,
      classicSdeSections,
    ],
    neetcodeRaw,
    seanRaw,
    localIndexes
  );

  const nowIso = new Date().toISOString();

  const sheetSpecs = [
    {
      slug: 'striver-a2z',
      title: "Striver's A2Z DSA Sheet",
      shortTitle: 'Striver A2Z',
      author: 'Striver (takeUforward)',
      era: 'new',
      categoryGroup: 'roadmaps',
      pairedVersionSlug: 'striver-a2z-classic',
      pairedVersionLabel: `Classic (${computeSheetStats(classicA2zSections).totalItems})`,
      description:
        'Complete step-by-step DSA roadmap from basics to advanced DP & Graphs, with video lectures, articles, and LeetCode links.',
      sourceUrl: 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet',
      sections: striverA2zSections,
    },
    {
      slug: 'striver-a2z-classic',
      title: "Striver's A2Z DSA Sheet (Classic)",
      shortTitle: 'A2Z Classic',
      author: 'Striver (takeUforward)',
      era: 'classic',
      categoryGroup: 'roadmaps',
      pairedVersionSlug: 'striver-a2z',
      pairedVersionLabel: `New 2026 (${computeSheetStats(striverA2zSections).totalItems})`,
      description:
        'Classic 18-step Striver A2Z DSA archive preserved with original YouTube walkthroughs, posts, and LeetCode problems.',
      sourceUrl: 'https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2',
      sections: classicA2zSections,
    },
    {
      slug: 'striver-180',
      title: "Striver's 180 (Master Patterns)",
      shortTitle: 'Striver 180',
      author: 'Striver (takeUforward)',
      era: 'new',
      categoryGroup: 'interview',
      pairedVersionSlug: 'striver-sde-classic',
      pairedVersionLabel: `Classic SDE (${computeSheetStats(classicSdeSections).totalItems})`,
      description:
        'Updated 2026 Striver interview revision sheet organized by core coding patterns for top tech interviews.',
      sourceUrl: 'https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns',
      sections: striver180Sections,
    },
    {
      slug: 'striver-sde-classic',
      title: "Striver's SDE Sheet (Classic 191)",
      shortTitle: 'SDE 191',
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
      title: "Striver's 75 Last-Minute Sheet",
      shortTitle: 'Striver 75',
      author: 'Striver (takeUforward)',
      era: 'new',
      categoryGroup: 'interview',
      description:
        'High-yield 75-problem rapid interview revision list curated by Striver for final-week prep.',
      sourceUrl: 'https://takeuforward.org/prep-hub/strivers-75-sheet',
      sections: striver75Sections,
    },
    {
      slug: 'striver-150',
      title: "Striver's 150 Master Patterns",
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
      title: 'Blind 75 Must-Do List',
      shortTitle: 'Blind 75',
      author: 'Yangshun Tay / NeetCode',
      era: 'official',
      categoryGroup: 'interview',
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
      categoryGroup: 'patterns',
      description:
        'Expanded 250-problem NeetCode curriculum covering additional medium/hard variations across 18 DSA categories.',
      sourceUrl: 'https://neetcode.io/practice?tab=neetcode250',
      sections: neetcode250Sections,
    },
    {
      slug: 'sean-prashad-patterns',
      title: 'Sean Prashad LeetCode Patterns',
      shortTitle: 'Sean Prashad',
      author: 'Sean Prashad',
      era: 'official',
      categoryGroup: 'patterns',
      description:
        '179 pattern-tagged LeetCode questions with real company frequency tags (Google, Amazon, Meta, Microsoft) and video enrichments.',
      sourceUrl: 'https://seanprashad.com/leetcode-patterns/',
      sections: seanSections,
    },
    {
      slug: 'love-babbar-450',
      title: 'Love Babbar 450 DSA Cracker',
      shortTitle: 'Babbar 450',
      author: 'Love Babbar',
      era: 'classic',
      categoryGroup: 'roadmaps',
      description:
        'Classic 15-topic Indian placement & DSA mastery checklist covering Arrays, Matrix, Strings, Trees, Graphs, and DP.',
      sourceUrl: 'https://450dsa.com/',
      sections: babbarSections,
    },
  ];

  await fs.mkdir(OUT_DIR, { recursive: true });

  const manifestEntries = [];

  for (const spec of sheetSpecs) {
    enrichSections(spec.sections, graph, localIndexes);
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

    validateSheet(sheetObj);

    const outPath = path.join(OUT_DIR, `${spec.slug}.json`);
    await fs.writeFile(outPath, JSON.stringify(sheetObj, null, 2) + '\n', 'utf8');

    const { sections: _ignored, ...rest } = sheetObj;
    manifestEntries.push({
      ...rest,
      sectionCount: spec.sections.length,
      sectionTitles: spec.sections.map((s) => s.title),
    });

    console.log(
      `✓ ${spec.slug.padEnd(23)} | total=${String(stats.totalItems).padStart(3)} | problems=${String(stats.problemCount).padStart(3)} | lc=${String(stats.leetcodeCount).padStart(3)} | yt=${String(stats.youtubeCount).padStart(3)} | blog=${String(stats.editorialCount).padStart(3)}`
    );
  }

  const manifest = {
    generatedAt: nowIso,
    totalSheets: manifestEntries.length,
    sheets: manifestEntries,
  };

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`\nWrote ${manifestEntries.length} sheets + manifest.json to src/data/sheets/`);
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
