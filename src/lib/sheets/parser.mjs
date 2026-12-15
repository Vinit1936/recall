// Shared pure parsing, RSC resolution, URL normalization, and canonical key helpers
// for DSA sheets. Imported by both offline CLI (`scripts/sync-sheets.mjs`) and
// runtime TypeScript/Vitest modules.

/**
 * Decode all Next.js App Router `self.__next_f.push([n, "..."])` chunks from SSR HTML.
 */
export function extractRscPayloads(html) {
  if (!html || typeof html !== 'string') return '';
  const regex = /self\.__next_f\.push\(\[\d+,"((?:\\.|[^"\\])*)"\]\)/g;
  let full = '';
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      full += JSON.parse(`"${match[1]}"`);
    } catch {
      // Skip malformed chunk rather than aborting entire page decode
    }
  }
  return full;
}

/**
 * Locate `"${anchorKey}":{` inside decoded RSC text and extract the balanced JSON object.
 */
export function extractBalancedJsonObject(text, anchorKey = '"sheet_syllabus":{') {
  if (!text || typeof text !== 'string') return null;
  const idx = text.indexOf(anchorKey);
  if (idx === -1) return null;

  const start = text.indexOf('{', idx);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

/**
 * Resolve Next.js RSC `$ref` back-reference strings such as:
 *   "$33:props:data:sheet:sheet_syllabus:rows:52:18"
 *   "$33:props:data:sheet:sheet_syllabus:rows:52:18:0"
 */
export function resolveRscPointer(value, rows, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return value;

  if (typeof value === 'string' && value.startsWith('$')) {
    const rowsMarker = ':rows:';
    const markerIdx = value.indexOf(rowsMarker);
    if (markerIdx === -1) return value;

    const pathParts = value
      .slice(markerIdx + rowsMarker.length)
      .split(':')
      .map((part) => (/^\d+$/.test(part) ? Number(part) : part));

    let current = rows;
    for (const part of pathParts) {
      if (current === null || current === undefined) return undefined;
      current = current[part];
    }
    return resolveRscPointer(current, rows, depth + 1);
  }

  if (Array.isArray(value)) {
    return value.map((item) => resolveRscPointer(item, rows, depth + 1));
  }

  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = resolveRscPointer(v, rows, depth + 1);
    }
    return out;
  }

  return value;
}

/**
 * Decode a single compressed row from TUF's `sheet_syllabus.rows` using `fields`.
 */
export function decodeTufRow(row, fields, rows) {
  if (!Array.isArray(row) || !Array.isArray(fields)) return null;
  const schemaIndex = row[0];
  const schema = fields[schemaIndex];
  if (!Array.isArray(schema)) return null;

  const obj = {};
  for (let i = 0; i < schema.length; i++) {
    obj[schema[i]] = resolveRscPointer(row[i + 1], rows);
  }
  return obj;
}

/**
 * Deterministic positive integer (100_000..999_999) matching Recall's existing DJB2 slug hash.
 */
export function deterministicProblemNumber(seed) {
  const input = String(seed || 'unknown').toLowerCase().trim();
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) + input.charCodeAt(i);
    hash |= 0;
  }
  return 100000 + (Math.abs(hash) % 899999);
}

/**
 * Lowercase alphanumeric slugify for IDs and fallback title matching.
 */
export function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normalized title key for cross-sheet title fallback matching.
 */
