export const GUEST_SHEET_PROGRESS_KEY = 'recall_guest_sheet_progress';
export const GUEST_SHEET_BOOKMARKS_KEY = 'recall_guest_sheet_bookmarks';
export const SHEET_AUTOTRACK_KEY = 'recall_sheet_autotrack';
const SHEET_OPEN_SECTIONS_PREFIX = 'recall_sheet_open_sections:';
const SHEET_OPEN_SUBS_PREFIX = 'recall_sheet_open_subs:';

export function readGuestCompletedKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(GUEST_SHEET_PROGRESS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function writeGuestCompletedKeys(keys: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_SHEET_PROGRESS_KEY, JSON.stringify([...keys]));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGuestCompletedKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_SHEET_PROGRESS_KEY);
  } catch {
    // Ignore
  }
}

export function readGuestBookmarkedKeys(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(GUEST_SHEET_BOOKMARKS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function writeGuestBookmarkedKeys(keys: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_SHEET_BOOKMARKS_KEY, JSON.stringify([...keys]));
  } catch {
    // Ignore storage quota errors
  }
}

export function readAutoTrackPref(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SHEET_AUTOTRACK_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeAutoTrackPref(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHEET_AUTOTRACK_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

function readStringArrayPref(key: string): string[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

function writeStringArrayPref(key: string, values: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Ignore storage quota errors
  }
}

export function readOpenSections(slug: string): string[] | null {
  return readStringArrayPref(`${SHEET_OPEN_SECTIONS_PREFIX}${slug}`);
}

export function writeOpenSections(slug: string, sectionIds: string[]): void {
  writeStringArrayPref(`${SHEET_OPEN_SECTIONS_PREFIX}${slug}`, sectionIds);
}

export function readOpenSubSections(slug: string): string[] | null {
  return readStringArrayPref(`${SHEET_OPEN_SUBS_PREFIX}${slug}`);
}

export function writeOpenSubSections(slug: string, subSectionIds: string[]): void {
  writeStringArrayPref(`${SHEET_OPEN_SUBS_PREFIX}${slug}`, subSectionIds);
}
