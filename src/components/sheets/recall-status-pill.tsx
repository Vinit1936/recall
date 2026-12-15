'use client';

import { useState } from 'react';
import { Check, CheckCircle2, Clock, Plus, RotateCcw } from 'lucide-react';
import { Popover, PopoverPopup, PopoverTrigger } from '@/components/ui/popover';
import { getConfidenceIntervalPreviews } from '@/lib/scheduling';
import type { SheetItemUserState } from '@/lib/sheets/server';
import type { NormalizedSheetItem } from '@/lib/sheets/types';

type Confidence = 'CLEAN' | 'SHAKY' | 'STRUGGLED';

type RecallStatusPillProps = {
  item: NormalizedSheetItem;
  state?: SheetItemUserState;
  authenticated: boolean;
  onTrack: (item: NormalizedSheetItem) => Promise<void>;
  onRevise: (item: NormalizedSheetItem, problemId: string, confidence: Confidence) => Promise<void>;
  onOpenDetails: (item: NormalizedSheetItem) => void;
};

function formatUpcomingLabel(state: SheetItemUserState): string {
  if (!state.nextRevisionAt) return 'Tracked';
  const due = new Date(state.nextRevisionAt);
  const now = new Date();
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const todayDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((dueDay.getTime() - todayDay.getTime()) / 86_400_000);
  if (diffDays <= 0) return 'Due today';
  if (diffDays === 1) return 'Tomorrow';
  return `In ${diffDays}d`;
}

export function RecallStatusPill({
  item,
  state,
  authenticated,
  onTrack,
  onRevise,
  onOpenDetails,
}: RecallStatusPillProps) {
  const [busy, setBusy] = useState(false);
  const [reviseOpen, setReviseOpen] = useState(false);

  if (item.kind === 'learning') {
    return (
      <span
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium"
        style={{
          color: 'var(--text-muted)',
          background: 'var(--filter-chip-bg)',
          border: '1px solid var(--table-border)',
        }}
      >
        {state?.completed ? (
          <>
            <Check size={11} className="text-[var(--success)]" />
            Read
          </>
        ) : (
          'Theory'
        )}
      </span>
    );
  }

  // Not tracked yet -> single direct + Track button (adds straight to Recall list)
  if (!state?.tracked) {
    const handleQuickTrack = async () => {
      setBusy(true);
      try {
        await onTrack(item);
      } finally {
        setBusy(false);
      }
    };

    return (
      <button
        type="button"
        data-sheet-compact
        disabled={busy}
        onClick={handleQuickTrack}
        title={
          authenticated
            ? 'Add to your Recall problem list'
            : 'Sign in to add problems to your Recall list'
        }
        className="inline-flex h-6.5 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2.5 text-[11.5px] font-medium text-[var(--text-dim)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)] disabled:opacity-50"
      >
        <Plus size={12} />
        <span>{busy ? 'Adding...' : 'Track'}</span>
      </button>
    );
  }

  // Mastered
  if (state.status === 'MASTERED') {
    return (
      <button
        type="button"
        data-sheet-compact
        onClick={() => onOpenDetails(item)}
        title="Mastered in Recall — click to view details or notes"
        className="inline-flex h-6.5 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition-opacity hover:opacity-85"
        style={{
          background: 'rgba(16, 185, 129, 0.12)',
          border: '1px solid rgba(16, 185, 129, 0.28)',
          color: '#34d399',
        }}
      >
        <CheckCircle2 size={11.5} />
        <span>Mastered</span>
      </button>
    );
  }

  // Due Today or Overdue -> clickable inline confidence quick-rate popover
  if (state.isDue && state.problemId) {
    const step = Math.min(3, Math.max(0, state.currentStep ?? 0));
    const previews = getConfidenceIntervalPreviews(step);
    const label = state.overdueDays > 0 ? `${state.overdueDays}d overdue` : 'Due today';

    const handleRate = async (conf: Confidence) => {
      if (!state.problemId) return;
      setReviseOpen(false);
      setBusy(true);
      try {
        await onRevise(item, state.problemId, conf);
      } finally {
        setBusy(false);
      }
    };

    return (
      <Popover open={reviseOpen} onOpenChange={setReviseOpen}>
        <PopoverTrigger
          data-sheet-compact
          disabled={busy}
          className="inline-flex h-6.5 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 font-mono text-[11px] font-medium tabular-nums transition-opacity hover:opacity-90 disabled:opacity-50"
          style={
            state.overdueDays > 0
              ? {
                  background: 'rgba(248, 113, 113, 0.13)',
                  border: '1px solid rgba(248, 113, 113, 0.32)',
                  color: '#f87171',
                }
              : {
                  background: 'rgba(247, 152, 30, 0.13)',
                  border: '1px solid rgba(247, 152, 30, 0.32)',
                  color: '#F7981E',
                }
          }
        >
          <RotateCcw size={10.5} />
          <span>{busy ? 'Saving' : label}</span>
        </PopoverTrigger>
        <PopoverPopup side="bottom" align="end" className="w-64 p-2">
          <div className="mb-1.5 flex items-center justify-between px-1.5">
            <span className="text-[11.5px] font-medium text-[var(--text-strong)]">
              Log Recall Review
            </span>
            <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
              Step {step + 1}/4
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleRate('CLEAN')}
              className="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-[rgba(16,185,129,0.12)]"
            >
              <span className="font-medium text-[#34d399]">Clean</span>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {previews.CLEAN.short}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleRate('SHAKY')}
              className="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-[rgba(245,158,11,0.12)]"
            >
              <span className="font-medium text-[#fbbf24]">Shaky</span>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {previews.SHAKY.short}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleRate('STRUGGLED')}
              className="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-[rgba(248,113,113,0.12)]"
            >
              <span className="font-medium text-[#f87171]">Struggled</span>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {previews.STRUGGLED.short}
              </span>
            </button>
          </div>
        </PopoverPopup>
      </Popover>
    );
  }

  // Active & Scheduled in future
  return (
    <button
      type="button"
      data-sheet-compact
      onClick={() => onOpenDetails(item)}
      title={`Step ${(state.currentStep ?? 0) + 1}/4 · Next review ${formatUpcomingLabel(state)}`}
      className="inline-flex h-6.5 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 font-mono text-[11px] font-medium tabular-nums transition-colors hover:border-[var(--text-faint)]"
      style={{
        background: 'var(--filter-chip-bg)',
        border: '1px solid var(--table-border)',
        color: 'var(--text-dim)',
      }}
    >
      <Clock size={10.5} className="text-[var(--text-muted)]" />
      <span>{formatUpcomingLabel(state)}</span>
    </button>
  );
}