export function normalizeTitleKey(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Extract canonical LeetCode problem slug from a URL or bare slug.
 */
export function extractLeetCodeSlug(urlOrSlug) {
  if (!urlOrSlug || typeof urlOrSlug !== 'string') return null;
  const trimmed = urlOrSlug.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/leetcode\.com\/problems\/([^/?#]+)/i);
  if (match && match[1]) {
    return match[1].toLowerCase().replace(/\/+$/, '');
  }

  // Handle bare slug if no protocol/domain
  if (!trimmed.includes('/') && !trimmed.includes('.')) {
    return trimmed.toLowerCase();
  }
  return null;
}

/**
 * Extract GFG problem slug from a URL.
 */
export function extractGfgSlug(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/geeksforgeeks\.org\/(?:problems|dsa)\/([^/?#]+)/i);
  if (match && match[1]) {
    return match[1].toLowerCase().replace(/\/+$/, '');
  }
  const fallback = url.match(/geeksforgeeks\.org\/([^/?#]+)\/?$/i);
  if (fallback && fallback[1]) {
    return fallback[1].toLowerCase();
  }
  return null;
}

/**
 * Detect Recall Platform enum value from an external problem URL.
 */
export function detectPlatformFromUrl(url) {
  if (!url || typeof url !== 'string') return 'OTHER';
  const lower = url.toLowerCase();
  if (lower.includes('leetcode.com')) return 'LEETCODE';
  if (lower.includes('geeksforgeeks.org')) return 'GFG';
  if (lower.includes('codeforces.com')) return 'CODEFORCES';
  if (lower.includes('hackerrank.com')) return 'HACKERRANK';
  if (lower.includes('codechef.com')) return 'CODECHEF';
  if (lower.includes('takeuforward.org')) return 'TUF';
  if (lower.includes('codingninjas.com') || lower.includes('naukri.com/code360')) return 'CODINGNINJAS';
  return 'OTHER';
}

/**
 * Build deterministic cross-sheet `canonicalKey`.
 * LeetCode slug always takes top precedence so problems match across all 11 sheets.
 */
export function buildCanonicalKey({ platform, slug, title, leetcodeUrl, practiceUrl }) {
  const lcSlug = extractLeetCodeSlug(leetcodeUrl) || extractLeetCodeSlug(practiceUrl);
  if (lcSlug) return `leetcode:${lcSlug}`;

  const effectivePlatform = (platform || detectPlatformFromUrl(practiceUrl)).toLowerCase();
  const cleanSlug = slug ? slugify(slug) : '';
  if (effectivePlatform === 'gfg') {
    const gfgSlug = extractGfgSlug(practiceUrl) || cleanSlug;
    if (gfgSlug) return `gfg:${gfgSlug}`;
  }
  if (cleanSlug) return `${effectivePlatform}:${cleanSlug}`;

  return `${effectivePlatform}:${slugify(title) || 'item'}`;
}

/**
 * Parse a YouTube URL or video ID into `{ videoId, startSeconds }`.
 */
export function parseYouTubeInfo(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Bare 11-char video ID (NeetCode dataset format)
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return { videoId: trimmed, startSeconds: 0 };
  }

  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = null;

    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || null;
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || null;
      }
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return null;
    }

    const tParam = parsed.searchParams.get('t') || parsed.searchParams.get('start') || '';
    const startSeconds = parseYouTubeTimestamp(tParam);
    return { videoId, startSeconds };
  } catch {
    return null;
  }
}

export function parseYouTubeTimestamp(raw) {
  if (!raw) return 0;
  const str = String(raw).trim().toLowerCase();
  if (/^\d+s?$/.test(str)) {
    return parseInt(str, 10) || 0;
  }
  let total = 0;
  const h = str.match(/(\d+)h/);
  const m = str.match(/(\d+)m/);
  const s = str.match(/(\d+)s/);
  if (h) total += Number(h[1]) * 3600;
  if (m) total += Number(m[1]) * 60;
  if (s) total += Number(s[1]);
  return total;
}

/**
 * Normalize a YouTube URL or bare ID into a clean canonical watch URL.
 */
export function normalizeYouTubeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const info = parseYouTubeInfo(trimmed);
  if (info) {
    const base = `https://www.youtube.com/watch?v=${info.videoId}`;
    return info.startSeconds > 0 ? `${base}&t=${info.startSeconds}s` : base;
  }

  // Fallback for playlist-only URLs if any
  if (trimmed.includes('youtube.com/playlist')) {
    return trimmed;
  }
  return null;
}

/**
 * Convert any YouTube watch/short URL into a privacy-enhanced embed URL respecting `?t=` timestamps.
 */
export function toYouTubeEmbedUrl(rawUrl) {
  const info = parseYouTubeInfo(rawUrl);
  if (!info) return null;
  const params = new URLSearchParams({ rel: '0', autoplay: '1' });
  if (info.startSeconds > 0) {
    params.set('start', String(info.startSeconds));
  }
  return `https://www.youtube-nocookie.com/embed/${info.videoId}?${params.toString()}`;
}

/**
 * Normalize TUF difficulty tokens (`basic` / `core` / `pro` or `easy` / `medium` / `hard`).
 */
export function normalizeDifficulty(raw, fallback = 'MEDIUM') {
  if (raw === 0 || raw === '0') return 'EASY';
  if (raw === 1 || raw === '1') return 'MEDIUM';
  if (raw === 2 || raw === '2') return 'HARD';
  const str = String(raw || '').trim().toLowerCase();
  if (str === 'easy' || str === 'basic' || str === 'school') return 'EASY';
  if (str === 'medium' || str === 'core') return 'MEDIUM';
  if (str === 'hard' || str === 'pro') return 'HARD';
  return fallback;
}

/**
 * Build direct takeUforward URL from TUF `redirectTo` and `slug`.
 */
export function buildTufDirectUrl(obj) {
  if (!obj) return null;
  const slug = obj.redirectTo?.itemSlug || obj.slug;
  if (!slug) return null;
  const layoutType = obj.redirectTo?.layoutType || obj.layoutType || 'practice';
  const contentType = obj.redirectTo?.contentType || 'dsa';
  if (layoutType === 'learning') {
    return `https://takeuforward.org/learning/${contentType}/${slug}`;
  }
  return `https://takeuforward.org/practice/${contentType}/${slug}`;
}

/**
 * Clean a raw topic or section string into a concise Recall topic label.
 */
export function normalizeTopicLabel(rawTopic, fallback = 'General') {
  const raw = String(rawTopic || '').trim();
  if (!raw || raw.toLowerCase() === 'general' || raw === '__flat__') {
    return fallback || 'General';
  }
  // Keep concise single-topic name for sheet chips
  return raw.replace(/\s+/g, ' ').trim();
}

/**
 * Ensure a URL string is clean, absolute, or null (never undefined or relative TUF path).
 */
export function normalizeExternalUrl(rawUrl, baseOrigin = 'https://takeuforward.org') {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed === '#' || trimmed === 'null' || trimmed === 'undefined') return null;
  if (trimmed.startsWith('/')) {
    return `${baseOrigin}${trimmed}`;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Decode a complete TUF `sheet_syllabus` object (`{ fields, rows, roots }`) into
 * normalized 2-level sections (`Section -> SubSection -> Item`).
 */
export function parseTufSyllabusTree(syllabus, sheetSlug) {
  if (!syllabus || !Array.isArray(syllabus.roots) || !Array.isArray(syllabus.rows) || !Array.isArray(syllabus.fields)) {
    return [];
  }

  const { fields, rows, roots } = syllabus;
  const decodedCache = new Map();
  const seenItemIds = new Map();

  function getNode(idx) {
    if (decodedCache.has(idx)) return decodedCache.get(idx);
    const raw = rows[idx];
    const decoded = decodeTufRow(raw, fields, rows);
    decodedCache.set(idx, decoded);
    return decoded;
  }

  function makeUniqueId(baseSlug) {
    const count = (seenItemIds.get(baseSlug) || 0) + 1;
    seenItemIds.set(baseSlug, count);
    return count === 1 ? `${sheetSlug}:${baseSlug}` : `${sheetSlug}:${baseSlug}-${count}`;
  }

  function buildItem(node, sectionTitle, subSectionTitle) {
    const title = String(node.label || '').trim();
    if (!title) return null;

    const itemSlug = slugify(node.slug || node.redirectTo?.itemSlug || title);
    const tufUrl = buildTufDirectUrl(node);
    const rawLcUrl = normalizeExternalUrl(node.leetcode_link);
    const lcSlug = extractLeetCodeSlug(rawLcUrl);
    const lcUrl = lcSlug ? `https://leetcode.com/problems/${lcSlug}/` : rawLcUrl;
    const blogUrl = normalizeExternalUrl(node.free_blog_link);
    const ytUrl = normalizeYouTubeUrl(node.yt_video);
    const practiceUrl = lcUrl || tufUrl;
    const platform = lcUrl ? 'LEETCODE' : 'TUF';
    const rawKind = node.layoutType || node.redirectTo?.layoutType || 'practice';
    const kind = rawKind === 'learning' ? 'learning' : 'problem';

    const topicTags = Array.isArray(node.topic_tags)
      ? node.topic_tags.map((t) => t?.name).filter(Boolean)
      : [];
    const patternTags = Array.isArray(node.pattern_tags)
      ? node.pattern_tags.map((p) => p?.name).filter(Boolean)
      : [];

    const canonicalKey = buildCanonicalKey({
      platform,
      slug: lcSlug || itemSlug,
      title,
      leetcodeUrl: lcUrl,
      practiceUrl,
    });

    const sourceDifficulty = typeof node.difficulty === 'string' ? node.difficulty.toLowerCase() : undefined;

    return {
      id: makeUniqueId(itemSlug || `row-${node.id || title}`),
      canonicalKey,
      kind,
      title,
      platform,
      problemNumber: deterministicProblemNumber(`${platform}:${lcSlug || itemSlug}`),
      slug: lcSlug || itemSlug,
      difficulty: normalizeDifficulty(node.difficulty, kind === 'learning' ? 'EASY' : 'MEDIUM'),
      ...(sourceDifficulty ? { sourceDifficulty } : {}),
      topic: normalizeTopicLabel(topicTags[0] || subSectionTitle, sectionTitle),
      patterns: patternTags.length > 0 ? patternTags : subSectionTitle !== '__flat__' ? [subSectionTitle] : [],
      isPremiumOnSource: Boolean(node.isPremium),
      links: {
        practiceUrl,
        tufUrl,
        editorialUrl: blogUrl,
        youtubeUrl: ytUrl,
      },
    };
  }

  function collectLeafNodes(nodeIdx, sectionTitle, subSectionTitle, out) {
    const node = getNode(nodeIdx);
    if (!node) return;
    if (node.type === 'item') {
      const item = buildItem(node, sectionTitle, subSectionTitle);
      if (item) out.push(item);
      return;
    }
    if (node.type === 'category' && Array.isArray(node.children)) {
      for (const childIdx of node.children) {
        collectLeafNodes(childIdx, sectionTitle, node.label || subSectionTitle, out);
      }
    }
  }

  const sections = [];

  for (let rIdx = 0; rIdx < roots.length; rIdx++) {
    const rootNode = getNode(roots[rIdx]);
    if (!rootNode) continue;

    const sectionTitle = String(rootNode.label || `Section ${rIdx + 1}`).trim();
    const sectionId = slugify(rootNode.slug || sectionTitle) || `section-${rIdx + 1}`;
    const children = Array.isArray(rootNode.children) ? rootNode.children : [];

    const subSections = [];
    const directItems = [];

    for (let cIdx = 0; cIdx < children.length; cIdx++) {
      const childIdx = children[cIdx];
      const childNode = getNode(childIdx);
      if (!childNode) continue;

      if (childNode.type === 'item') {
        const item = buildItem(childNode, sectionTitle, '__flat__');
        if (item) directItems.push(item);
      } else if (childNode.type === 'category') {
        const subTitle = String(childNode.label || `Group ${cIdx + 1}`).trim();
        const subId = `${sectionId}:${slugify(childNode.slug || subTitle) || `sub-${cIdx + 1}`}`;
        const items = [];
        for (const grandIdx of childNode.children || []) {
          collectLeafNodes(grandIdx, sectionTitle, subTitle, items);
        }
        if (items.length > 0) {
          subSections.push({ id: subId, title: subTitle, items });
        }
      }
    }

    if (directItems.length > 0) {
      subSections.unshift({
        id: `${sectionId}:__flat__`,
        title: '__flat__',
        items: directItems,
      });
    }

    if (subSections.length > 0) {
      sections.push({
        id: sectionId,
        title: sectionTitle,
        subSections,
      });
    }
  }

  return sections;
}

/**
 * Compute aggregate sheet statistics from normalized sections.
 */
export function computeSheetStats(sections) {
  let totalItems = 0;
  let problemCount = 0;
  let learningCount = 0;
  let easyCount = 0;
  let mediumCount = 0;
  let hardCount = 0;
  let youtubeCount = 0;
  let editorialCount = 0;
  let leetcodeCount = 0;

  for (const sec of sections || []) {
    for (const sub of sec.subSections || []) {
      for (const item of sub.items || []) {
        totalItems++;
        if (item.kind === 'learning') learningCount++;
        else problemCount++;

        if (item.difficulty === 'EASY') easyCount++;
        else if (item.difficulty === 'HARD') hardCount++;
        else mediumCount++;

        if (item.links?.youtubeUrl) youtubeCount++;
        if (item.links?.editorialUrl) editorialCount++;
        if (item.platform === 'LEETCODE') leetcodeCount++;
      }
    }
  }

  return {
    totalItems,
    problemCount,
    learningCount,
    easyCount,
    mediumCount,
    hardCount,
    youtubeCount,
    editorialCount,
    leetcodeCount,
  };
}
