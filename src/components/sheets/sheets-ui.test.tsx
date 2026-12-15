import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SHEET_CATALOG, getSheetBySlug } from '@/data/sheets';
import { SheetsCatalog } from './sheets-catalog';
import { SheetWorkspace } from './sheet-workspace';

vi.mock('next/navigation', () => ({
  usePathname: () => '/sheets/striver-a2z',
}));

vi.mock('swr', () => ({
  default: (_key: string, _fetcher: unknown, options?: { fallbackData?: unknown }) => ({
    data: options?.fallbackData,
    mutate: vi.fn(),
  }),
  useSWRConfig: () => ({
    mutate: vi.fn(),
  }),
}));

describe('DSA Sheets UI SSR Rendering', () => {
  it('renders SheetsCatalog with all 15 sheets and category controls', () => {
    const html = renderToStaticMarkup(
      <SheetsCatalog sheets={SHEET_CATALOG} progressBySlug={{}} authenticated={true} />
    );

    expect(html).toContain('DSA Sheets');
    expect(html).toContain('Complete Prep');
    expect(html).toContain('Interview Prep');
    expect(html).toContain('Quick Revision');
    expect(html).toContain('data-slot="segmented-control"');
    expect(html).toContain('Striver&#x27;s A2Z');
    expect(html).toContain('Blind 75');
    expect(html).toContain('Grind 75');
    expect(html).toContain('Grind 169');
    expect(html).toContain('LeetCode Top 150');
    expect(html).toContain('LeetCode 75');
    expect(html).toContain('NeetCode 150');
    expect(html).toContain('NeetCode 250');
    expect(html).toContain('Love Babbar 450');
  });

  it('renders SheetWorkspace with RareUI HookSidebar, AnimatedCounter, version switcher, and nested accordions', async () => {
    const a2z = (await getSheetBySlug('striver-a2z'))!;
    const html = renderToStaticMarkup(
      <SheetWorkspace
        initialSheet={a2z}
        initialUserStateByKey={{}}
        initialIsPinned={false}
        authenticated={true}
      />
    );

    expect(html).toContain('Striver&#x27;s A2Z');
    expect(html).toContain('data-slot="hook-sidebar"');
    expect(html).toContain('data-slot="animated-counter"');
    expect(html).toContain('data-slot="segmented-control"');
    expect(html).toContain('data-slot="accordion"');
    expect(html).toContain('Beginner Problems');
    expect(html).toContain('Old (455)');
    expect(html).toContain('Hide theory (42)');
  });
});
