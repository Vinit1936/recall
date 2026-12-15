'use client';

import { memo } from 'react';
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from '@/components/ui/accordion';
import { SheetProblemRow } from './sheet-row';
import type { SheetItemUserState } from '@/lib/sheets/server';
import type { NormalizedSection, NormalizedSheetItem, NormalizedSubSection } from '@/lib/sheets/types';

type SheetAccordionTreeProps = {
  sections: NormalizedSection[];
  openSectionIds: string[];
  onOpenSectionsChange: (ids: string[]) => void;
  openSubSectionIds: string[];
  onOpenSubSectionsChange: (ids: string[]) => void;
  userStateByKey: Record<string, SheetItemUserState>;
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
  onSectionHover?: (index: number | null) => void;
  onSectionClick?: (index: number) => void;
};

export function trimSectionTitle(title: string): string {
  return title.replace(/\s*\[[^\]]*\]\s*$/, '').trim() || title;
}

function countSectionStats(
  subSections: NormalizedSubSection[],
  userStateByKey: Record<string, SheetItemUserState>
) {
  let total = 0;
  let done = 0;

  for (const sub of subSections) {
    for (const item of sub.items) {
      total++;
      const state = userStateByKey[item.canonicalKey];
      if (state?.completed) done++;
    }
  }
  return { total, done };
}

function HairlineProgress({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <div className="hidden h-1 w-20 overflow-hidden rounded-full bg-[var(--border)] sm:block">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            width: `${pct}%`,
            background: pct === 100 ? 'var(--success)' : '#F7981E',
          }}
        />
      </div>
      <span className="min-w-11 text-right font-mono text-[11.5px] text-[var(--text-muted)] tabular-nums">
        {done}/{total}
      </span>
    </div>
  );
}

export const SheetAccordionTree = memo(function SheetAccordionTree({
  sections,
  openSectionIds,
  onOpenSectionsChange,
  openSubSectionIds,
  onOpenSubSectionsChange,
  userStateByKey,
  authenticated,
  onToggleDone,
  onToggleBookmark,
  onTrack,
  onRevise,
  onOpenDrawer,
  onSectionHover,
  onSectionClick,
}: SheetAccordionTreeProps) {
  if (sections.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-6 py-12 text-center">
        <p className="text-sm font-medium text-[var(--text-strong)]">
          No problems match these filters
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Try clearing your search query or switching difficulty/status filters.
        </p>
      </div>
    );
  }

  return (
    <Accordion
      multiple
      value={openSectionIds}
      onValueChange={(vals) => onOpenSectionsChange(vals as string[])}
      onMouseLeave={() => onSectionHover?.(null)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          onSectionHover?.(null);
        }
      }}
      className="flex flex-col gap-3"
    >
      {sections.map((section, sectionIndex) => {
        const { total, done } = countSectionStats(section.subSections, userStateByKey);
        const isFlat =
          section.subSections.length === 1 && section.subSections[0].title === '__flat__';
        const displayTitle = trimSectionTitle(section.title);

        return (
          <AccordionItem
            key={section.id}
            value={section.id}
            id={section.id}
            onMouseEnter={() => onSectionHover?.(sectionIndex)}
            className="scroll-mt-24 overflow-hidden rounded-xl border border-[var(--table-border)] bg-[var(--daily-card-bg)] transition-colors duration-200 last:border-b"
          >
            <AccordionTrigger
              onFocus={() => onSectionHover?.(sectionIndex)}
              onClick={() => onSectionClick?.(sectionIndex)}
              className="w-full rounded-none bg-[var(--daily-header-bg)] px-4 py-3 text-[14px] font-semibold text-[var(--text-strong)] transition-colors duration-150 hover:bg-[var(--table-row-hover)]/60 hover:no-underline"
            >
              <div className="flex min-w-0 flex-1 items-center justify-between gap-4">
                <span className="truncate">{displayTitle}</span>
                <HairlineProgress done={done} total={total} />
              </div>
            </AccordionTrigger>

            <AccordionPanel className="border-t border-[var(--table-border)] pb-0">
              {isFlat ? (
                <div>
                  {section.subSections[0].items.map((item) => (
                    <SheetProblemRow
                      key={item.id}
                      item={item}
                      state={userStateByKey[item.canonicalKey]}
                      authenticated={authenticated}
                      onToggleDone={onToggleDone}
                      onToggleBookmark={onToggleBookmark}
                      onTrack={onTrack}
                      onRevise={onRevise}
                      onOpenDrawer={onOpenDrawer}
                    />
                  ))}
                </div>
              ) : (
                <Accordion
                  multiple
                  value={openSubSectionIds}
                  onValueChange={(vals) => onOpenSubSectionsChange(vals as string[])}
                  className="divide-y divide-[var(--table-border)]"
                >
                  {section.subSections.map((sub) => {
                    const subStats = countSectionStats([sub], userStateByKey);
                    const subTitle = trimSectionTitle(sub.title);
                    return (
                      <AccordionItem
                        key={sub.id}
                        value={sub.id}
                        className="border-b-0 bg-[var(--daily-card-bg)]"
                      >
                        <AccordionTrigger className="w-full rounded-none bg-[var(--daily-section-bg)]/55 px-4 py-2.5 text-[12.5px] font-medium text-[var(--text-dim)] transition-colors duration-150 hover:bg-[var(--daily-section-bg)] hover:text-[var(--text-strong)] hover:no-underline">
                          <div className="flex min-w-0 flex-1 items-center justify-between gap-4">
                            <span className="truncate">{subTitle}</span>
                            <HairlineProgress done={subStats.done} total={subStats.total} />
                          </div>
                        </AccordionTrigger>

                        <AccordionPanel className="border-t border-[var(--table-border)] bg-[var(--daily-card-bg)] pb-0">
                          {sub.items.map((item) => (
                            <SheetProblemRow
                              key={item.id}
                              item={item}
                              state={userStateByKey[item.canonicalKey]}
                              authenticated={authenticated}
                              onToggleDone={onToggleDone}
                              onToggleBookmark={onToggleBookmark}
                              onTrack={onTrack}
                              onRevise={onRevise}
                              onOpenDrawer={onOpenDrawer}
                            />
                          ))}
                        </AccordionPanel>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              )}
            </AccordionPanel>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
});
