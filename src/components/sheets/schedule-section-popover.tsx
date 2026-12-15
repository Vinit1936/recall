'use client';

import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { Popover, PopoverPopup, PopoverTrigger } from '@/components/ui/popover';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { Button } from '@/components/ui/button';

type ScheduleSectionPopoverProps = {
  sectionTitle: string;
  remainingCount: number;
  onSchedule: (perDay: number, startMode: 'today' | 'in_3_days') => Promise<void>;
};

const PACE_OPTIONS = [2, 3, 5, 10] as const;

export function ScheduleSectionPopover({
  sectionTitle,
  remainingCount,
  onSchedule,
}: ScheduleSectionPopoverProps) {
  const [open, setOpen] = useState(false);
  const [perDay, setPerDay] = useState<number>(3);
  const [startMode, setStartMode] = useState<'today' | 'in_3_days'>('today');
  const [submitting, setSubmitting] = useState(false);

  if (remainingCount <= 0) return null;

  const daysSpanned = Math.ceil(remainingCount / perDay);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onSchedule(perDay, startMode);
      setOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        data-sheet-compact
        onClick={(e) => e.stopPropagation()}
        className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2 text-[11px] font-medium text-[var(--text-dim)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)]"
        title={`Stagger-schedule ${remainingCount} untracked problems from ${sectionTitle}`}
      >
        <CalendarPlus size={11.5} />
        <span className="hidden sm:inline">Schedule {remainingCount}</span>
        <span className="sm:hidden">{remainingCount}</span>
      </PopoverTrigger>

      <PopoverPopup
        side="bottom"
        align="end"
        className="w-72 p-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-strong)]">
              Schedule {sectionTitle}
            </p>
            <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
              Stagger <span className="font-mono tabular-nums">{remainingCount}</span> untracked
              problems so your daily queue stays calm.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Problems per day
            </span>
            <SegmentedControl size="sm" className="w-full justify-between">
              {PACE_OPTIONS.map((n) => (
                <SegmentedControlItem
                  key={n}
                  data-checked={perDay === n ? '' : undefined}
                  onClick={() => setPerDay(n)}
                  className="flex-1 font-mono text-xs tabular-nums"
                >
                  {n}/day
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              First review starts
            </span>
            <SegmentedControl size="sm" className="w-full">
              <SegmentedControlItem
                data-checked={startMode === 'today' ? '' : undefined}
                onClick={() => setStartMode('today')}
                className="flex-1 text-xs"
              >
                Today
              </SegmentedControlItem>
              <SegmentedControlItem
                data-checked={startMode === 'in_3_days' ? '' : undefined}
                onClick={() => setStartMode('in_3_days')}
                className="flex-1 text-xs"
              >
                In 3 days
              </SegmentedControlItem>
            </SegmentedControl>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--table-border)] pt-2.5">
            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              ~{daysSpanned} {daysSpanned === 1 ? 'day' : 'days'} span
            </span>
            <Button
              size="sm"
              disabled={submitting}
              onClick={handleConfirm}
              className="h-7 px-3 text-xs"
            >
              {submitting ? 'Scheduling...' : `Track ${remainingCount}`}
            </Button>
          </div>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
