import { describe, it, expect } from 'vitest';
import {
  buildCanonicalKey,
  computeSheetStats,
  deterministicProblemNumber,
  extractBalancedJsonObject,
  extractLeetCodeSlug,
  extractRscPayloads,
  normalizeDifficulty,
  normalizeYouTubeUrl,
  parseTufSyllabusTree,
  resolveRscPointer,
  toYouTubeEmbedUrl,
} from './parser.mjs';
import { getSheetBySlug, getSheetSummary, isValidSheetSlug, SHEET_CATALOG } from '@/data/sheets';
import { buildCatalogJsonLd, buildCatalogMetadata, buildSheetJsonLd, buildSheetMetadata } from './seo';
import sitemap from '@/app/sitemap';

describe('TUF RSC Parser & Pointer Resolver', () => {
  it('extracts and concatenates self.__next_f.push chunks and parses balanced sheet_syllabus JSON', () => {
    const html = `
      <html><body>
        <script>self.__next_f.push([1,"1a:{\\"other\\":1,"])</script>
        <script>self.__next_f.push([1,"\\"sheet_syllabus\\":{\\"fields\\":[],\\"rows\\":[],\\"roots\\":[]},\\"tail\\":\\"{braces}\\"}"]);</script>
      </body></html>
    `;
    const decoded = extractRscPayloads(html);
    expect(decoded).toContain('"sheet_syllabus":{');
    const syllabus = extractBalancedJsonObject(decoded, '"sheet_syllabus":{');
    expect(syllabus).toEqual({ fields: [], rows: [], roots: [] });
  });

  it('resolves nested $ref pointers into rows[rowIdx][colIdx][arrIdx] safely', () => {
    const rows = [
      [0, 'ref-source', [{ id: '1', name: 'Arrays' }], [{ id: '2', name: 'Two Pointers' }]],
      [1, 'target', '$33:props:data:sheet:sheet_syllabus:rows:0:2', '$33:props:data:sheet:sheet_syllabus:rows:0:3:0'],
    ];

    expect(resolveRscPointer(rows[1][2], rows)).toEqual([{ id: '1', name: 'Arrays' }]);
    expect(resolveRscPointer(rows[1][3], rows)).toEqual({ id: '2', name: 'Two Pointers' });

    // Cycle protection
    const cyclic = [['$1:props:rows:0:0']];
    expect(() => resolveRscPointer('$1:props:rows:0:0', cyclic)).not.toThrow();
  });

  it('parses both 2-level and 1-level TUF syllabus trees cleanly', () => {
    const mockSyllabus = {
      fields: [
        ['id', 'slug', 'type', 'label', 'children'],
        [
          'id',
          'slug',
          'type',
          'layoutType',
          'label',
          'redirectTo',
          'yt_video',
          'free_blog_link',
          'leetcode_link',
          'isPremium',
          'topic_tags',
          'pattern_tags',
          'difficulty',
        ],
      ],
      roots: [0, 3],
      rows: [
        [0, 1, 'arrays', 'category', 'Arrays', [1]],
        [0, 2, 'sub-arrays', 'category', 'Fundamentals', [2]],
        [
          1,
          101,
          'two-sum-tuf',
          'item',
          'practice',
          'Two Sum',
          { layoutType: 'practice', contentType: 'dsa', itemSlug: 'two-sum-tuf' },
          'https://youtu.be/UXDSeD9mN-k?t=930',
          '/blogs/arrays/two-sum',
          'https://leetcode.com/problems/two-sum/',
          false,
          [{ name: 'Arrays' }],
          [{ name: 'Hash Map' }],
          'basic',
        ],
        [0, 3, 'theory-step', 'category', 'Basics', [4]],
        [
          1,
          102,
          'intro-dsa',
          'item',
          'learning',
          'Intro to DSA',
          { layoutType: 'learning', contentType: 'dsa', itemSlug: 'intro-dsa' },
          'https://www.youtube.com/watch?v=1ie4NCszbKQ',
          null,
          null,
          true,
          '$1a:props:data:sheet:sheet_syllabus:rows:2:11',
          [],
          'core',
        ],
      ],
    };

    const sections = parseTufSyllabusTree(mockSyllabus, 'striver-test');
    expect(sections).toHaveLength(2);

    // 2-level section
    expect(sections[0].title).toBe('Arrays');
    expect(sections[0].subSections[0].title).toBe('Fundamentals');
    const twoSum = sections[0].subSections[0].items[0];
    expect(twoSum.canonicalKey).toBe('leetcode:two-sum');
    expect(twoSum.platform).toBe('LEETCODE');
    expect(twoSum.difficulty).toBe('EASY');
    expect(twoSum.links.tufUrl).toBe('https://takeuforward.org/practice/dsa/two-sum-tuf');
    expect(twoSum.links.editorialUrl).toBe('https://takeuforward.org/blogs/arrays/two-sum');
    expect(twoSum.links.youtubeUrl).toBe('https://www.youtube.com/watch?v=UXDSeD9mN-k&t=930s');

    // 1-level section (__flat__)
    expect(sections[1].title).toBe('Basics');
    expect(sections[1].subSections[0].title).toBe('__flat__');
    const intro = sections[1].subSections[0].items[0];
    expect(intro.kind).toBe('learning');
    expect(intro.platform).toBe('TUF');
    expect(intro.isPremiumOnSource).toBe(true);
    expect(intro.topic).toBe('Arrays'); // Resolved from $ref!
    expect(intro.links.tufUrl).toBe('https://takeuforward.org/learning/dsa/intro-dsa');
  });
});

