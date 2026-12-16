'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Pin, Search, X } from 'lucide-react';
import { SheetCuratorLogo } from './sheet-icons';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { toast } from '@/components/ui/toast';
import type { SheetCatalogItemProgress } from '@/lib/sheets/server';
import type { SheetCategoryGroup, SheetManifestEntry } from '@/lib/sheets/types';

type SheetsCatalogProps = {
  sheets: SheetManifestEntry[];
  progressBySlug: Record<string, SheetCatalogItemProgress>;
  authenticated: boolean;
};

type CategoryTab = 'all' | SheetCategoryGroup;

const GROUP_SECTIONS: Array<{ key: SheetCategoryGroup; heading: string }> = [
  { key: 'complete', heading: 'Complete Prep' },
  { key: 'interview', heading: 'Interview Prep' },
  { key: 'quick', heading: 'Quick Revision' },
];

function getCuratorShortLabel(author: string): string {
  if (author.includes('takeUforward')) return 'takeUforward';
  if (author.includes('NeetCode')) return 'NeetCode';
  return author;
}

export function SheetsCatalog({
  sheets,
  progressBySlug: initialProgress,
  authenticated,
}: SheetsCatalogProps) {
  const [tab, setTab] = useState<CategoryTab>('all');
  const [search, setSearch] = useState('');
  const [progressBySlug, setProgressBySlug] = useState(initialProgress);

  const filteredSheets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sheets.filter((s) => {
      if (tab !== 'all' && s.categoryGroup !== tab) return false;
      if (q) {
        const hay = `${s.title} ${s.shortTitle} ${s.author} ${s.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sheets, tab, search]);

  const handleTogglePin = async (e: React.MouseEvent, slug: string, shortTitle: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!authenticated) {
      toast.info('Sign in to save pinned sheets', {
        id: 'sheets-guest-pin',
        description: 'Keep your pinned roadmaps and progress synced.',
        action: {
          label: 'Sign in →',
          onClick: () => {
            window.location.href = '/auth/login?callbackUrl=%2Fsheets';
          },
        },
      });
      return;
    }

    const current = Boolean(progressBySlug[slug]?.pinned);
    const nextPinned = !current;
    setProgressBySlug((prev) => ({
      ...prev,
      [slug]: {
        completedCount: prev[slug]?.completedCount ?? 0,
        trackedCount: prev[slug]?.trackedCount ?? 0,
        masteredCount: prev[slug]?.masteredCount ?? 0,
        pinned: nextPinned,
      },
    }));

    const res = await fetch('/api/sheets/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sheetSlug: slug, pinned: nextPinned }),
    });
    if (!res.ok) {
      setProgressBySlug((prev) => ({
        ...prev,
        [slug]: { ...prev[slug], pinned: current },
      }));
      toast.error('Could not update pin');
      return;
    }
    toast.success(nextPinned ? `Pinned ${shortTitle}` : `Unpinned ${shortTitle}`);
  };

  const totalItemsEstimate = useMemo(
    () => sheets.reduce((acc, s) => acc + s.stats.totalItems, 0),
    [sheets]
  );

  const showGrouped = tab === 'all' && search.trim() === '';
  const pinnedSheets = useMemo(
    () => (showGrouped ? filteredSheets.filter((s) => progressBySlug[s.slug]?.pinned) : []),
    [showGrouped, filteredSheets, progressBySlug]
  );

  const renderCard = (sheet: SheetManifestEntry) => {
    const prog = progressBySlug[sheet.slug];
    const done = prog?.completedCount ?? 0;
    const pct = sheet.stats.totalItems > 0 ? Math.round((done / sheet.stats.totalItems) * 100) : 0;
    const isPinned = Boolean(prog?.pinned);

    return (
      <Link
        key={sheet.slug}
        href={`/sheets/${sheet.slug}`}
        className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[var(--table-border)] bg-[var(--daily-card-bg)] p-5 transition-colors duration-150 hover:border-[var(--text-faint)] hover:bg-[var(--daily-header-bg)]"
      >
        <div>
          {/* Card Identity Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--table-border)] bg-[var(--daily-header-bg)]">
                <SheetCuratorLogo slug={sheet.slug} era={sheet.era} sourceUrl={sheet.sourceUrl} size={15} />
              </span>
              <span className="truncate text-xs font-medium text-[var(--text-muted)]">
                {getCuratorShortLabel(sheet.author)}
              </span>
            </div>

            <div className="flex shrink-0 items-center">
              {sheet.era === 'new' && (
                <span
                  className="rounded-md px-1.5 py-0.5 text-[10.5px] font-medium transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    background: 'rgba(247, 152, 30, 0.1)',
                    border: '1px solid rgba(247, 152, 30, 0.24)',
                    color: '#F7981E',
                  }}
                >
                  2026
                </span>
              )}
              {sheet.era === 'classic' && (
                <span className="rounded-md border border-[var(--table-border)] bg-[var(--filter-chip-bg)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-muted)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]">
                  Old
                </span>
              )}

              {authenticated && (
                <button
                  type="button"
                  data-sheet-compact
                  onClick={(e) => handleTogglePin(e, sheet.slug, sheet.shortTitle)}
                  aria-label={isPinned ? `Unpin ${sheet.title}` : `Pin ${sheet.title}`}
                  title={isPinned ? 'Unpin sheet' : 'Pin sheet'}
                  className={`inline-flex h-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md transition-[width,margin,opacity,transform,background-color,color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--table-row-hover)] ${
                    isPinned
                      ? 'ml-1.5 w-7 scale-100 text-[#F7981E] opacity-100'
                      : 'ml-0 w-0 scale-75 text-[var(--text-faint)] opacity-0 hover:text-[var(--text-strong)] group-hover:ml-1.5 group-hover:w-7 group-hover:scale-100 group-hover:opacity-100 focus-visible:ml-1.5 focus-visible:w-7 focus-visible:scale-100 focus-visible:opacity-100'
                  }`}
                >
                  <Pin size={13.5} className={isPinned ? 'fill-current' : undefined} />
                </button>
              )}
            </div>
          </div>

          {/* Title & Concise Summary */}
          <h2 className="mt-4 truncate text-[15.5px] font-semibold leading-snug tracking-[-0.015em] text-[var(--text-strong)]">
            {sheet.title}
          </h2>
          <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--text-muted)]">
            {sheet.description}
          </p>
        </div>

        {/* Quiet Footer */}
        <div className="mt-6 flex items-center justify-between gap-2 text-xs">
          {authenticated && done > 0 ? (
            <span className="font-mono text-xs tabular-nums">
              <span className="font-medium text-[var(--text-strong)]">{done}</span>
              <span className="text-[var(--text-faint)]"> / {sheet.stats.totalItems}</span>
              <span className="ml-1.5 text-[var(--text-muted)]">· {pct}%</span>
            </span>
          ) : (
            <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
              {sheet.stats.totalItems} problems
              <span className="text-[var(--text-faint)]"> · {sheet.sectionCount} topics</span>
            </span>
          )}

          <ArrowRight
            size={14}
            className="text-[var(--text-faint)] transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text-strong)]"
          />
        </div>

        {/* Hairline Progress Track (only visible once started) */}
        {authenticated && done > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--border)]">
            <div
              className="h-full transition-[width] duration-300 ease-out"
              style={{
                width: `${pct}%`,
                background: pct === 100 ? 'var(--success)' : '#F7981E',
              }}
            />
          </div>
        )}
      </Link>
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-24 sm:pb-12">
      {/* Page Header */}
      <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.015em] text-[var(--text-strong)]">
            DSA Sheets
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-muted)]">
            Curated coding roadmaps synced with your Recall problem list.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter sheets..."
            aria-label="Filter DSA sheets"
            className="h-8.5 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pl-8 pr-8 text-xs text-[var(--text-strong)] placeholder:text-[var(--text-faint)] focus:border-[var(--input-focus-border)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              data-sheet-compact
              onClick={() => setSearch('')}
              aria-label="Clear sheet filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-[var(--text-faint)] hover:text-[var(--text-strong)]"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Guest Login-to-Save Strip */}
      {!authenticated && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--table-border)] bg-[var(--daily-header-bg)] px-4 py-2.5">
          <span className="text-xs text-[var(--text-dim)]">
            Browse all {sheets.length} sheets freely. Login to save progress across devices and sync Daily Revisions.
          </span>
          <Link
            href="/auth/login?callbackUrl=%2Fsheets"
            className="inline-flex h-7 shrink-0 items-center rounded-md bg-[var(--new-problem-btn-bg)] px-3 text-xs font-semibold text-[var(--new-problem-btn-color)] transition-opacity hover:opacity-90"
          >
            Login to save →
          </Link>
        </div>
      )}

      {/* Category Filter Strip */}
      <div className="mb-7 flex items-center justify-between gap-3">
        <SegmentedControl size="sm" className="w-full overflow-x-auto sm:w-fit">
          <SegmentedControlItem
            data-checked={tab === 'all' ? '' : undefined}
            onClick={() => setTab('all')}
            className="text-xs"
          >
            All ({sheets.length})
          </SegmentedControlItem>
          <SegmentedControlItem
            data-checked={tab === 'complete' ? '' : undefined}
            onClick={() => setTab('complete')}
            className="text-xs"
          >
            Complete Prep
          </SegmentedControlItem>
          <SegmentedControlItem
            data-checked={tab === 'interview' ? '' : undefined}
            onClick={() => setTab('interview')}
            className="text-xs"
          >
            Interview Prep
          </SegmentedControlItem>
          <SegmentedControlItem
            data-checked={tab === 'quick' ? '' : undefined}
            onClick={() => setTab('quick')}
            className="text-xs"
          >
            Quick Revision
          </SegmentedControlItem>
        </SegmentedControl>

        <span className="hidden font-mono text-xs text-[var(--text-faint)] tabular-nums sm:inline">
          {filteredSheets.length} {filteredSheets.length === 1 ? 'sheet' : 'sheets'} · {totalItemsEstimate.toLocaleString()} problems
        </span>
      </div>

      {/* Empty Search State */}
      {filteredSheets.length === 0 && (
        <div className="rounded-xl border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--text-strong)]">No sheets match your search</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Try another keyword or clear your filter to browse all {sheets.length} DSA sheets.
          </p>
        </div>
      )}

      {/* Grouped View (Default All tab without search) */}
      {filteredSheets.length > 0 && showGrouped && (
        <div className="flex flex-col gap-9">
          {pinnedSheets.length > 0 && (
            <section>
              <h2 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[var(--text-faint)]">
                Pinned
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {pinnedSheets.map(renderCard)}
              </div>
            </section>
          )}

          {GROUP_SECTIONS.map((group) => {
            const groupItems = filteredSheets.filter((s) => s.categoryGroup === group.key);
            if (groupItems.length === 0) return null;
            return (
              <section key={group.key}>
                <h2 className="mb-3 text-[11px] font-medium uppercase tracking-wider text-[var(--text-faint)]">
                  {group.heading}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {groupItems.map(renderCard)}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Flat Filtered Grid (When category tab or search is active) */}
      {filteredSheets.length > 0 && !showGrouped && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredSheets.map(renderCard)}
        </div>
      )}
    </div>
  );
}
