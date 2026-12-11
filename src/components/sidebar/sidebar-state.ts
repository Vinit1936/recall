'use client';

import { useSyncExternalStore } from 'react';

export const SIDEBAR_STORAGE_KEY = 'recall_sidebar_collapsed';

let collapsedSnapshot = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getCollapsedSnapshot() {
  return collapsedSnapshot;
}

function getServerSnapshot() {
  return false;
}

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function readStoredSidebarCollapsed(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (stored === 'true' || stored === 'false') {
        return stored === 'true';
      }
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
  if (typeof document !== 'undefined' && document.documentElement?.dataset?.sidebarCollapsed === 'true') {
    return true;
  }
  return false;
}

function applySidebarCollapsedAttribute(collapsed: boolean) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  if (collapsed) {
    document.documentElement.dataset.sidebarCollapsed = 'true';
  } else {
    delete document.documentElement.dataset.sidebarCollapsed;
  }
}

export function syncSidebarCollapsed(): boolean {
  const next = readStoredSidebarCollapsed();
  applySidebarCollapsedAttribute(next);
  if (collapsedSnapshot !== next) {
    collapsedSnapshot = next;
    emitChange();
  }
  return next;
}

export function setSidebarCollapsed(next: boolean) {
  applySidebarCollapsedAttribute(next);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? 'true' : 'false');
    }
  } catch {
    // Ignore storage errors; in-memory state still updates for this session.
  }
  if (collapsedSnapshot !== next) {
    collapsedSnapshot = next;
    emitChange();
  }
}

export function toggleSidebarCollapsed(): boolean {
  const next = !collapsedSnapshot;
  setSidebarCollapsed(next);
  return next;
}

export function markSidebarReady() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.dataset.sidebarReady = 'true';
}

export function useSidebarCollapsed(): boolean {
  return useSyncExternalStore(subscribe, getCollapsedSnapshot, getServerSnapshot);
}

/** Test-only helper to reset module-level store state between specs. */
export function resetSidebarStateForTest() {
  collapsedSnapshot = false;
  if (typeof document !== 'undefined' && document.documentElement) {
    delete document.documentElement.dataset.sidebarCollapsed;
    delete document.documentElement.dataset.sidebarReady;
  }
  emitChange();
}
