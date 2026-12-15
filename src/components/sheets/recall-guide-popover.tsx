'use client';

import { Info, CheckCircle2, Layers, RotateCcw, Sparkles } from 'lucide-react';
import { Popover, PopoverPopup, PopoverTrigger } from '@/components/ui/popover';

type RecallGuidePopoverProps = {
  triggerLabel?: string;
  triggerClassName?: string;
  ariaLabel?: string;
};

export function RecallGuidePopover({
  triggerLabel,
  triggerClassName,
  ariaLabel = 'How Auto-track and Recall spaced repetition work',
}: RecallGuidePopoverProps) {
  return (
    <Popover>
      <PopoverTrigger
        data-sheet-compact
        aria-label={ariaLabel}
        title={ariaLabel}
        className={
          triggerClassName ??
          'inline-flex h-full cursor-pointer items-center justify-center gap-1.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-strong)]'
        }
      >
        <Info size={13} />
        {triggerLabel && <span>{triggerLabel}</span>}
      </PopoverTrigger>

      <PopoverPopup side="bottom" align="end" className="w-80 p-4 sm:w-[360px]">
        <div className="flex flex-col gap-3.5 text-xs">
          {/* What Auto-track does */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-strong)]">
              <CheckCircle2 size={13.5} className="text-[#F7981E]" />
              <span>What Auto-track does</span>
            </div>
            <p className="leading-relaxed text-[var(--text-muted)]">
              Controls what happens when you tick a problem checkbox:
            </p>
            <div className="flex flex-col gap-1 rounded-lg border border-[var(--table-border)] bg-[var(--daily-section-bg)] px-2.5 py-2 text-[11.5px] leading-relaxed text-[var(--text-dim)]">
              <div>
                <span className="font-medium text-[var(--text-strong)]">Off (default):</span>{' '}
                Only marks completion on the sheet. Click{' '}
                <span className="font-mono text-[11px] text-[var(--text-strong)]">+ Track</span>{' '}
                separately to add a problem to Recall.
              </div>
              <div>
                <span className="font-medium text-[#F7981E]">On:</span> Ticking a coding problem
                automatically adds it to Recall and schedules your first review in 3 days (theory items are skipped).
              </div>
            </div>
          </div>

          <div className="h-px bg-[var(--table-border)]" />

          {/* Detailed Recall explanation for sheet-only visitors */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-strong)]">
              <RotateCcw size={13.5} className="text-[#F7981E]" />
              <span>How Recall works</span>
            </div>
            <p className="leading-relaxed text-[var(--text-muted)]">
              Solving a sheet once isn&apos;t enough—patterns fade fast before interviews. Recall turns problems you track into a focused daily review queue using a{' '}
              <span className="font-mono text-[var(--text-strong)]">3d → 7d → 14d → 30d</span>{' '}
              spaced-repetition ladder.
            </p>

            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2 py-1.5">
                <div className="font-medium text-[#34d399]">Clean</div>
                <div className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">Advance step</div>
              </div>
              <div className="rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2 py-1.5">
                <div className="font-medium text-[#fbbf24]">Shaky</div>
                <div className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">Repeat step</div>
              </div>
              <div className="rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2 py-1.5">
                <div className="font-medium text-[#f87171]">Struggled</div>
                <div className="mt-0.5 text-[10.5px] text-[var(--text-muted)]">Reset to 3d</div>
              </div>
            </div>

            <div className="flex flex-col gap-1 pt-0.5 text-[11.5px] text-[var(--text-dim)]">
              <div className="flex items-center gap-1.5">
                <Sparkles size={12} className="shrink-0 text-[#34d399]" />
                <span>Clear all 4 steps cleanly to graduate as Mastered.</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Layers size={12} className="shrink-0 text-[var(--text-muted)]" />
                <span>Progress &amp; notes automatically sync across every sheet here.</span>
              </div>
            </div>
          </div>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
