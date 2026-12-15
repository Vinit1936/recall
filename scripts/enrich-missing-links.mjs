#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  computeSheetStats,
  extractBalancedJsonObject,
  extractLeetCodeSlug,
  normalizeYouTubeUrl,
} from '../src/lib/sheets/parser.mjs';

const SHEETS_DIR = path.resolve(process.cwd(), 'src/data/sheets');
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'in', 'of', 'to', 'for', 'and', 'or', 'on', 'with', 'using', 'from',
  'by', 'is', 'are', 'given', 'find', 'check', 'print', 'write', 'program', 'implement',
  'algorithm', 'problem', 'problems', 'question', 'method', 'without', 'all', 'which',
  'consists', 'only', 'into', 'two', 'one', 'part', 'i', 'ii', 'iii', 'iv', 'dsa', 'sheet',
  'imp', 'spoj', 'very',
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

async function fetchTufSitemapArticles() {
  const res = await fetch('https://takeuforward.org/sitemap.xml', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`TUF sitemap failed: ${res.status}`);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const articles = locs
    .filter((u) =>
      /takeuforward\.org\/(blogs|data-structure|strivers-a2z|c-plus-plus|java|python|arrays|strings|dynamic-programming|graph|tree|recursion|sorting|searching|linked-list|stack|queue|heap|trie|greedy|bit-manipulation|maths|sliding-window)\//i.test(
        u
      )
    )
    .filter((u) => !u.endsWith('/strivers-a2z-dsa-course-sheet-2'));

  return articles.map((url) => {
    const seg = url.replace(/\/$/, '').split('/').pop() || '';
    return {
      url,
      slug: seg.toLowerCase(),
      tokens: tokenize(seg),
    };
  });
}

function matchTufArticle(item, tufArticles) {
  const norm = normalizeTitle(item.title);
  if (/heapify|build heap|implement (min|minimum|max|maximum) heap|min.*max.*heap|check if an array represents a minimum heap/i.test(norm)) {
    const introHeap = tufArticles.find((a) => a.slug === 'introduction-to-heap');
    if (introHeap) return introHeap.url;
  }
  if (/allocate minimum number of pages/i.test(norm)) {
    const bookAlloc = tufArticles.find((a) => a.slug === 'book-allocation-problem');
    if (bookAlloc) return bookAlloc.url;
  }
  if (/check if a number is prime/i.test(norm)) {
    const prime = tufArticles.find((a) => a.slug === 'check-whether-a-number-is-prime');
    if (prime) return prime.url;
  }
  if (/remove outermost parenthesis/i.test(norm) || /remove outermost parentheses/i.test(norm)) {
    const paren = tufArticles.find((a) => a.slug === 'remove-outermost-parentheses');
    if (paren) return paren.url;
  }
  if (/doubly linked list/i.test(norm)) {
    const dll = tufArticles.find((a) => a.slug === 'doubly-linked-list');
    if (dll) return dll.url;
  }
  if (/(traversal|deletion|insertion|delete the element).*linked list/i.test(norm)) {
    const sll = tufArticles.find((a) => a.slug === 'singly-linked-list');
    if (sll) return sll.url;
  }
  if (/(i th bit|rightmost unset bit|swap two numbers|bit prerequisites)/i.test(norm)) {
    const bits = tufArticles.find((a) => a.slug === 'bit-basics-and-operators');
    if (bits) return bits.url;
  }

  const itemTokens = tokenize(item.title);
  if (itemTokens.length === 0) return null;

  let best = null;
  let bestScore = 0;

  for (const art of tufArticles) {
    const slugCompact = art.slug.replace(/[^a-z0-9]/g, '');
    const titleCompact = item.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (slugCompact === titleCompact && titleCompact.length >= 4) {
      return art.url;
    }

    const score = tokenOverlapScore(itemTokens, art.tokens);
    if (score > bestScore) {
      bestScore = score;
      best = art;
    }
  }

  const minThreshold = itemTokens.length === 1 ? 0.85 : 0.68;
  return best && bestScore >= minThreshold ? best.url : null;
}

