'use client';

import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from '@/components/ui/accordion';
import { SheetProblemRow } from './sheet-row';
import { ScheduleSectionPopover } from './schedule-section-popover';
import type { SolvedPreset } from './recall-status-pill';
import type { SheetItemUserState } from '@/lib/sheets/server';
import type { NormalizedSection, NormalizedSheetItem, NormalizedSubSection } from '@/lib/sheets/types';

type SheetAccordionTreeProps = {
  sections: NormalizedSection[];
  openSectionIds: string[];
  onOpenSectionsChange: (ids: string[]) => void;
  userStateByKey: Record<string, SheetItemUserState>;
  authenticated: boolean;
  onToggleDone: (item: NormalizedSheetItem, nextChecked: boolean) => void;
  onTrack: (item: NormalizedSheetItem, preset: SolvedPreset) => Promise<void>;
  onRevise: (
    item: NormalizedSheetItem,
    problemId: string,
    confidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED'
  ) => Promise<void>;
  onOpenDrawer: (item: NormalizedSheetItem) => void;
  onScheduleSection: (
    sectionId: string,
    subSectionId: string | undefined,
    perDay: number,
    startMode: 'today' | 'in_3_days'
  ) => Promise<void>;
};

function countSectionStats(
  subSections: NormalizedSubSection[],
  userStateByKey: Record<string, SheetItemUserState>
) {
  let total = 0;
  let done = 0;
  let untrackedProblems = 0;

  for (const sub of subSections) {
    for (const item of sub.items) {
      total++;
      const state = userStateByKey[item.canonicalKey];
      if (state?.completed) done++;
      if (item.kind === 'problem' && !state?.tracked) untrackedProblems++;
    }
  }
  return { total, done, untrackedProblems };
}

function HairlineProgress({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

  return (
    <div className="flex items-center gap-2.5">
      <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-[var(--border)] sm:block">
        <div
          className="h-full rounded-full transition-[width] duration-200 ease-out"
          style={{
            width: `${pct}%`,
            background: pct === 100 ? 'var(--success)' : '#F7981E',
          }}
        />
      </div>
      <span className="min-w-12 text-right font-mono text-[11.5px] text-[var(--text-muted)] tabular-nums">
        {done}/{total}
      </span>
    </div>
  );
}

export function SheetAccordionTree({
  sections,
  openSectionIds,
  onOpenSectionsChange,
  userStateByKey,
  authenticated,
  onToggleDone,
  onTrack,
  onRevise,
  onOpenDrawer,
  onScheduleSection,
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
      className="flex flex-col gap-3"
    >
      {sections.map((section, secIndex) => {
        const { total, done, untrackedProblems } = countSectionStats(
          section.subSections,
          userStateByKey
        );
        const isFlat =
          section.subSections.length === 1 && section.subSections[0].title === '__flat__';

        return (
          <AccordionItem
            key={section.id}
            value={section.id}
            id={section.id}
            className="scroll-mt-24 overflow-hidden rounded-xl border border-[var(--table-border)] bg-[var(--daily-card-bg)] last:border-b"
            style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 220px' }}
          >
            <div className="flex items-center justify-between gap-2 bg-[var(--daily-header-bg)] pr-3 sm:pr-4">
              <AccordionTrigger className="flex-1 rounded-none px-4 py-3 text-[14px] font-semibold text-[var(--text-strong)] hover:no-underline">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-[11px] font-medium text-[var(--text-faint)] tabular-nums">
                    {String(secIndex + 1).padStart(2, '0')}
                  </span>
                  <span className="truncate">{section.title}</span>
                </div>
              </AccordionTrigger>

              <div className="flex shrink-0 items-center gap-2.5">
                {authenticated && untrackedProblems > 0 && (
                  <ScheduleSectionPopover
                    sectionTitle={section.title}
                    remainingCount={untrackedProblems}
                    onSchedule={(perDay, startMode) =>
                      onScheduleSection(section.id, undefined, perDay, startMode)
                    }
                  />
                )}
                <HairlineProgress done={done} total={total} />
              </div>
            </div>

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
                        onTrack={onTrack}
                        onRevise={onRevise}
                        onOpenDrawer={onOpenDrawer}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="px-2.5 py-2.5 sm:px-3.5">
                    <Accordion
                      multiple
                      defaultValue={section.subSections.slice(0, 1).map((s) => s.id)}
                      className="flex flex-col gap-2 border-l border-[var(--table-border)] pl-3 sm:pl-4"
                    >
                      {section.subSections.map((sub) => {
                        const subStats = countSectionStats([sub], userStateByKey);
                        return (
                          <AccordionItem
                            key={sub.id}
                            value={sub.id}
                            className="overflow-hidden rounded-lg border border-[var(--table-border)] bg-[var(--daily-section-bg)] last:border-b"
                          >
                            <div className="flex items-center justify-between gap-2 pr-3">
                              <AccordionTrigger className="flex-1 rounded-none px-3.5 py-2.5 text-[13px] font-medium text-[var(--text-normal)] hover:no-underline">
                                <span className="truncate">{sub.title}</span>
                              </AccordionTrigger>

                              <div className="flex shrink-0 items-center gap-2">
                                {authenticated && subStats.untrackedProblems > 0 && (
                                  <ScheduleSectionPopover
                                    sectionTitle={sub.title}
                                    remainingCount={subStats.untrackedProblems}
                                    onSchedule={(perDay, startMode) =>
                                      onScheduleSection(section.id, sub.id, perDay, startMode)
                                    }
                                  />
                                )}
                                <HairlineProgress done={subStats.done} total={subStats.total} />
                              </div>
                            </div>

                            <AccordionPanel className="border-t border-[var(--table-border)] bg-[var(--daily-card-bg)] pb-0">
                              {sub.items.map((item) => (
                                  <SheetProblemRow
                                    key={item.id}
                                    item={item}
                                    state={userStateByKey[item.canonicalKey]}
                                    authenticated={authenticated}
                                    onToggleDone={onToggleDone}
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
                  </div>
                )}
            </AccordionPanel>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}
