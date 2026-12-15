#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { computeSheetStats, extractLeetCodeSlug } from '../src/lib/sheets/parser.mjs';

const SHEETS_DIR = path.resolve(process.cwd(), 'src/data/sheets');
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'in', 'of', 'to', 'for', 'and', 'or', 'on', 'with', 'using', 'from',
  'by', 'is', 'are', 'given', 'find', 'check', 'print', 'write', 'program', 'implement',
  'algorithm', 'problem', 'problems', 'question', 'method', 'without', 'all', 'which',
  'into', 'two', 'one', 'part', 'i', 'ii', 'iii', 'iv', 'dsa', 'sheet', 'strivers', 'a2z',
  'course', 'understand', 'return', 'most', 'frequent', 'used', 'containers', 'tutorial',
]);

function normalizeTitle(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/paranthes/g, 'parenthes')
    .replace(/\bll\b/g, 'linked list')
    .replace(/\bdll\b/g, 'doubly linked list')
    .replace(/\bmin\b/g, 'minimum')
    .replace(/\bmax\b/g, 'maximum')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokenize(str) {
  return normalizeTitle(str)
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function tokenOverlapScore(aTokens, bTokens) {
  if (aTokens.length === 0 || bTokens.length === 0) return 0;
  const setA = new Set(aTokens);
  const setB = new Set(bTokens);
  let hits = 0;
  for (const t of setA) {
    if (setB.has(t)) hits++;
  }
  const recallA = hits / setA.size;
  const jaccard = hits / (setA.size + setB.size - hits);
  return recallA * 0.68 + jaccard * 0.32;
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

async function fetchUrlStatus(url) {
  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 8000);
    let res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: ac.signal,
      headers: { 'User-Agent': UA },
    });
    if (res.status === 405 || res.status === 403) {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: ac.signal,
        headers: { 'User-Agent': UA },
      });
    }
    clearTimeout(timer);
    return res.status;
  } catch {
    return 0;
  }
}

async function fetchTufSitemap() {
  const res = await fetch('https://takeuforward.org/sitemap.xml', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`TUF sitemap failed: ${res.status}`);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/\/$/, ''));
  const exactSet = new Set(locs);

  const categorized = locs.map((url) => {
    const seg = url.split('/').pop() || '';
    const isPractice = url.includes('/practice/dsa/');
    const isBlog =
      url.includes('/blogs/') ||
      url.includes('/data-structure/') ||
      url.includes('/c-plus-plus/') ||
      url.includes('/java/') ||
      url.includes('/python/');
    const isLearning = url.includes('/learning/dsa/');
    return {
      url,
      slug: seg.toLowerCase(),
      tokens: tokenize(seg),
      isPractice,
      isBlog,
      isLearning,
    };
  });

  return { exactSet, entries: categorized };
}

