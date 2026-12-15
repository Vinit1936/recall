export const GUEST_SHEET_PROGRESS_KEY = 'recall_guest_sheet_progress';
export const SHEET_AUTOTRACK_KEY = 'recall_sheet_autotrack';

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
