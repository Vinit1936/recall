'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Bookmark, BookmarkCheck, Layers, Search } from 'lucide-react';
import { YouTubeIcon } from './sheet-icons';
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

const ERA_BADGE: Record<SheetManifestEntry['era'], { label: string; highlight?: boolean }> = {
  new: { label: 'New 2026', highlight: true },
  classic: { label: 'Classic' },
  official: { label: 'Official' },
};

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
    return sheets
      .filter((s) => {
        if (tab !== 'all' && s.categoryGroup !== tab) return false;
        if (q) {
          const hay = `${s.title} ${s.shortTitle} ${s.author} ${s.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aPin = progressBySlug[a.slug]?.pinned ? 1 : 0;
        const bPin = progressBySlug[b.slug]?.pinned ? 1 : 0;
        return bPin - aPin;
      });
  }, [sheets, tab, search, progressBySlug]);

  const handleTogglePin = async (e: React.MouseEvent, slug: string, shortTitle: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!authenticated) {
      toast.info('Sign in to pin sheets to your workspace.');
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

  const totalUniqueEstimate = useMemo(() => {
    return sheets.reduce((acc, s) => acc + s.stats.totalItems, 0);
  }, [sheets]);

  return (
    <div className="mx-auto w-full max-w-6xl pb-24 sm:pb-12">
      {/* Page Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--table-border)] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-[#F7981E]" />
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-strong)]">
              Curated DSA Sheets
            </h1>
          </div>
          <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-[var(--text-muted)]">
            Follow classic and 2026 roadmaps with cross-sheet sync, embedded YouTube walkthroughs, and 1-click spaced repetition.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs text-[var(--text-muted)] tabular-nums">
          <span>{sheets.length} sheets</span>
          <span className="text-[var(--text-faint)]">·</span>
          <span>{totalUniqueEstimate.toLocaleString()} indexed entries</span>
        </div>
      </div>

      {/* Category Filter + Search Bar */}
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <SegmentedControl size="sm" className="w-full overflow-x-auto sm:w-fit">
          <SegmentedControlItem
            data-checked={tab === 'all' ? '' : undefined}
            onClick={() => setTab('all')}
            className="text-xs"
          >
            All ({sheets.length})
          </SegmentedControlItem>
          <SegmentedControlItem
            data-checked={tab === 'roadmaps' ? '' : undefined}
            onClick={() => setTab('roadmaps')}
            className="text-xs"
          >
            Roadmaps
          </SegmentedControlItem>
          <SegmentedControlItem
            data-checked={tab === 'interview' ? '' : undefined}
            onClick={() => setTab('interview')}
            className="text-xs"
          >
            Interview Prep
          </SegmentedControlItem>
          <SegmentedControlItem
            data-checked={tab === 'patterns' ? '' : undefined}
            onClick={() => setTab('patterns')}
            className="text-xs"
          >
            Patterns
          </SegmentedControlItem>
        </SegmentedControl>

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
            className="h-8 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pl-8 pr-3 text-xs text-[var(--text-strong)] placeholder:text-[var(--text-faint)] focus:border-[var(--input-focus-border)] focus:outline-none"
          />
        </div>
      </div>

      {/* Sheet Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filteredSheets.map((sheet) => {
          const prog = progressBySlug[sheet.slug];
          const done = prog?.completedCount ?? 0;
          const tracked = prog?.trackedCount ?? 0;
          const pct = sheet.stats.totalItems > 0 ? Math.round((done / sheet.stats.totalItems) * 100) : 0;
          const eraInfo = ERA_BADGE[sheet.era];

          const easyPct = (sheet.stats.easyCount / Math.max(1, sheet.stats.totalItems)) * 100;
          const medPct = (sheet.stats.mediumCount / Math.max(1, sheet.stats.totalItems)) * 100;
          const hardPct = Math.max(0, 100 - easyPct - medPct);

          return (
            <Link
              key={sheet.slug}
              href={`/sheets/${sheet.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-[var(--table-border)] bg-[var(--daily-card-bg)] p-4 transition-colors duration-150 hover:border-[var(--text-faint)] hover:bg-[var(--daily-header-bg)]"
            >
              <div>
                {/* Top Badges + Pin */}
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="rounded-md px-2 py-0.5 text-[10.5px] font-medium"
                      style={
                        eraInfo.highlight
                          ? {
                              background: 'rgba(247, 152, 30, 0.12)',
                              border: '1px solid rgba(247, 152, 30, 0.28)',
                              color: '#F7981E',
                            }
                          : {
                              background: 'var(--filter-chip-bg)',
                              border: '1px solid var(--table-border)',
                              color: 'var(--text-muted)',
                            }
                      }
                    >
                      {eraInfo.label}
                    </span>
                    <span className="truncate text-[11px] text-[var(--text-muted)]">
                      {sheet.author}
                    </span>
                  </div>

                  {authenticated && (
                    <button
                      type="button"
                      data-sheet-compact
                      onClick={(e) => handleTogglePin(e, sheet.slug, sheet.shortTitle)}
                      aria-label={prog?.pinned ? `Unpin ${sheet.title}` : `Pin ${sheet.title}`}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-[var(--text-faint)] transition-colors hover:bg-[var(--table-row-hover)] hover:text-[var(--text-strong)]"
                    >
                      {prog?.pinned ? (
                        <BookmarkCheck size={14} className="text-[#F7981E]" />
                      ) : (
                        <Bookmark size={14} />
                      )}
                    </button>
                  )}
                </div>

                {/* Title & Description */}
                <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--text-strong)] transition-colors group-hover:text-[var(--foreground)]">
                  {sheet.title}
                </h2>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                  {sheet.description}
                </p>
              </div>

              {/* Footer Telemetry */}
              <div className="mt-4 flex flex-col gap-3 border-t border-[var(--table-border)] pt-3">
                {/* Counts + Video/Editorial coverage */}
                <div className="flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
                  <span className="font-mono font-medium text-[var(--text-normal)] tabular-nums">
                    {sheet.stats.totalItems} items
                  </span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1" title="YouTube walkthroughs">
                      <YouTubeIcon size={13} className="text-[var(--text-faint)]" />
                      {sheet.stats.youtubeCount}
                    </span>
                    <span className="inline-flex items-center gap-1" title="Editorials / Articles">
                      <BookOpen size={11.5} className="text-[var(--text-faint)]" />
                      {sheet.stats.editorialCount}
                    </span>
                  </div>
                </div>

                {/* Difficulty Distribution Hairline */}
                <div
                  className="flex h-1 w-full overflow-hidden rounded-full bg-[var(--border)]"
                  title={`Easy ${sheet.stats.easyCount} · Medium ${sheet.stats.mediumCount} · Hard ${sheet.stats.hardCount}`}
                >
                  <div style={{ width: `${easyPct}%`, background: 'var(--easy-text)', opacity: 0.75 }} />
                  <div style={{ width: `${medPct}%`, background: 'var(--medium-text)', opacity: 0.75 }} />
                  <div style={{ width: `${hardPct}%`, background: 'var(--hard-text)', opacity: 0.75 }} />
                </div>

                {/* User Progress or Open CTA */}
                <div className="flex items-center justify-between text-xs">
                  {authenticated ? (
                    <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="text-[var(--text-strong)]">
                        {done}/{sheet.stats.totalItems} done ({pct}%)
                      </span>
                      {tracked > 0 && (
                        <span className="text-[var(--text-muted)]">· {tracked} in Recall</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11.5px] text-[var(--text-muted)]">
                      {sheet.sectionCount} sections
                    </span>
                  )}

                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--text-dim)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--text-strong)]">
                    Open
                    <ArrowRight size={12} />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
