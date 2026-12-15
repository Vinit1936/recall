export type SheetPlatform =
  | 'LEETCODE'
  | 'CODEFORCES'
  | 'GFG'
  | 'HACKERRANK'
  | 'CODECHEF'
  | 'TUF'
  | 'CODINGNINJAS'
  | 'OTHER';

export type SheetDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type SheetItemKind = 'problem' | 'learning';

export type SheetEra = 'new' | 'classic' | 'official';

export type SheetCategoryGroup = 'roadmaps' | 'interview' | 'patterns';

export type SheetExternalLinks = {
  practiceUrl: string | null;
  tufUrl: string | null;
  editorialUrl: string | null;
  youtubeUrl: string | null;
  altYoutubeUrl?: string | null;
};

export type NormalizedSheetItem = {
  id: string;
  canonicalKey: string;
  kind: SheetItemKind;
  title: string;
  platform: SheetPlatform;
  problemNumber: number;
  slug: string;
  difficulty: SheetDifficulty;
  sourceDifficulty?: string;
  topic: string;
  patterns: string[];
  companies?: string[];
  isPremiumOnSource: boolean;
  links: SheetExternalLinks;
};

export type NormalizedSubSection = {
  id: string;
  title: string;
  items: NormalizedSheetItem[];
};

export type NormalizedSection = {
  id: string;
  title: string;
  subSections: NormalizedSubSection[];
};

export type SheetStats = {
  totalItems: number;
  problemCount: number;
  learningCount: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
  youtubeCount: number;
  editorialCount: number;
  leetcodeCount: number;
};

export type NormalizedSheet = {
  slug: string;
  title: string;
  shortTitle: string;
  author: string;
  era: SheetEra;
  categoryGroup: SheetCategoryGroup;
  pairedVersionSlug?: string;
  pairedVersionLabel?: string;
  description: string;
  sourceUrl: string;
  lastSyncedAt: string;
  stats: SheetStats;
  sections: NormalizedSection[];
};

export type SheetManifestEntry = Omit<NormalizedSheet, 'sections'> & {
  sectionCount: number;
  sectionTitles: string[];
};

export type SheetManifest = {
  generatedAt: string;
  totalSheets: number;
  sheets: SheetManifestEntry[];
};
