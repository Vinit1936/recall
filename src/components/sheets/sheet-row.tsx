'use client';

import { memo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BookOpen, Bookmark, NotebookPen } from 'lucide-react';
import {
  TASK_FLICK,
  TASK_NUDGE_TRANSITION,
  TASK_STRIKE_STYLE,
  TASK_STRIKE_TRANSITION,
  TaskCheckbox,
  useTaskCheckStage,
} from '@/components/ui/task-list';
import { PlatformLogo } from '@/lib/platforms/logos';
import { RecallStatusPill } from './recall-status-pill';
import { resolveResourcePlatform, YouTubeIcon } from './sheet-icons';
import type { SheetItemUserState } from '@/lib/sheets/server';
import type { NormalizedSheetItem } from '@/lib/sheets/types';

type SheetProblemRowProps = {
  item: NormalizedSheetItem;
  state?: SheetItemUserState;
  authenticated: boolean;
  onToggleDone: (item: NormalizedSheetItem, nextChecked: boolean) => void;
  onToggleBookmark: (item: NormalizedSheetItem, nextBookmarked: boolean) => void;
  onTrack: (item: NormalizedSheetItem) => Promise<void>;
  onRevise: (
    item: NormalizedSheetItem,
    problemId: string,
    confidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED'
  ) => Promise<void>;
  onOpenDrawer: (item: NormalizedSheetItem) => void;
};

const MINI_DIFF: Record<
  string,
  { label: string; colorVar: string; bgVar: string }
> = {
  EASY: { label: 'Easy', colorVar: 'var(--easy-text)', bgVar: 'var(--easy-bg)' },
  MEDIUM: { label: 'Med', colorVar: 'var(--medium-text)', bgVar: 'var(--medium-bg)' },
  HARD: { label: 'Hard', colorVar: 'var(--hard-text)', bgVar: 'var(--hard-bg)' },
};

export const SheetProblemRow = memo(function SheetProblemRow({
  item,
  state,
  authenticated,
  onToggleDone,
  onToggleBookmark,
  onTrack,
  onRevise,
  onOpenDrawer,
}: SheetProblemRowProps) {
  const reducedMotion = useReducedMotion() ?? false;
  const isCompleted = Boolean(state?.completed);
  const isBookmarked = Boolean(state?.bookmarked);
  const { filled, struck, nudging, onDrawn, onStruck, onFlicked } =
    useTaskCheckStage(isCompleted);
  const hasNotes = Boolean(state?.notes && state.notes.trim().length > 0);
  const practiceUrl = item.links.practiceUrl || item.links.tufUrl || '#';
  const resolvedPlatform = resolveResourcePlatform(item.platform, item.links.practiceUrl);
  const diffMeta = item.kind === 'problem' ? MINI_DIFF[item.difficulty] : undefined;

  return (
    <div
      className="group flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-[var(--table-border)] px-3 py-2 transition-colors duration-200 last:border-b-0 hover:bg-[var(--table-row-hover)] sm:flex-nowrap sm:px-4"
      style={{
        background: struck ? 'color-mix(in srgb, var(--table-row-hover) 50%, transparent)' : undefined,
      }}
    >
      {/* Left: RareUI TaskList Checkmark + Title + Minimal Difficulty Tag + Subtle Meta */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <TaskCheckbox
          checked={isCompleted}
          filled={filled}
          onDrawn={onDrawn}
          onChange={() => onToggleDone(item, !isCompleted)}
          title={`Mark ${item.title} as ${isCompleted ? 'incomplete' : 'completed'}`}
          size={20}
          accent="#F7981E"
        />

        <motion.div
          animate={{ x: nudging ? TASK_FLICK : 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : nudging
                ? TASK_NUDGE_TRANSITION
                : { duration: 0 }
          }
          onAnimationComplete={onFlicked}
          className="flex min-w-0 flex-1 items-center gap-2"
        >
          <a
            href={practiceUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-inline-link
            className="truncate text-[13.5px] font-medium transition-colors duration-300 hover:underline"
            style={{
              color: struck ? 'var(--text-muted)' : 'var(--text-strong)',
            }}
            title={item.title}
          >
            <motion.span
              style={TASK_STRIKE_STYLE}
              initial={false}
              animate={{ backgroundSize: `${struck ? 100 : 0}% 1.5px` }}
              transition={reducedMotion ? { duration: 0 } : TASK_STRIKE_TRANSITION}
              onAnimationComplete={onStruck}
            >
              {item.title}
            </motion.span>
          </a>

          {diffMeta && (
            <span
              className="inline-flex shrink-0 items-center rounded px-1.5 py-[2px] text-[10px] font-medium leading-none tracking-tight opacity-85"
              style={{
                color: diffMeta.colorVar,
                background: diffMeta.bgVar,
              }}
            >
              {diffMeta.label}
            </span>
          )}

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
        </motion.div>
      </div>

      {/* Right: Fixed-Column Resource Rail (YouTube | Platform | Editorial | Notes | Bookmark | Recall) */}
      <div className="flex w-full shrink-0 items-center justify-end gap-1.5 pl-7 sm:w-auto sm:pl-0">
        <div className="grid grid-cols-5 items-center gap-0.5">
          {item.links.youtubeUrl ? (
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
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-transparent opacity-90 transition-all hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)] hover:opacity-100"
            >
              <YouTubeIcon size={15} />
            </button>
          ) : (
            <span aria-hidden className="size-7" />
          )}

          {item.links.practiceUrl ? (
            <a
              href={item.links.practiceUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-sheet-compact
              title={`Practice on ${resolvedPlatform}`}
              aria-label={`Solve ${item.title} on ${resolvedPlatform}`}
              className="inline-flex size-7 items-center justify-center rounded-md border border-transparent transition-colors hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)]"
            >
              <PlatformLogo platform={resolvedPlatform} size={15} borderRadius={3} />
            </a>
          ) : (
            <span aria-hidden className="size-7" />
          )}

          {item.links.editorialUrl ? (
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
          ) : (
            <span aria-hidden className="size-7" />
          )}

          <button
            type="button"
            data-sheet-compact
            onClick={() => onOpenDrawer(item)}
            title={hasNotes ? 'View or edit Recall notes' : 'Open details & notes'}
            aria-label={`Open details and notes for ${item.title}`}
            className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-transparent transition-all hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)] ${
              hasNotes ? 'opacity-100' : 'opacity-65 group-hover:opacity-100'
            }`}
            style={{
              color: hasNotes ? '#F7981E' : 'var(--text-muted)',
            }}
          >
            <NotebookPen size={14} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            data-sheet-compact
            onClick={() => onToggleBookmark(item, !isBookmarked)}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark problem'}
            aria-label={isBookmarked ? `Remove bookmark for ${item.title}` : `Bookmark ${item.title}`}
            aria-pressed={isBookmarked}
            className={`inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-transparent transition-all active:scale-90 hover:border-[var(--table-border)] hover:bg-[var(--daily-card-bg)] ${
              isBookmarked ? 'opacity-100' : 'opacity-65 group-hover:opacity-100'
            }`}
            style={{
              color: isBookmarked ? '#F7981E' : 'var(--text-muted)',
            }}
          >
            <Bookmark size={14} strokeWidth={1.75} className={isBookmarked ? 'fill-current' : undefined} />
          </button>
        </div>

        <div className="flex w-[112px] shrink-0 justify-end">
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
    </div>
  );
});