describe('Canonical Keys, URLs & YouTube Normalization', () => {
  it('produces identical canonicalKey across platforms when LeetCode slug matches', () => {
    const k1 = buildCanonicalKey({
      platform: 'LEETCODE',
      slug: 'two-sum',
      practiceUrl: 'https://leetcode.com/problems/two-sum/',
    });
    const k2 = buildCanonicalKey({
      platform: 'TUF',
      slug: 'two-sum-tuf',
      leetcodeUrl: 'https://leetcode.com/problems/two-sum/description/',
      practiceUrl: 'https://takeuforward.org/practice/dsa/two-sum-tuf',
    });
    expect(k1).toBe('leetcode:two-sum');
    expect(k2).toBe('leetcode:two-sum');
    expect(extractLeetCodeSlug('https://leetcode.com/problems/3sum/')).toBe('3sum');
  });

  it('normalizes YouTube URLs and converts timestamps to embed start seconds', () => {
    expect(normalizeYouTubeUrl('3OamzN90kPg')).toBe('https://www.youtube.com/watch?v=3OamzN90kPg');
    expect(normalizeYouTubeUrl('https://youtu.be/1xNbjMdbjug?t=930')).toBe(
      'https://www.youtube.com/watch?v=1xNbjMdbjug&t=930s'
    );
    expect(toYouTubeEmbedUrl('https://youtu.be/1xNbjMdbjug?t=15m30s')).toBe(
      'https://www.youtube-nocookie.com/embed/1xNbjMdbjug?rel=0&autoplay=1&start=930'
    );
  });

  it('generates deterministic positive problemNumbers without 0 collisions', () => {
    const a = deterministicProblemNumber('TUF:selection-sort');
    const b = deterministicProblemNumber('TUF:bubble-sort');
    expect(a).toBeGreaterThanOrEqual(100000);
    expect(a).toBeLessThanOrEqual(999999);
    expect(a).not.toBe(b);
    expect(deterministicProblemNumber('TUF:selection-sort')).toBe(a);
  });

  it('maps TUF and numeric difficulties cleanly', () => {
    expect(normalizeDifficulty('basic')).toBe('EASY');
    expect(normalizeDifficulty('core')).toBe('MEDIUM');
    expect(normalizeDifficulty('pro')).toBe('HARD');
    expect(normalizeDifficulty(0)).toBe('EASY');
    expect(normalizeDifficulty(1)).toBe('MEDIUM');
    expect(normalizeDifficulty(2)).toBe('HARD');
  });
});