function findBestTufMatch(item, badUrl, sitemapEntries, kindPreference) {
  const urlSeg = badUrl
    ? (badUrl.replace(/\/$/, '').split('/').pop() || '').toLowerCase()
    : '';
  const norm = normalizeTitle(item.title);
  const itemTokens = tokenize(item.title);
  const segTokens = tokenize(urlSeg);
  const combinedTokens = [...new Set([...itemTokens, ...segTokens])];

  // Hand-verified topic mappings for Striver Classic intro / theory & legacy slugs
  if (/data types|what are arrays|functions/i.test(norm)) {
    return 'https://takeuforward.org/learning/dsa/learn-cpp';
  }
  if (/factorial of n numbers/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'factorial-of-a-number-using-recursion');
    if (m) return m.url;
  }
  if (/longest subarray with sum k/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'longest-subarray-with-sum-k' && e.isPractice);
    if (m) return m.url;
  }
  if (/print subarray with maximum subarray sum|kadanes/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'kadanes-algorithm');
    if (m) return m.url;
  }
  if (/replace.*corresponding rank|replace elements by.*rank/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'replace-elements-by-their-rank' && e.isPractice);
    if (m) return m.url;
  }
  if (/cycle detection in.*graph.*bfs/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'detect-a-cycle-in-an-undirected-graph' && e.isPractice);
    if (m) return m.url;
  }
  if (/ninja and his friends/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'ninja-and-his-friends');
    if (m) return m.url;
  }
  if (/print longest common subsequence/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'longest-common-subsequence' && e.isPractice);
    if (m) return m.url;
  }
  if (/longest increasing subsequence/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'longest-increasing-subsequence' && e.isPractice);
    if (m) return m.url;
  }
  if (/for loops|while loops|if else|switch statement|user input/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'learn-cpp' || e.url.includes('c-plus-plus') || e.url.includes('java-basics'));
    if (m) return m.url;
  }
  if (/java collections/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug === 'java-basics' || e.slug === 'learn-java');
    if (m) return m.url;
  }
  if (/c\+\+ stl/i.test(item.title.toLowerCase())) {
    const m = sitemapEntries.find((e) => e.slug.includes('c-stl') || e.slug.includes('stl') || e.slug === 'learn-cpp');
    if (m) return m.url;
  }
  if (/time complexity/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug.includes('time-complexity') || e.slug.includes('complexity'));
    if (m) return m.url;
  }
  if (/patterns?$/i.test(norm) && kindPreference === 'practice') {
    const m = sitemapEntries.find((e) => e.slug === 'pattern-1');
    if (m) return m.url;
  }
  if (/understand recursion by print/i.test(norm)) {
    const m = sitemapEntries.find((e) => e.slug.includes('print-something-n-times') || e.slug.includes('print-1-to-n'));
    if (m) return m.url;
  }

  let pool = sitemapEntries;
  if (kindPreference === 'editorial') {
    pool = sitemapEntries.filter((e) => e.isBlog || e.isLearning);
  } else if (kindPreference === 'practice') {
    pool = sitemapEntries.filter((e) => e.isPractice || e.isLearning || e.isBlog);
  }

  let best = null;
  let bestScore = 0;

  for (const entry of pool) {
    if (urlSeg && entry.slug === urlSeg) return entry.url;
    const score = Math.max(
      tokenOverlapScore(itemTokens, entry.tokens),
      tokenOverlapScore(combinedTokens, entry.tokens)
    );
    const prefBonus =
      kindPreference === 'practice' && entry.isPractice
        ? 0.08
        : kindPreference === 'editorial' && entry.isBlog
          ? 0.08
          : 0;
    const total = score + prefBonus;
    if (total > bestScore) {
      bestScore = total;
      best = entry;
    }
  }

  const minThresh = itemTokens.length <= 2 ? 0.8 : 0.7;
  return best && bestScore >= minThresh ? best.url : null;
}

