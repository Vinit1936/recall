'use client';

import { memo } from 'react';
import { BookOpen, StickyNote } from 'lucide-react';
import { CustomCheckbox } from '@/components/ui/custom-checkbox';
import { DifficultyChip } from '@/components/ui/pill';
import { PlatformLogo } from '@/lib/platforms/logos';
import { RecallStatusPill, type SolvedPreset } from './recall-status-pill';
import { YouTubeIcon } from './sheet-icons';
import type { SheetItemUserState } from '@/lib/sheets/server';
import type { NormalizedSheetItem } from '@/lib/sheets/types';

type SheetProblemRowProps = {
  item: NormalizedSheetItem;
  state?: SheetItemUserState;
  authenticated: boolean;
  onToggleDone: (item: NormalizedSheetItem, nextChecked: boolean) => void;
  onTrack: (item: NormalizedSheetItem, preset: SolvedPreset) => Promise<void>;
  onRevise: (
    item: NormalizedSheetItem,
    problemId: string,
    confidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED'
  ) => Promise<void>;
  onOpenDrawer: (item: NormalizedSheetItem) => void;
};

export const SheetProblemRow = memo(function SheetProblemRow({
  item,
  state,
  authenticated,
  onToggleDone,
  onTrack,
  onRevise,
  onOpenDrawer,
}: SheetProblemRowProps) {
  const isCompleted = Boolean(state?.completed);
  const hasNotes = Boolean(state?.notes && state.notes.trim().length > 0);
  const practiceUrl = item.links.practiceUrl || item.links.tufUrl || '#';

  return (
    <div
      className="group flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-[var(--table-border)] px-3 py-2 transition-colors duration-150 last:border-b-0 hover:bg-[var(--table-row-hover)] sm:flex-nowrap sm:px-4"
      style={{
        background: isCompleted ? 'color-mix(in srgb, var(--table-row-hover) 55%, transparent)' : undefined,
      }}
    >
      {/* Left: Checkbox + Title + Subtle Meta */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <CustomCheckbox
          checked={isCompleted}
          onChange={() => onToggleDone(item, !isCompleted)}
          title={`Mark ${item.title} as ${isCompleted ? 'incomplete' : 'completed'}`}
          size={16}
        />

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <a
            href={practiceUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-inline-link
            className="truncate text-[13.5px] font-medium transition-colors hover:underline"
            style={{
              color: isCompleted ? 'var(--text-muted)' : 'var(--text-strong)',
              textDecorationLine: isCompleted ? 'line-through' : undefined,
              textDecorationColor: isCompleted ? 'var(--text-faint)' : undefined,
            }}
            title={item.title}
          >
            {item.title}
          </a>

          {item.platform === 'LEETCODE' && item.problemNumber > 0 && item.problemNumber < 100000 && (
            <span className="hidden shrink-0 font-mono text-[11px] text-[var(--text-faint)] tabular-nums sm:inline">
              #{item.problemNumber}
            </span>
          )}

          {item.isPremiumOnSource && item.platform === 'TUF' && (
            <span
              className="hidden shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] sm:inline"
              style={{
                background: 'var(--filter-chip-bg)',
                border: '1px solid var(--table-border)',
              }}
              title="Interactive code runner on takeUforward requires TUF+"
            >
              TUF+
            </span>
          )}
        </div>
      </div>

      {/* Right: Difficulty + Resource Icons + Recall Status */}
      <div className="flex w-full shrink-0 items-center justify-between gap-2.5 pl-6.5 sm:w-auto sm:justify-end sm:pl-0">
        <div className="flex items-center gap-2">
          {item.kind === 'problem' && <DifficultyChip difficulty={item.difficulty} />}

          {/* Compact Resource Icon Rail */}
          <div className="flex items-center gap-1">
            {item.links.practiceUrl && (
              <a
                href={item.links.practiceUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-sheet-compact
                title={`Open on ${item.platform}`}
                aria-label={`Solve ${item.title} on ${item.platform}`}
                className="inline-flex size-7 items-center justify-center rounded-md border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)]"
              >
                <PlatformLogo platform={item.platform} size={15} />
              </a>
            )}

            {item.links.editorialUrl && (
              <a
                href={item.links.editorialUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-sheet-compact
                title="Read editorial / article"
                aria-label={`Read editorial for ${item.title}`}
                className="inline-flex size-7 items-center justify-center rounded-md border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)] hover:text-[var(--text-strong)]"
              >
                <BookOpen size={14} strokeWidth={1.75} />
              </a>
            )}

            {item.links.youtubeUrl && (
              <button
                type="button"
                data-sheet-compact
                onClick={() => onOpenDrawer(item)}
                title={
                  item.links.altYoutubeUrl
                    ? 'Watch walkthrough (Primary + Alternate)'
                    : 'Watch YouTube walkthrough'
                }
                aria-label={`Watch video walkthrough for ${item.title}`}
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-transparent text-[var(--text-muted)] transition-colors hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)] hover:text-[#ef4444]"
              >
                <YouTubeIcon size={15} />
              </button>
            )}

            <button
              type="button"
              data-sheet-compact
              onClick={() => onOpenDrawer(item)}
              title={hasNotes ? 'View or edit Recall notes' : 'Open details & notes'}
              aria-label={`Open details and notes for ${item.title}`}
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-transparent transition-colors hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)]"
              style={{
                color: hasNotes ? '#F7981E' : 'var(--text-muted)',
              }}
            >
              <StickyNote size={13.5} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <RecallStatusPill
          item={item}
          state={state}
          authenticated={authenticated}
          onTrack={onTrack}
          onRevise={onRevise}
          onOpenDetails={onOpenDrawer}
        />
      </div>
    </div>
  );
});