describe('Generated DSA Sheets Catalog Integrity', () => {
  it('loads all 15 sheets with valid stats, unique IDs, clean URLs, and 0 key collisions', async () => {
    expect(SHEET_CATALOG.length).toBe(15);
    expect(isValidSheetSlug('striver-a2z')).toBe(true);
    expect(isValidSheetSlug('grind-75')).toBe(true);
    expect(isValidSheetSlug('grind-169')).toBe(true);
    expect(isValidSheetSlug('leetcode-top-150')).toBe(true);
    expect(isValidSheetSlug('leetcode-75')).toBe(true);
    expect(isValidSheetSlug('non-existent')).toBe(false);

    const twoSumSheets: string[] = [];
    const platNumToKeys = new Map<string, Set<string>>();
    const sheetCanonicalSets = new Map<string, Set<string>>();

    for (const summary of SHEET_CATALOG) {
      const sheet = await getSheetBySlug(summary.slug);
      expect(sheet).not.toBeNull();
      if (!sheet) continue;

      const recomputed = computeSheetStats(sheet.sections);
      expect(sheet.stats).toEqual(recomputed);
      expect(sheet.stats.totalItems).toBeGreaterThan(0);

      const seenIds = new Set<string>();
      const canonicalSet = new Set<string>();

      for (const sec of sheet.sections) {
        for (const sub of sec.subSections) {
          for (const item of sub.items) {
            expect(item.title.trim().length).toBeGreaterThan(0);
            expect(seenIds.has(item.id)).toBe(false);
            seenIds.add(item.id);
            canonicalSet.add(item.canonicalKey);

            expect(item.problemNumber).toBeGreaterThan(0);
            expect(['EASY', 'MEDIUM', 'HARD']).toContain(item.difficulty);
            expect(item.links.practiceUrl).toBeTruthy();
            expect(item.links.practiceUrl).not.toContain('bit.ly');
            expect(item.links.practiceUrl).not.toContain('/plus/');
            expect(item.links.practiceUrl).not.toContain('#:~:text');

            if (item.links.youtubeUrl) {
              expect(item.links.youtubeUrl).toMatch(/^https:\/\/www\.youtube\.com\/(watch\?v=|playlist)/);
            }

            const pk = `${item.platform}:${item.problemNumber}`;
            if (!platNumToKeys.has(pk)) platNumToKeys.set(pk, new Set());
            platNumToKeys.get(pk)!.add(item.canonicalKey);

            if (item.canonicalKey === 'leetcode:two-sum') {
              twoSumSheets.push(summary.slug);
            }
          }
        }
      }

      sheetCanonicalSets.set(summary.slug, canonicalSet);
    }

    // Ensure zero (platform, problemNumber) collisions between distinct canonicalKeys
    for (const [pk, keys] of platNumToKeys.entries()) {
      expect(keys.size, `Collision on ${pk}: ${[...keys].join(', ')}`).toBe(1);
    }

    // Subset completeness across NeetCode progression
    const b75 = sheetCanonicalSets.get('blind-75')!;
    const nc150 = sheetCanonicalSets.get('neetcode-150')!;
    const nc250 = sheetCanonicalSets.get('neetcode-250')!;
    for (const key of b75) {
      expect(nc150.has(key), `Blind 75 key missing from NeetCode 150: ${key}`).toBe(true);
    }
    for (const key of nc150) {
      expect(nc250.has(key), `NeetCode 150 key missing from NeetCode 250: ${key}`).toBe(true);
    }

    // Grind 75 is a strict subset of Grind 169
    const g75 = sheetCanonicalSets.get('grind-75')!;
    const g169 = sheetCanonicalSets.get('grind-169')!;
    expect(g75.size).toBe(75);
    expect(g169.size).toBe(169);
    for (const key of g75) {
      expect(g169.has(key), `Grind 75 key missing from Grind 169: ${key}`).toBe(true);
    }

    // Exact verified Striver A2Z counts
    const a2z = await getSheetBySlug('striver-a2z');
    expect(a2z?.stats.totalItems).toBe(495);
    expect(a2z?.stats.problemCount).toBe(453);
    expect(a2z?.stats.learningCount).toBe(42);

    // Two Sum should share the exact same canonicalKey across core interview sheets
    expect(twoSumSheets).toContain('blind-75');
    expect(twoSumSheets).toContain('neetcode-150');
    expect(twoSumSheets).toContain('neetcode-250');
    expect(twoSumSheets).toContain('striver-180');
    expect(twoSumSheets).toContain('striver-a2z');
    expect(twoSumSheets).toContain('sean-prashad-patterns');
  });
});

describe('Sheets SEO Metadata, JSON-LD & Sitemap', () => {
  it('builds catalog and per-sheet metadata, JSON-LD, and sitemap entries for all 15 sheets', async () => {
    const catalogMeta = buildCatalogMetadata(SHEET_CATALOG);
    expect(catalogMeta.alternates?.canonical).toContain('/sheets');

    const summary = getSheetSummary('striver-a2z')!;
    const sheetMeta = buildSheetMetadata(summary);
    expect(String(sheetMeta.title)).toContain("Striver's A2Z");
    expect(sheetMeta.alternates?.canonical).toContain('/sheets/striver-a2z');

    const a2z = (await getSheetBySlug('striver-a2z'))!;
    const sheetLd = buildSheetJsonLd(a2z);
    expect(sheetLd['@graph']).toHaveLength(2);
    expect(sheetLd['@graph'][1].numberOfItems).toBe(495);

    const catalogLd = buildCatalogJsonLd(SHEET_CATALOG);
    expect(catalogLd['@graph'][1].mainEntity?.numberOfItems).toBe(15);

    const entries = sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith('/sheets'))).toBe(true);
    for (const s of SHEET_CATALOG) {
      expect(urls.some((u) => u.endsWith(`/sheets/${s.slug}`))).toBe(true);
    }
  });
});
