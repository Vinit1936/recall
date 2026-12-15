'use client';

import { useState } from 'react';
import { Building2, Check, ExternalLink, FileText, Plus, RotateCcw, Save } from 'lucide-react';
import { resolveResourcePlatform, YouTubeIcon } from './sheet-icons';
import {
  Sheet,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SheetPopup,
  SheetTitle,
} from '@/components/ui/sheet';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { DifficultyChip } from '@/components/ui/pill';
import { Button } from '@/components/ui/button';
import { PlatformLogo } from '@/lib/platforms/logos';
import { toYouTubeEmbedUrl } from '@/lib/sheets/parser.mjs';
import { getConfidenceIntervalPreviews, LADDER_DAYS } from '@/lib/scheduling';
import type { SheetItemUserState } from '@/lib/sheets/server';
import type { NormalizedSheetItem } from '@/lib/sheets/types';

type VideoNotesDrawerProps = {
  item: NormalizedSheetItem | null;
  state?: SheetItemUserState;
  authenticated: boolean;
  onClose: () => void;
  onTrack: (item: NormalizedSheetItem, preset: 'today' | '3d_ago' | '7d_ago') => Promise<void>;
  onRevise: (
    item: NormalizedSheetItem,
    problemId: string,
    confidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED'
  ) => Promise<void>;
  onSaveNotes: (problemId: string, notes: string) => Promise<void>;
};

type VideoNotesDrawerBodyProps = {
  item: NormalizedSheetItem;
  state?: SheetItemUserState;
  authenticated: boolean;
  onClose: () => void;
  onTrack: (item: NormalizedSheetItem, preset: 'today' | '3d_ago' | '7d_ago') => Promise<void>;
  onRevise: (
    item: NormalizedSheetItem,
    problemId: string,
    confidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED'
  ) => Promise<void>;
  onSaveNotes: (problemId: string, notes: string) => Promise<void>;
};

export function VideoNotesDrawer({
  item,
  state,
  authenticated,
  onClose,
  onTrack,
  onRevise,
  onSaveNotes,
}: VideoNotesDrawerProps) {
  return (
    <Sheet open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <SheetPopup side="right" variant="inset" className="sm:max-w-xl">
        {item && (
          <VideoNotesDrawerBody
            key={`${item.id}:${state?.notes ?? ''}`}
            item={item}
            state={state}
            authenticated={authenticated}
            onClose={onClose}
            onTrack={onTrack}
            onRevise={onRevise}
            onSaveNotes={onSaveNotes}
          />
        )}
      </SheetPopup>
    </Sheet>
  );
}