async function main() {
  const manifestPath = path.join(SHEETS_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  console.log('Fetching live takeuforward.org/sitemap.xml...');
  const { exactSet: sitemapSet, entries: sitemapEntries } = await fetchTufSitemap();
  console.log(`Loaded ${sitemapSet.size} live TUF sitemap URLs.`);

  const sheetDataList = manifest.sheets.map((entry) => {
    const p = path.join(SHEETS_DIR, `${entry.slug}.json`);
    return { entry, path: p, data: JSON.parse(fs.readFileSync(p, 'utf8')) };
  });

  // Step 1: Collect all unique non-LeetCode/non-NeetCode/non-YouTube URLs not in TUF sitemap
  const candidateUrls = new Set();
  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          for (const k of ['practiceUrl', 'tufUrl', 'editorialUrl']) {
            const u = it.links[k];
            if (!u) continue;
            if (u.includes('leetcode.com') || u.includes('neetcode.io') || u.includes('youtube.com')) continue;
            if (u.includes('takeuforward.org') && sitemapSet.has(u.replace(/\/$/, ''))) continue;
            candidateUrls.add(u);
          }
        }
      }
    }
  }

  console.log(`Checking HTTP status of ${candidateUrls.size} URLs...`);
  const urlList = [...candidateUrls];
  const statuses = await mapLimit(urlList, 25, async (u) => ({
    url: u,
    status: await fetchUrlStatus(u),
  }));

  const deadSet = new Set();
  const liveCache = new Map();
  for (const u of sitemapSet) liveCache.set(u, true);

  for (const r of statuses) {
    if (r.status === 404 || r.status === 410 || r.status === 0) {
      deadSet.add(r.url);
    } else if (r.status >= 200 && r.status < 400) {
      liveCache.set(r.url, true);
    }
  }
  console.log(`Detected ${deadSet.size} dead (404/410/unreachable) URLs.`);

  // Also test guessed /blogs/data-structure-and-algorithm/<slug> for every dead TUF URL
  const directRemap = new Map();
  const deadTuf = [...deadSet].filter((u) => u.includes('takeuforward.org'));
  const blogCandidates = deadTuf.map((u) => {
    const seg = u.replace(/\/$/, '').split('/').pop() || '';
    return {
      oldUrl: u,
      blogUrl: `https://takeuforward.org/blogs/data-structure-and-algorithm/${seg}`,
      practiceUrl: `https://takeuforward.org/practice/dsa/${seg}`,
      learningUrl: `https://takeuforward.org/learning/dsa/${seg}`,
    };
  });

  await mapLimit(blogCandidates, 20, async (c) => {
    if (sitemapSet.has(c.blogUrl)) {
      directRemap.set(c.oldUrl, c.blogUrl);
      return;
    }
    const s1 = await fetchUrlStatus(c.blogUrl);
    if (s1 === 200) {
      liveCache.set(c.blogUrl, true);
      directRemap.set(c.oldUrl, c.blogUrl);
      return;
    }
    if (sitemapSet.has(c.practiceUrl)) {
      directRemap.set(c.oldUrl, c.practiceUrl);
      return;
    }
    if (sitemapSet.has(c.learningUrl)) {
      directRemap.set(c.oldUrl, c.learningUrl);
    }
  });
  console.log(`Direct slug remaps found: ${directRemap.size}`);

  // Build live cross-sheet indexes (ONLY verified non-dead URLs!)
  const livePracticeByKey = new Map();
  const liveTufByKey = new Map();
  const liveEdByKey = new Map();
  const liveEdByTitle = new Map();

  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          const nt = normalizeTitle(it.title);
          if (it.links.practiceUrl && !deadSet.has(it.links.practiceUrl)) {
            if (!livePracticeByKey.has(it.canonicalKey)) {
              livePracticeByKey.set(it.canonicalKey, it.links.practiceUrl);
            }
          }
          if (it.links.tufUrl && !deadSet.has(it.links.tufUrl)) {
            if (!liveTufByKey.has(it.canonicalKey)) {
              liveTufByKey.set(it.canonicalKey, it.links.tufUrl);
            }
          }
          if (it.links.editorialUrl && !deadSet.has(it.links.editorialUrl)) {
            if (!liveEdByKey.has(it.canonicalKey)) {
              liveEdByKey.set(it.canonicalKey, it.links.editorialUrl);
            }
            if (nt.length >= 6 && !liveEdByTitle.has(nt)) {
              liveEdByTitle.set(nt, it.links.editorialUrl);
            }
          }
        }
      }
    }
  }

  // Fix 404s across all items
  const walkcccChecks = [];
  let fixedCount = 0;
  let clearedDeadEd = 0;
  let clearedDeadTuf = 0;

  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          const nt = normalizeTitle(it.title);

          // 1. Fix dead tufUrl
          if (it.links.tufUrl && deadSet.has(it.links.tufUrl)) {
            const replacement =
              liveTufByKey.get(it.canonicalKey) ||
              directRemap.get(it.links.tufUrl) ||
              findBestTufMatch(it, it.links.tufUrl, sitemapEntries, 'practice');
            if (replacement && !deadSet.has(replacement)) {
              it.links.tufUrl = replacement;
              fixedCount++;
            } else {
              it.links.tufUrl = null;
              clearedDeadTuf++;
            }
          }

          // 2. Fix dead editorialUrl
          if (it.links.editorialUrl && deadSet.has(it.links.editorialUrl)) {
            let replacement =
              liveEdByKey.get(it.canonicalKey) ||
              (nt.length >= 6 ? liveEdByTitle.get(nt) : null) ||
              directRemap.get(it.links.editorialUrl) ||
              findBestTufMatch(it, it.links.editorialUrl, sitemapEntries, 'editorial');

            if (replacement && !deadSet.has(replacement)) {
              it.links.editorialUrl = replacement;
              fixedCount++;
            } else if (it.platform === 'LEETCODE' && it.problemNumber > 0 && it.problemNumber < 100000) {
              walkcccChecks.push({ item: it, slug: extractLeetCodeSlug(it.links.practiceUrl || '') });
              it.links.editorialUrl = null;
            } else if (it.links.tufUrl && !deadSet.has(it.links.tufUrl) && it.links.tufUrl.includes('/learning/')) {
              it.links.editorialUrl = it.links.tufUrl;
              fixedCount++;
            } else {
              it.links.editorialUrl = null;
              clearedDeadEd++;
            }
          }

          // 3. Fix dead practiceUrl
          if (it.links.practiceUrl && deadSet.has(it.links.practiceUrl)) {
            let replacement =
              livePracticeByKey.get(it.canonicalKey) ||
              (it.links.tufUrl && !deadSet.has(it.links.tufUrl) ? it.links.tufUrl : null) ||
              directRemap.get(it.links.practiceUrl) ||
              findBestTufMatch(it, it.links.practiceUrl, sitemapEntries, 'practice') ||
              (it.links.editorialUrl && !deadSet.has(it.links.editorialUrl) ? it.links.editorialUrl : null);

            if (!replacement && it.canonicalKey.startsWith('leetcode:')) {
              replacement = `https://leetcode.com/problems/${it.canonicalKey.slice(9)}/`;
            }

            if (replacement && !deadSet.has(replacement)) {
              it.links.practiceUrl = replacement;
              fixedCount++;
            } else {
              console.warn('UNRESOLVED dead practiceUrl:', s.entry.slug, it.title, it.links.practiceUrl);
            }
          }
        }
      }
    }
  }

  // Check walkccc for LeetCode items whose old editorialUrl 404'd
  await mapLimit(walkcccChecks, 10, async ({ item, slug }) => {
    const wc = `https://walkccc.me/LeetCode/problems/${item.problemNumber}/`;
    const st = await fetchUrlStatus(wc);
    if (st === 200) {
      item.links.editorialUrl = wc;
      fixedCount++;
    } else if (slug) {
      item.links.editorialUrl = `https://leetcode.com/problems/${slug}/solutions/`;
      fixedCount++;
    }
  });

  // Save updated sheets + manifest
  for (const s of sheetDataList) {
    s.data.stats = computeSheetStats(s.data.sections);
    s.entry.stats = s.data.stats;
    fs.writeFileSync(s.path, JSON.stringify(s.data, null, 2) + '\n');
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  // Final verification scan: verify ZERO dead URLs remain anywhere!
  const remainingUrls = new Set();
  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          for (const k of ['practiceUrl', 'tufUrl', 'editorialUrl']) {
            const u = it.links[k];
            if (!u) continue;
            if (u.includes('leetcode.com') || u.includes('neetcode.io') || u.includes('youtube.com')) continue;
            if (sitemapSet.has(u.replace(/\/$/, ''))) continue;
            if (liveCache.get(u)) continue;
            remainingUrls.add(u);
          }
        }
      }
    }
  }

  let final404Count = 0;
  if (remainingUrls.size > 0) {
    const recheck = await mapLimit([...remainingUrls], 20, async (u) => ({
      url: u,
      status: await fetchUrlStatus(u),
    }));
    const stillBad = recheck.filter((r) => r.status === 404 || r.status === 410);
    final404Count = stillBad.length;
    if (stillBad.length) {
      console.log('Remaining 404s:', stillBad);
    }
  }

  console.log(`\nFixed/remapped links: ${fixedCount} | Cleared unrecoverable 404 tufUrl: ${clearedDeadTuf} | Cleared unrecoverable 404 editorialUrl: ${clearedDeadEd}`);
  console.log(`Final 404 links remaining across all 11 sheets: ${final404Count}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