async function fetchGfgArticle(practiceUrl) {
  if (!practiceUrl || !practiceUrl.includes('geeksforgeeks.org')) return null;
  if (!practiceUrl.includes('/problems/')) {
    return practiceUrl;
  }
  const match = practiceUrl.match(/\/problems\/([^/?#]+)/);
  if (!match) return null;
  const slug = match[1];
  try {
    const res = await fetch(`https://practiceapi.geeksforgeeks.org/api/vr/problems/${slug}/`, {
      headers: { 'User-Agent': UA },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const list = json?.results?.article_list;
    if (Array.isArray(list) && list.length > 0 && typeof list[0] === 'string' && list[0].startsWith('http')) {
      return list[0];
    }
  } catch {
    return null;
  }
  return null;
}

async function checkWalkccc(problemNumber) {
  if (!problemNumber || problemNumber <= 0 || problemNumber >= 100000) return null;
  const url = `https://walkccc.me/LeetCode/problems/${problemNumber}/`;
  try {
    const res = await fetch(url, { method: 'HEAD', headers: { 'User-Agent': UA } });
    return res.ok ? url : null;
  } catch {
    return null;
  }
}

const TRUSTED_CHANNELS = [
  'take u forward',
  'striver',
  'neetcode',
  'neetcodeio',
  'codehelp',
  'love babbar',
  'aditya verma',
  'apna college',
  'pepcoding',
  'abdul bari',
  'jenny',
  'geeksforgeeks',
  'coding ninjas',
  'fraz',
  'kevin naughton',
  'nick white',
  'tech dose',
  'codestorywithmik',
  'shradha khapra',
  'kunal kushwaha',
  'anuj bhaiya',
  'college wallah',
  'codebeyond',
  'prince',
];

function collectVideoRenderers(node, out, seen) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const el of node) collectVideoRenderers(el, out, seen);
    return;
  }

  const v = node.videoRenderer;
  if (v && typeof v.videoId === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(v.videoId)) {
    if (!seen.has(v.videoId)) {
      const title = (v.title?.runs || []).map((r) => r.text).join('') || v.title?.simpleText || '';
      const channel =
        (v.ownerText?.runs || []).map((r) => r.text).join('') ||
        (v.longBylineText?.runs || []).map((r) => r.text).join('') ||
        '';
      const lengthText = v.lengthText?.simpleText || '';
      if (title && !/#shorts/i.test(title)) {
        const parts = lengthText.split(':').map((n) => Number(n));
        const tooShort = parts.length === 2 && parts[0] === 0 && parts[1] < 40;
        if (!tooShort) {
          seen.add(v.videoId);
          out.push({ videoId: v.videoId, title, channel, lengthText });
        }
      }
    }
  }

  for (const val of Object.values(node)) {
    if (val && typeof val === 'object') collectVideoRenderers(val, out, seen);
  }
}

function extractYouTubeCandidates(html) {
  let data = null;
  const scriptMatch = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (scriptMatch) {
    try {
      data = JSON.parse(scriptMatch[1]);
    } catch {
      data = null;
    }
  }
  if (!data) {
    data = extractBalancedJsonObject(html, 'var ytInitialData = {');
  }
  if (!data) return [];
  const out = [];
  collectVideoRenderers(data, out, new Set());
  return out;
}

function shortCleanTitle(title) {
  const cleaned = String(title || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/["'“”‘’:!?.,-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ');
  return words.length > 8 ? words.slice(0, 8).join(' ') : cleaned;
}

async function searchYouTubeQuery(query, item, strict = true) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const candidates = extractYouTubeCandidates(html);
    if (candidates.length === 0) return null;

    const itemTokens = tokenize(item.title);
    const topicTokens = tokenize(item.topic || '');
    const isPattern = /^pattern\s*\d+$/i.test(item.title.trim());

    let best = null;
    let bestScore = -1;

    for (let i = 0; i < Math.min(10, candidates.length); i++) {
      const c = candidates[i];
      const vTokens = tokenize(c.title);
      const overlap = isPattern
        ? c.title.toLowerCase().includes('pattern')
          ? 0.85
          : 0.2
        : tokenOverlapScore(itemTokens, vTokens);
      const topicBonus = tokenOverlapScore(topicTokens, vTokens) * 0.12;
      const chLower = c.channel.toLowerCase();
      const trustedBonus = TRUSTED_CHANNELS.some((ch) => chLower.includes(ch)) ? 0.25 : 0;
      const rankBonus = (10 - i) * 0.01;
      const score = overlap + topicBonus + trustedBonus + rankBonus;

      if (strict && overlap < 0.15 && trustedBonus === 0) continue;

      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }

    if (!best && candidates[0]) {
      best = candidates[0];
    }

    return best ? normalizeYouTubeUrl(`https://www.youtube.com/watch?v=${best.videoId}`) : null;
  } catch {
    return null;
  }
}

async function searchYouTubeForItem(item, sheetSlug) {
  const base = shortCleanTitle(item.title);
  if (/^pattern\s*\d+$/i.test(base)) {
    return (
      (await searchYouTubeQuery(`${base} Striver takeUforward`, item, false)) ||
      (await searchYouTubeQuery('Must do Pattern Problems Striver', item, false))
    );
  }

  let primaryQuery = `${base} DSA explanation`;
  if (sheetSlug.startsWith('striver-') || item.platform === 'TUF') {
    primaryQuery = `${base} Striver takeUforward`;
  } else if (sheetSlug === 'love-babbar-450') {
    primaryQuery = `${base} Love Babbar OR GeeksforGeeks OR Striver`;
  } else if (item.platform === 'LEETCODE') {
    primaryQuery = `${base} LeetCode NeetCode OR Striver`;
  }

  return (
    (await searchYouTubeQuery(primaryQuery, item, true)) ||
    (await searchYouTubeQuery(`${base} coding interview`, item, false)) ||
    (await searchYouTubeQuery(base, item, false))
  );
}

function isDirectArticleUrl(url) {
  if (!url) return false;
  if (url.includes('baeldung.com/')) return true;
  if (url.includes('geeksforgeeks.org/') && !url.includes('/problems/')) return true;
  if (url.includes('takeuforward.org/blogs/')) return true;
  if (url.includes('takeuforward.org/data-structure/')) return true;
  return false;
}

async function main() {
  const manifestPath = path.join(SHEETS_DIR, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  console.log('Fetching TUF sitemap articles...');
  const tufArticles = await fetchTufSitemapArticles();
  console.log(`Loaded ${tufArticles.length} TUF articles.`);

  const sheetDataList = manifest.sheets.map((entry) => {
    const p = path.join(SHEETS_DIR, `${entry.slug}.json`);
    return { entry, path: p, data: JSON.parse(fs.readFileSync(p, 'utf8')) };
  });

  // Clean stray trailing backslashes & legacy youtube links accidentally stored as practiceUrl
  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          for (const k of ['practiceUrl', 'tufUrl', 'editorialUrl', 'youtubeUrl']) {
            if (typeof it.links[k] === 'string' && it.links[k].endsWith('\\')) {
              it.links[k] = it.links[k].replace(/\\+$/, '');
            }
          }
          if (it.links.practiceUrl?.includes('youtube.com/watch?v=nttpF8kwgd4')) {
            it.links.practiceUrl = 'https://takeuforward.org/practice/dsa/set-the-rightmost-unset-bit';
          } else if (it.links.practiceUrl?.includes('youtube.com/watch?v=4pIc9UBHJtk')) {
            it.links.practiceUrl = 'https://takeuforward.org/practice/dsa/postfix-to-infix-conversion';
          }
        }
      }
    }
  }

  const ytByKey = new Map();
  const edByKey = new Map();
  const ytByTitle = new Map();
  const edByTitle = new Map();

  const indexItem = (it) => {
    const nt = normalizeTitle(it.title);
    if (it.links.youtubeUrl) {
      if (!ytByKey.has(it.canonicalKey)) ytByKey.set(it.canonicalKey, it.links.youtubeUrl);
      if (nt.length >= 6 && !ytByTitle.has(nt)) ytByTitle.set(nt, it.links.youtubeUrl);
    }
    if (it.links.editorialUrl) {
      if (!edByKey.has(it.canonicalKey)) edByKey.set(it.canonicalKey, it.links.editorialUrl);
      if (nt.length >= 6 && !edByTitle.has(nt)) edByTitle.set(nt, it.links.editorialUrl);
    }
  };

  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) indexItem(it);
      }
    }
  }

  const gfgQueue = [];
  const walkcccQueue = [];
  const ytQueue = [];
  const seenGfgKeys = new Set();
  const seenWalkcccKeys = new Set();
  const seenYtKeys = new Set();

  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          const nt = normalizeTitle(it.title);

          if (!it.links.editorialUrl) {
            let ed =
              edByKey.get(it.canonicalKey) ||
              (nt.length >= 6 ? edByTitle.get(nt) : null) ||
              (isDirectArticleUrl(it.links.practiceUrl) ? it.links.practiceUrl : null) ||
              matchTufArticle(it, tufArticles);

            if (ed) {
              it.links.editorialUrl = ed;
              indexItem(it);
            } else if (it.links.practiceUrl?.includes('geeksforgeeks.org/problems/')) {
              if (!seenGfgKeys.has(it.canonicalKey)) {
                seenGfgKeys.add(it.canonicalKey);
                gfgQueue.push(it);
              }
            } else if (it.platform === 'LEETCODE' && it.problemNumber > 0 && it.problemNumber < 100000) {
              if (!seenWalkcccKeys.has(it.canonicalKey)) {
                seenWalkcccKeys.add(it.canonicalKey);
                walkcccQueue.push(it);
              }
            }
          }

          if (!it.links.youtubeUrl) {
            const yt =
              ytByKey.get(it.canonicalKey) ||
              (nt.length >= 6 ? ytByTitle.get(nt) : null);

            if (yt) {
              it.links.youtubeUrl = yt;
              indexItem(it);
            } else if (!seenYtKeys.has(it.canonicalKey)) {
              seenYtKeys.add(it.canonicalKey);
              ytQueue.push({ item: it, sheetSlug: s.entry.slug });
            }
          }
        }
      }
    }
  }

  console.log(
    `Async queues -> GFG articles: ${gfgQueue.length}, Walkccc LC editorials: ${walkcccQueue.length}, YouTube searches: ${ytQueue.length}`
  );

  const gfgResults = await mapLimit(gfgQueue, 8, async (it) => ({
    key: it.canonicalKey,
    title: normalizeTitle(it.title),
    url: await fetchGfgArticle(it.links.practiceUrl),
  }));
  for (const r of gfgResults) {
    if (r.url) {
      edByKey.set(r.key, r.url);
      if (r.title.length >= 6) edByTitle.set(r.title, r.url);
    }
  }

  const walkcccResults = await mapLimit(walkcccQueue, 8, async (it) => ({
    key: it.canonicalKey,
    title: normalizeTitle(it.title),
    url: await checkWalkccc(it.problemNumber),
  }));
  for (const r of walkcccResults) {
    if (r.url) {
      edByKey.set(r.key, r.url);
      if (r.title.length >= 6) edByTitle.set(r.title, r.url);
    }
  }

  let ytDone = 0;
  const ytResults = await mapLimit(ytQueue, 10, async ({ item, sheetSlug }) => {
    const url = await searchYouTubeForItem(item, sheetSlug);
    ytDone++;
    if (ytDone % 30 === 0 || ytDone === ytQueue.length) {
      console.log(`YouTube resolved ${ytDone}/${ytQueue.length}...`);
    }
    return { key: item.canonicalKey, title: normalizeTitle(item.title), url };
  });
  for (const r of ytResults) {
    if (r.url) {
      ytByKey.set(r.key, r.url);
      if (r.title.length >= 6) ytByTitle.set(r.title, r.url);
    }
  }

  for (const s of sheetDataList) {
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          const nt = normalizeTitle(it.title);

          if (!it.links.editorialUrl) {
            const ed =
              edByKey.get(it.canonicalKey) ||
              (nt.length >= 6 ? edByTitle.get(nt) : null) ||
              (it.kind === 'learning' && it.links.tufUrl ? it.links.tufUrl : null);

            if (ed) {
              it.links.editorialUrl = ed;
            } else if (it.platform === 'LEETCODE') {
              const slug =
                extractLeetCodeSlug(it.links.practiceUrl || '') ||
                (it.canonicalKey.startsWith('leetcode:') ? it.canonicalKey.slice(9) : null);
              if (slug) {
                it.links.editorialUrl = `https://leetcode.com/problems/${slug}/solutions/`;
              }
            } else if (it.links.tufUrl && it.links.tufUrl !== it.links.practiceUrl) {
              it.links.editorialUrl = it.links.tufUrl;
            }
          }

          if (!it.links.youtubeUrl) {
            const yt =
              ytByKey.get(it.canonicalKey) ||
              (nt.length >= 6 ? ytByTitle.get(nt) : null);
            if (yt) it.links.youtubeUrl = yt;
          }
        }
      }
    }

    s.data.stats = computeSheetStats(s.data.sections);
    s.entry.stats = s.data.stats;
    fs.writeFileSync(s.path, JSON.stringify(s.data, null, 2) + '\n');
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

  console.log('\n=== Final Coverage Report ===');
  for (const s of sheetDataList) {
    let missYt = 0;
    let missEd = 0;
    for (const sec of s.data.sections) {
      for (const sub of sec.subSections) {
        for (const it of sub.items) {
          if (!it.links.youtubeUrl) missYt++;
          if (!it.links.editorialUrl) missEd++;
        }
      }
    }
    console.log(
      `${s.entry.slug.padEnd(22)} total=${String(s.data.stats.totalItems).padStart(3)} YT=${String(s.data.stats.youtubeCount).padStart(3)} (miss=${missYt}) | ED=${String(s.data.stats.editorialCount).padStart(3)} (miss=${missEd})`
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