function VideoNotesDrawerBody({
  item,
  state,
  authenticated,
  onClose,
  onTrack,
  onRevise,
  onSaveNotes,
}: VideoNotesDrawerBodyProps) {
  const existingNotes = state?.notes ?? '';
  const [videoTab, setVideoTab] = useState<'primary' | 'alt'>('primary');
  const [draftNotes, setDraftNotes] = useState(existingNotes);
  const [savingNotes, setSavingNotes] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const activeYoutubeUrl =
    videoTab === 'alt' && item.links.altYoutubeUrl
      ? item.links.altYoutubeUrl
      : item.links.youtubeUrl ?? null;

  const embedUrl = activeYoutubeUrl ? toYouTubeEmbedUrl(activeYoutubeUrl) : null;
  const hasNotesChanges = draftNotes !== existingNotes;

  const handleSaveNotes = async () => {
    if (!state?.problemId || !hasNotesChanges) return;
    setSavingNotes(true);
    try {
      await onSaveNotes(state.problemId, draftNotes);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSavingNotes(false);
    }
  };

  const step = Math.min(3, Math.max(0, state?.currentStep ?? 0));
  const previews = getConfidenceIntervalPreviews(step);

  return (
    <>
            <SheetHeader className="border-b border-[var(--table-border)] pb-4 pr-10">
              <div className="flex items-center gap-2">
                <PlatformLogo platform={resolveResourcePlatform(item.platform, item.links.practiceUrl)} size={18} />
                {item.platform === 'LEETCODE' && item.problemNumber > 0 && item.problemNumber < 100000 && (
                  <span className="font-mono text-xs text-[var(--text-muted)]">
                    #{item.problemNumber}
                  </span>
                )}
                <DifficultyChip difficulty={item.difficulty} />
                <span className="rounded-md border border-[var(--table-border)] bg-[var(--filter-chip-bg)] px-2 py-0.5 text-[11px] text-[var(--text-dim)]">
                  {item.topic}
                </span>
              </div>

              <SheetTitle className="mt-1 text-base font-semibold leading-snug text-[var(--text-strong)]">
                {item.title}
              </SheetTitle>

              <SheetDescription className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                {item.links.practiceUrl && (
                  <a
                    href={item.links.practiceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2 py-1 text-[11.5px] font-medium text-[var(--text-normal)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)]"
                  >
                    <span>Practice</span>
                    <ExternalLink size={11} />
                  </a>
                )}
                {item.links.editorialUrl && (
                  <a
                    href={item.links.editorialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2 py-1 text-[11.5px] font-medium text-[var(--text-normal)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)]"
                  >
                    <FileText size={11.5} />
                    <span>Editorial</span>
                  </a>
                )}
                {item.links.tufUrl && item.links.tufUrl !== item.links.practiceUrl && (
                  <a
                    href={item.links.tufUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2 py-1 text-[11.5px] font-medium text-[var(--text-normal)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)]"
                  >
                    <span>TUF Practice</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </SheetDescription>
            </SheetHeader>

            <SheetPanel className="flex flex-col gap-5 py-4">
              {/* Video Walkthrough Section */}
              {embedUrl ? (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-dim)]">
                      <YouTubeIcon size={15} />
                      Walkthrough Video
                    </span>
                    {item.links.altYoutubeUrl && (
                      <SegmentedControl size="sm">
                        <SegmentedControlItem
                          data-checked={videoTab === 'primary' ? '' : undefined}
                          onClick={() => setVideoTab('primary')}
                          className="text-[11px]"
                        >
                          Primary
                        </SegmentedControlItem>
                        <SegmentedControlItem
                          data-checked={videoTab === 'alt' ? '' : undefined}
                          onClick={() => setVideoTab('alt')}
                          className="text-[11px]"
                        >
                          Alternate
                        </SegmentedControlItem>
                      </SegmentedControl>
                    )}
                  </div>
                  <div className="aspect-video w-full overflow-hidden rounded-xl border border-[var(--table-border)] bg-black">
                    <iframe
                      key={embedUrl}
                      src={embedUrl}
                      title={`${item.title} walkthrough`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      loading="lazy"
                      className="size-full border-0"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--table-border)] bg-[var(--daily-section-bg)] px-4 py-5 text-center text-xs text-[var(--text-muted)]">
                  No video walkthrough linked for this item yet. Use Practice or Editorial above.
                </div>
              )}

              {/* Company Frequency Tags */}
              {item.companies && item.companies.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-dim)]">
                    <Building2 size={13} />
                    Asked at
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {item.companies.map((company) => (
                      <span
                        key={company}
                        className="rounded-md border border-[var(--table-border)] bg-[var(--filter-chip-bg)] px-2 py-0.5 text-[11px] text-[var(--text-normal)]"
                      >
                        {company}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Recall Spaced Repetition Card */}
              {item.kind === 'problem' && (
                <div className="rounded-xl border border-[var(--table-border)] bg-[var(--daily-section-bg)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-strong)]">
                      Recall Spaced Repetition
                    </span>
                    {state?.tracked && (
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {state.status === 'MASTERED'
                          ? 'Mastered'
                          : `Ladder ${LADDER_DAYS[step]}d · ${state.revisionCount} reviews`}
                      </span>
                    )}
                  </div>

                  {!state?.tracked ? (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[var(--text-muted)]">
                        {authenticated
                          ? 'Add to your 3d → 7d → 14d → 30d revision ladder.'
                          : 'Sign in to track problems and build retention.'}
                      </p>
                      <Button
                        size="sm"
                        disabled={busyAction}
                        onClick={async () => {
                          setBusyAction(true);
                          try {
                            await onTrack(item, 'today');
                          } finally {
                            setBusyAction(false);
                          }
                        }}
                        className="h-7 gap-1 px-2.5 text-xs"
                      >
                        <Plus size={12} />
                        {busyAction ? 'Adding...' : 'Track in Recall'}
                      </Button>
                    </div>
                  ) : state.isDue && state.problemId ? (
                    <div className="mt-2.5 flex flex-col gap-2">
                      <span className="inline-flex items-center gap-1 text-xs text-[#F7981E]">
                        <RotateCcw size={11.5} />
                        {state.overdueDays > 0
                          ? `${state.overdueDays}d overdue — log your recall`
                          : 'Due today — how did you recall it?'}
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['CLEAN', 'SHAKY', 'STRUGGLED'] as const).map((conf) => (
                          <button
                            key={conf}
                            type="button"
                            disabled={busyAction}
                            onClick={async () => {
                              if (!state.problemId) return;
                              setBusyAction(true);
                              try {
                                await onRevise(item, state.problemId, conf);
                              } finally {
                                setBusyAction(false);
                              }
                            }}
                            className="flex cursor-pointer flex-col items-center rounded-lg border border-[var(--table-border)] bg-[var(--daily-card-bg)] py-1.5 text-center transition-colors hover:border-[var(--text-faint)] disabled:opacity-50"
                          >
                            <span className="text-xs font-medium text-[var(--text-strong)]">
                              {conf.charAt(0) + conf.slice(1).toLowerCase()}
                            </span>
                            <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                              {previews[conf].short}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      {state.status === 'MASTERED'
                        ? 'Graduated cleanly through all 4 spaced-repetition steps.'
                        : `Scheduled for ${new Date(state.nextRevisionAt!).toLocaleDateString()}.`}
                    </p>
                  )}
                </div>
              )}

              {/* Personal Recall Notes */}
              {authenticated && state?.tracked && state.problemId && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="sheet-drawer-notes"
                      className="text-xs font-medium text-[var(--text-dim)]"
                    >
                      Personal Notes & Key Intuition
                    </label>
                    {savedNotice && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#34d399]">
                        <Check size={11} />
                        Saved
                      </span>
                    )}
                  </div>
                  <textarea
                    id="sheet-drawer-notes"
                    rows={4}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="Jot down time/space complexity, edge cases, or the trick to recall..."
                    className="w-full resize-y rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-xs leading-relaxed text-[var(--text-strong)] placeholder:text-[var(--text-faint)] focus:border-[var(--input-focus-border)] focus:outline-none"
                  />
                  {hasNotesChanges && (
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        disabled={savingNotes}
                        onClick={handleSaveNotes}
                        className="h-7 gap-1 px-2.5 text-xs"
                      >
                        <Save size={11.5} />
                        {savingNotes ? 'Saving...' : 'Save notes'}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </SheetPanel>

            <SheetFooter variant="bare" className="border-t border-[var(--table-border)] pt-3">
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </SheetFooter>
    </>
  );
}
