'use client';

import { ArrowRight, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import { SheetRoadmapIcon } from '@/components/ui/sheet-roadmap-icon';
import { Popover, PopoverPopup, PopoverTrigger } from '@/components/ui/popover';

type RecallGuidePopoverProps = {
  triggerLabel?: string;
  triggerClassName?: string;
  ariaLabel?: string;
};

const INTERVALS = ['3d', '7d', '14d', '30d'] as const;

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

      <PopoverPopup side="bottom" align="end" className="w-[340px] p-0 sm:w-[420px]">
        <div className="flex flex-col text-left text-xs">
          {/* Section 1: Auto-track */}
          <div className="flex flex-col gap-2.5 p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-[rgba(247,152,30,0.14)] text-[#F7981E]">
                <CheckCircle2 size={13} />
              </span>
              <span className="text-[13px] font-semibold tracking-tight text-[var(--text-strong)]">
                What Auto-track does
              </span>
            </div>

            <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
              Decides if ticking a checkbox also schedules the problem for future revision:
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 rounded-lg border border-[var(--table-border)] bg-[var(--daily-section-bg)] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-[var(--text-strong)]">
                    Off
                  </span>
                  <span className="rounded bg-[var(--filter-chip-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                    Default
                  </span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-[var(--text-dim)]">
                  Simply checks off the problem here. Use{' '}
                  <span className="font-medium text-[var(--text-strong)]">+ Track</span> on any
                  row when you want to revise it later.
                </p>
              </div>

              <div
                className="flex flex-col gap-1.5 rounded-lg border p-2.5"
                style={{
                  background: 'rgba(247, 152, 30, 0.06)',
                  borderColor: 'rgba(247, 152, 30, 0.25)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-[#F7981E]">On</span>
                  <span className="rounded bg-[rgba(247,152,30,0.14)] px-1.5 py-0.5 text-[10px] font-medium text-[#F7981E]">
                    Auto
                  </span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-[var(--text-dim)]">
                  Checking off a coding problem automatically adds it to Recall and sets your
                  first revision in <span className="font-medium text-[var(--text-strong)]">3 days</span>.
                </p>
              </div>
            </div>
          </div>

          <div className="h-px bg-[var(--table-border)]" />

          {/* Section 2: How Recall works */}
          <div className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-[rgba(247,152,30,0.14)] text-[#F7981E]">
                <RotateCcw size={13} />
              </span>
              <span className="text-[13px] font-semibold tracking-tight text-[var(--text-strong)]">
                Why &amp; how Recall works
              </span>
            </div>

            <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">
              Solving a problem once isn&apos;t enough—patterns fade quickly before interviews.
              Any problem you track shows up in <span className="font-medium text-[var(--text-strong)]">Daily Reviews</span> right
              before you forget it, spacing out each revision automatically:
            </p>

            {/* Clean non-wrapping interval timeline */}
            <div className="flex flex-wrap items-center justify-between gap-1 rounded-lg border border-[var(--table-border)] bg-[var(--daily-section-bg)] px-3 py-2 font-mono text-[11px]">
              {INTERVALS.map((step) => (
                <span key={step} className="inline-flex items-center gap-1.5">
                  <span className="rounded bg-[var(--daily-card-bg)] px-1.5 py-0.5 font-semibold text-[var(--text-strong)]">
                    {step}
                  </span>
                  <ArrowRight size={10} className="text-[var(--text-faint)]" />
                </span>
              ))}
              <span className="font-sans text-[11px] font-semibold text-[#34d399]">
                Mastered
              </span>
            </div>

            {/* Confidence ratings */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                When you re-solve a problem, rate how it went:
              </span>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-[var(--table-border)] bg-[var(--daily-card-bg)] p-2">
                  <div className="text-[11.5px] font-semibold text-[#34d399]">Clean</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                    Easy recall — moves to next interval
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--table-border)] bg-[var(--daily-card-bg)] p-2">
                  <div className="text-[11.5px] font-semibold text-[#fbbf24]">Shaky</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                    Needed hints — repeats current step
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--table-border)] bg-[var(--daily-card-bg)] p-2">
                  <div className="text-[11.5px] font-semibold text-[#f87171]">Struggled</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                    Got stuck — restarts at 3 days
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Strip */}
          <div className="flex items-start gap-2 rounded-b-xl border-t border-[var(--table-border)] bg-[var(--daily-section-bg)] px-4 py-2.5 text-[11.5px] leading-relaxed text-[var(--text-dim)]">
            <SheetRoadmapIcon
              size={14}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-[var(--text-muted)]"
            />
            <span>
              Theory items stay sheet-only. Checkmarks, notes, and revision status stay synced
              automatically across all sheets.
            </span>
          </div>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
