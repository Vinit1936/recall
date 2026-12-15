import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockUsePathname = vi.fn(() => '/dashboard');
const mockUseSession = vi.fn(() => ({
  data: { user: { name: 'Vinit Patil', email: 'vinit@example.com' } },
  status: 'authenticated',
}));
const mockUseDueSummary = vi.fn(() => ({ dueCount: 0, isOnHold: false }));

vi.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}));

vi.mock('next-auth/react', () => ({
  useSession: () => mockUseSession(),
  signOut: vi.fn(),
}));

vi.mock('@/hooks/use-due-summary', () => ({
  useDueSummary: () => mockUseDueSummary(),
}));

import { ThemeProvider } from '@/components/theme-provider';
import { Sidebar, SidebarView } from './index';
import {
  SIDEBAR_STORAGE_KEY,
  markSidebarReady,
  resetSidebarStateForTest,
  setSidebarCollapsed,
  syncSidebarCollapsed,
  toggleSidebarCollapsed,
} from './sidebar-state';

function installMockBrowser(initialCollapsed?: string) {
  const storage = new Map<string, string>();
  if (initialCollapsed !== undefined) {
    storage.set(SIDEBAR_STORAGE_KEY, initialCollapsed);
  }
  const dataset: Record<string, string> = {};

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    },
  });

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      documentElement: {
        dataset,
        classList: { toggle: vi.fn(), add: vi.fn(), remove: vi.fn() },
        style: {},
      },
      querySelectorAll: () => [],
    },
  });

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: globalThis.localStorage,
      setTimeout: globalThis.setTimeout,
    },
  });

  return { storage, dataset };
}

describe('Sidebar & sidebar-state', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    mockUsePathname.mockReturnValue('/dashboard');
    mockUseSession.mockReturnValue({
      data: { user: { name: 'Vinit Patil', email: 'vinit@example.com' } },
      status: 'authenticated',
    });
    mockUseDueSummary.mockReturnValue({ dueCount: 0, isOnHold: false });
    resetSidebarStateForTest();
  });

  afterEach(() => {
    resetSidebarStateForTest();
    Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: originalDocument });
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: originalLocalStorage,
    });
  });

  it('persists collapsed state to localStorage and document dataset', () => {
    const { storage, dataset } = installMockBrowser();

    expect(syncSidebarCollapsed()).toBe(false);
    expect(dataset.sidebarCollapsed).toBeUndefined();

    setSidebarCollapsed(true);
    expect(storage.get(SIDEBAR_STORAGE_KEY)).toBe('true');
    expect(dataset.sidebarCollapsed).toBe('true');

    expect(toggleSidebarCollapsed()).toBe(false);
    expect(storage.get(SIDEBAR_STORAGE_KEY)).toBe('false');
    expect(dataset.sidebarCollapsed).toBeUndefined();

    markSidebarReady();
    expect(dataset.sidebarReady).toBe('true');
  });

  it('restores saved collapsed state on refresh via syncSidebarCollapsed', () => {
    const { dataset } = installMockBrowser('true');

    expect(syncSidebarCollapsed()).toBe(true);
    expect(dataset.sidebarCollapsed).toBe('true');
  });

  it('renders expanded sidebar with toggle button and all navigation items', () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <Sidebar />
      </ThemeProvider>
    );

    expect(html).toContain('data-sidebar');
    expect(html).toContain('data-collapsed="false"');
    expect(html).toContain('data-sidebar-toggle');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('All Problems');
    expect(html).toContain('Daily Revision');
    expect(html).toContain('DSA Sheets');
    expect(html).toContain('Settings');
    expect(html).toContain('How it works');
    expect(html).toContain('Feedback');
    expect(html).toContain('data-creator-card="sidebar"');
    expect(html).toContain('Vinit Patil');
    expect(html).toContain('https://twitter.com/vinitpatil193');
    expect(html).toContain('https://www.linkedin.com/in/vinitpatil19/');
    expect(html).toContain('data-sidebar-github');
    expect(html).not.toContain('data-creator-card-dismiss');
    expect(html).toContain('Sign out');
    expect(html.indexOf('data-creator-card="sidebar"')).toBeLessThan(html.indexOf('Sign out'));
  });

  it('renders the daily revision red dot indicator when revisions are pending and omits it when none are due', () => {
    mockUseDueSummary.mockReturnValue({ dueCount: 4, isOnHold: false });
    const withDue = renderToStaticMarkup(
      <ThemeProvider>
        <Sidebar />
      </ThemeProvider>
    );
    expect(withDue).toContain('data-daily-due-badge');
    expect(withDue).toContain('data-daily-due-dot');
    expect(withDue).toContain('>4<');
    expect(withDue).toContain('Daily Revision (4 pending)');

    mockUseDueSummary.mockReturnValue({ dueCount: 0, isOnHold: false });
    const withoutDue = renderToStaticMarkup(
      <ThemeProvider>
        <Sidebar />
      </ThemeProvider>
    );
    expect(withoutDue).not.toContain('data-daily-due-badge');
    expect(withoutDue).not.toContain('data-daily-due-dot');
  });

  it('renders collapsed rail state preserving all icons, red dot, and compact sign-out control', () => {
    const collapsedHtml = renderToStaticMarkup(
      <ThemeProvider>
        <SidebarView
          collapsed={true}
          pathname="/daily"
          dueCount={3}
          userLabel="Vinit Patil"
          shortcutHint="Ctrl+B"
          onToggle={vi.fn()}
          onOpenHowItWorks={vi.fn()}
          onOpenFeedback={vi.fn()}
          onSignOut={vi.fn()}
        />
      </ThemeProvider>
    );

    expect(collapsedHtml).toContain('data-collapsed="true"');
    expect(collapsedHtml).toContain('aria-expanded="false"');
    expect(collapsedHtml).toContain('aria-label="Expand sidebar"');
    expect(collapsedHtml).toContain('data-daily-due-dot');
    expect(collapsedHtml).toContain('data-sidebar-signout-collapsed');
    expect(collapsedHtml).toContain('href="/dashboard"');
    expect(collapsedHtml).toContain('href="/daily"');
    expect(collapsedHtml).toContain('href="/sheets"');
    expect(collapsedHtml).toContain('href="/settings"');
    expect(collapsedHtml).toContain('aria-label="How it works"');
    expect(collapsedHtml).toContain('aria-label="Feedback"');
    expect(collapsedHtml).toContain('data-sidebar-github');
  });

  it('keeps initial client SSR markup identical when collapsed preference exists in localStorage', () => {
    const serverHtml = renderToStaticMarkup(
      <ThemeProvider>
        <Sidebar />
      </ThemeProvider>
    );

    installMockBrowser('true');

    const initialClientHtml = renderToStaticMarkup(
      <ThemeProvider>
        <Sidebar />
      </ThemeProvider>
    );

    expect(initialClientHtml).toBe(serverHtml);
  });
});
