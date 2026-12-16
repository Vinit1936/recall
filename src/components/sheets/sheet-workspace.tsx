'use client';

import {
  startTransition,
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import useSWR, { useSWRConfig } from 'swr';
import {
  ArrowLeft,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  Pin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatedCounter } from '@/components/ui/animated-counter';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { HookSidebar } from '@/components/ui/hook-sidebar';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { fetcher } from '@/lib/fetcher';
import { reviseProblemWithToast } from '@/lib/problem-actions';
import {
  readAutoTrackPref,
  readGuestBookmarkedKeys,
  readGuestCompletedKeys,
  readOpenSections,
  readOpenSubSections,
  writeAutoTrackPref,
  writeGuestBookmarkedKeys,
  writeGuestCompletedKeys,
  writeOpenSections,
  writeOpenSubSections,
} from '@/lib/sheets/client-storage';
import type { SheetItemUserState, SheetUserSummary } from '@/lib/sheets/server';
import type { NormalizedSection, NormalizedSheet, NormalizedSheetItem } from '@/lib/sheets/types';
import { SheetAccordionTree, trimSectionTitle } from './sheet-accordion';
import { RecallGuidePopover } from './recall-guide-popover';
import { SheetCuratorLogo } from './sheet-icons';
import { VideoNotesDrawer } from './video-notes-drawer';

type SheetWorkspaceProps = {
  initialSheet: NormalizedSheet;
  initialUserStateByKey: Record<string, SheetItemUserState>;
  initialIsPinned: boolean;
  authenticated: boolean;
};

type ApiSheetResponse = {
  sheet: NormalizedSheet;
  userStateByKey: Record<string, SheetItemUserState>;
  summary: SheetUserSummary | null;
  isPinned: boolean;
  authenticated: boolean;
};

type DifficultyFilter = 'ALL' | 'EASY' | 'MEDIUM' | 'HARD';
type StatusFilter = 'ALL' | 'TODO' | 'BOOKMARKED' | 'UNTRACKED' | 'DUE' | 'MASTERED';

function mergePreserveTracked(
  prevSt: SheetItemUserState | undefined,
  nextState: SheetItemUserState
): SheetItemUserState {
  if (!nextState.tracked && prevSt?.tracked) {
    return {
      ...prevSt,
      completed:
        nextState.completed || prevSt.revisionCount > 0 || prevSt.status === 'MASTERED',
      sheetDone: nextState.sheetDone,
      bookmarked: nextState.bookmarked,
    };
  }
  return nextState;
}

const emptySubscribe = () => () => {};
const EMPTY_GUEST_ARRAY: string[] = [];

function useHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

type HoverSnapshot = {
  index: number | null;
  active: boolean;
};

const INITIAL_HOVER_SNAPSHOT: HoverSnapshot = { index: null, active: false };

function createSectionHoverChannel() {
  let snapshot: HoverSnapshot = INITIAL_HOVER_SNAPSHOT;
  const listeners = new Set<() => void>();

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => INITIAL_HOVER_SNAPSHOT,
    setHover: (index: number | null) => {
      const next: HoverSnapshot =
        index === null
          ? snapshot.active
            ? { index: snapshot.index, active: false }
            : snapshot
          : snapshot.active && snapshot.index === index
            ? snapshot
            : { index, active: true };
      if (next === snapshot) return;
      snapshot = next;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

type SectionHoverChannel = ReturnType<typeof createSectionHoverChannel>;

function SyncedHookSidebar({
  hoverChannel,
  items,
  activeSectionIdx,
  onChange,
}: {
  hoverChannel: SectionHoverChannel;
  items: { label: string }[];
  activeSectionIdx: number;
  onChange: (idx: number) => void;
}) {
  const hovered = useSyncExternalStore(
    hoverChannel.subscribe,
    hoverChannel.getSnapshot,
    hoverChannel.getServerSnapshot
  );

  return (
    <HookSidebar
      label="Sections"
      items={items}
      value={Math.min(activeSectionIdx, Math.max(0, items.length - 1))}
      hoverValue={
        hovered.index !== null && hovered.index < items.length ? hovered.index : null
      }
      hoverActive={hovered.active}
      onChange={onChange}
      color="#F7981E"
      dashed
    />
  );
}

export function SheetWorkspace({
  initialSheet,
  initialUserStateByKey,
  initialIsPinned,
  authenticated,
}: SheetWorkspaceProps) {
  const { mutate: globalMutate } = useSWRConfig();

  const { data, mutate } = useSWR<ApiSheetResponse>(
    `/api/sheets/${initialSheet.slug}`,
    fetcher,
    {
      fallbackData: {
        sheet: initialSheet,
        userStateByKey: initialUserStateByKey,
        summary: null,
        isPinned: initialIsPinned,
        authenticated,
      },
      revalidateOnFocus: authenticated,
      revalidateOnMount: authenticated,
    }
  );

  const sheet = data?.sheet ?? initialSheet;
  const isPinned = data?.isPinned ?? initialIsPinned;

  const hydrated = useHydrated();
  // Guest localStorage checkbox & bookmark state (synced after hydration without useEffect setState)
  const [guestOverride, setGuestOverride] = useState<Set<string> | null>(null);
  const [guestBookmarkOverride, setGuestBookmarkOverride] = useState<Set<string> | null>(null);
  const [autoTrackOverride, setAutoTrackOverride] = useState<boolean | null>(null);

  const guestKeys = useMemo(() => {
    if (guestOverride !== null) return guestOverride;
    if (!hydrated || authenticated) return new Set<string>(EMPTY_GUEST_ARRAY);
    return readGuestCompletedKeys();
  }, [guestOverride, hydrated, authenticated]);

  const guestBookmarkKeys = useMemo(() => {
    if (guestBookmarkOverride !== null) return guestBookmarkOverride;
    if (!hydrated || authenticated) return new Set<string>(EMPTY_GUEST_ARRAY);
    return readGuestBookmarkedKeys();
  }, [guestBookmarkOverride, hydrated, authenticated]);

  const autoTrackChecked = useMemo(() => {
    if (autoTrackOverride !== null) return autoTrackOverride;
    if (!hydrated) return false;
    return readAutoTrackPref();
  }, [autoTrackOverride, hydrated]);

  // Effective userStateByKey (merges guest localStorage if logged out)
  const effectiveUserStateByKey = useMemo(() => {
    if (authenticated) {
      return data?.userStateByKey ?? initialUserStateByKey;
    }
    const guestMap: Record<string, SheetItemUserState> = {};
    const allKeys = new Set([...guestKeys, ...guestBookmarkKeys]);
    for (const key of allKeys) {
      const done = guestKeys.has(key);
      guestMap[key] = {
        completed: done,
        sheetDone: done,
        bookmarked: guestBookmarkKeys.has(key),
        tracked: false,
        problemId: null,
        status: null,
        currentStep: null,
        nextRevisionAt: null,
        revisionCount: 0,
        lastConfidence: null,
        notes: null,
        isDue: false,
        overdueDays: 0,
      };
    }
    return guestMap;
  }, [authenticated, data?.userStateByKey, guestKeys, guestBookmarkKeys, initialUserStateByKey]);

  // Live computed summary counters
  const liveStats = useMemo(() => {
    let completed = 0;
    let bookmarked = 0;
    let tracked = 0;
    let mastered = 0;
    let due = 0;

    for (const sec of sheet.sections) {
      for (const sub of sec.subSections) {
        for (const item of sub.items) {
          const st = effectiveUserStateByKey[item.canonicalKey];
          if (st?.completed) completed++;
          if (st?.bookmarked) bookmarked++;
          if (st?.tracked) tracked++;
          if (st?.status === 'MASTERED') mastered++;
          if (st?.isDue) due++;
        }
      }
    }

    return {
      total: sheet.stats.totalItems,
      completed,
      bookmarked,
      tracked,
      mastered,
      due,
      pct: sheet.stats.totalItems > 0 ? Math.round((completed / sheet.stats.totalItems) * 100) : 0,
    };
  }, [sheet.sections, sheet.stats.totalItems, effectiveUserStateByKey]);

  // Filters & Search
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [hideTheory, setHideTheory] = useState(false);

  const statusFilterState = statusFilter === 'ALL' ? null : effectiveUserStateByKey;

  const filteredSections = useMemo<NormalizedSection[]>(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q && difficultyFilter === 'ALL' && !statusFilterState && !hideTheory) {
      return sheet.sections;
    }

    const out: NormalizedSection[] = [];

    for (const sec of sheet.sections) {
      const subSections = [];
      for (const sub of sec.subSections) {
        const items = sub.items.filter((item) => {
          if (hideTheory && item.kind === 'learning') return false;
          if (difficultyFilter !== 'ALL' && item.difficulty !== difficultyFilter) return false;

          if (statusFilterState) {
            const st = statusFilterState[item.canonicalKey];
            if (statusFilter === 'TODO' && st?.completed) return false;
            if (statusFilter === 'BOOKMARKED' && !st?.bookmarked) return false;
            if (statusFilter === 'UNTRACKED' && (st?.tracked || item.kind === 'learning')) return false;
            if (statusFilter === 'DUE' && !st?.isDue) return false;
            if (statusFilter === 'MASTERED' && st?.status !== 'MASTERED') return false;
          }

          if (q) {
            const haystack = `${item.title} ${item.topic} ${item.patterns.join(' ')} ${(item.companies || []).join(' ')} ${item.problemNumber}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

        if (items.length > 0) {
          subSections.push({ ...sub, items });
        }
      }
      if (subSections.length > 0) {
        out.push({ ...sec, subSections });
      }
    }
    return out;
  }, [
    sheet.sections,
    deferredSearch,
    difficultyFilter,
    statusFilter,
    statusFilterState,
    hideTheory,
  ]);

  // Open sections & subsections state: remembers user's previous choices per sheet (zero hydration mismatch)
  const [openSectionsOverride, setOpenSectionsOverride] = useState<string[] | null>(null);
  const [openSubsOverride, setOpenSubsOverride] = useState<string[] | null>(null);

  const openSectionIds = useMemo(() => {
    if (openSectionsOverride !== null) return openSectionsOverride;
    if (hydrated) {
      const saved = readOpenSections(sheet.slug);
      if (saved !== null) return saved;
    }
    return initialSheet.sections.slice(0, 1).map((s) => s.id);
  }, [openSectionsOverride, hydrated, sheet.slug, initialSheet.sections]);

  const openSubSectionIds = useMemo(() => {
    if (openSubsOverride !== null) return openSubsOverride;
    if (hydrated) {
      const saved = readOpenSubSections(sheet.slug);
      if (saved !== null) return saved;
    }
    return initialSheet.sections
      .slice(0, 2)
      .flatMap((s) => s.subSections.slice(0, 1).map((sub) => sub.id));
  }, [openSubsOverride, hydrated, sheet.slug, initialSheet.sections]);

  const handleOpenSectionsChange = useCallback(
    (ids: string[]) => {
      setOpenSectionsOverride(ids);
      writeOpenSections(sheet.slug, ids);
    },
    [sheet.slug]
  );

  const handleOpenSubSectionsChange = useCallback(
    (ids: string[]) => {
      setOpenSubsOverride(ids);
      writeOpenSubSections(sheet.slug, ids);
    },
    [sheet.slug]
  );

  // When searching, auto-open matching sections so search hits are immediately visible
  const visibleOpenSectionIds = useMemo(() => {
    if (deferredSearch.trim() || statusFilter !== 'ALL' || difficultyFilter !== 'ALL') {
      return filteredSections.slice(0, 8).map((s) => s.id);
    }
    return openSectionIds;
  }, [deferredSearch, statusFilter, difficultyFilter, filteredSections, openSectionIds]);

  const allExpanded =
    filteredSections.length > 0 && openSectionIds.length >= filteredSections.length;

  const handleToggleExpandAll = () => {
    if (allExpanded) {
      handleOpenSectionsChange([]);
    } else {
      handleOpenSectionsChange(filteredSections.map((s) => s.id));
    }
  };

  // HookSidebar active section (updates only when user clicks a section; hover syncs via channel with zero parent re-renders)
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [hoverChannel] = useState(createSectionHoverChannel);

  const handleJumpToSection = useCallback(
    (idx: number) => {
      const sec = filteredSections[idx];
      if (!sec) return;
      setActiveSectionIdx(idx);
      if (!openSectionIds.includes(sec.id)) {
        const next = [...openSectionIds, sec.id];
        setOpenSectionsOverride(next);
        writeOpenSections(sheet.slug, next);
      }

      requestAnimationFrame(() => {
        const el = document.getElementById(sec.id);
        if (!el) return;
        const lenis = (window as unknown as { __lenis?: { scrollTo: (t: HTMLElement, o?: object) => void } })
          .__lenis;
        if (lenis) {
          lenis.scrollTo(el, { offset: -72, duration: 0.8 });
        } else {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    },
    [filteredSections, openSectionIds, sheet.slug]
  );

  // Active drawer item
  const [drawerItem, setDrawerItem] = useState<NormalizedSheetItem | null>(null);

  // Revalidate shared Recall caches after mutations
  const revalidateRecallCaches = useCallback(() => {
    globalMutate('/api/problems');
    globalMutate((k: unknown) => typeof k === 'string' && k.startsWith('/api/problems/due'));
  }, [globalMutate]);

  // Prompt guest users to sign in so progress persists across devices
  const promptGuestLogin = useCallback(
    (title: string, description: string) => {
      toast.info(title, {
        id: 'sheet-guest-login',
        description,
        action: {
          label: 'Sign in →',
          onClick: () => {
            window.location.href = `/auth/login?callbackUrl=${encodeURIComponent(`/sheets/${sheet.slug}`)}`;
          },
        },
      });
    },
    [sheet.slug]
  );

  // Actions: Toggle checkbox
  const handleToggleDone = useCallback(
    async (item: NormalizedSheetItem, nextChecked: boolean) => {
      if (!authenticated) {
        const next = new Set(guestKeys);
        if (nextChecked) next.add(item.canonicalKey);
        else next.delete(item.canonicalKey);
        writeGuestCompletedKeys(next);
        setGuestOverride(next);
        if (nextChecked) {
          promptGuestLogin(
            'Saved locally — sign in to save',
            'Keep progress synced across sheets, devices, and Daily Revision.'
          );
        }
        return;
      }

      const shouldAutoTrack =
        nextChecked && autoTrackChecked && item.kind === 'problem' && !effectiveUserStateByKey[item.canonicalKey]?.tracked;

      // Optimistic SWR cache update
      await mutate(
        (current) => {
          if (!current) return current;
          const prevSt = current.userStateByKey[item.canonicalKey];
          return {
            ...current,
            userStateByKey: {
              ...current.userStateByKey,
              [item.canonicalKey]: {
                completed: nextChecked,
                sheetDone: nextChecked,
                bookmarked: prevSt?.bookmarked ?? false,
                tracked: prevSt?.tracked ?? false,
                problemId: prevSt?.problemId ?? null,
                status: prevSt?.status ?? null,
                currentStep: prevSt?.currentStep ?? null,
                nextRevisionAt: prevSt?.nextRevisionAt ?? null,
                revisionCount: prevSt?.revisionCount ?? 0,
                lastConfidence: prevSt?.lastConfidence ?? null,
                notes: prevSt?.notes ?? null,
                isDue: prevSt?.isDue ?? false,
                overdueDays: prevSt?.overdueDays ?? 0,
              },
            },
          };
        },
        { revalidate: false }
      );

      try {
        const res = await fetch('/api/sheets/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sheetSlug: sheet.slug,
            itemId: item.id,
            canonicalKey: item.canonicalKey,
            completed: nextChecked,
            trackInRecall: shouldAutoTrack,
          }),
        });
        if (!res.ok) throw new Error('Failed to save progress');
        const json = await res.json();

        startTransition(() => {
          void mutate(
            (current) => {
              if (!current) return current;
              const prevSt = current.userStateByKey[item.canonicalKey];
              return {
                ...current,
                userStateByKey: {
                  ...current.userStateByKey,
                  [item.canonicalKey]: mergePreserveTracked(prevSt, json.state),
                },
              };
            },
            { revalidate: false }
          );
        });

        if (shouldAutoTrack) {
          toast.success(`Added "${item.title}" to Recall (+3d)`);
          revalidateRecallCaches();
        }
      } catch {
        toast.error('Could not save progress. Please try again.');
        mutate();
      }
    },
    [authenticated, autoTrackChecked, effectiveUserStateByKey, guestKeys, mutate, promptGuestLogin, revalidateRecallCaches, sheet.slug]
  );

  // Actions: Toggle bookmark (works for both signed-in and guest users)
  const handleToggleBookmark = useCallback(
    async (item: NormalizedSheetItem, nextBookmarked: boolean) => {
      if (!authenticated) {
        const next = new Set(guestBookmarkKeys);
        if (nextBookmarked) next.add(item.canonicalKey);
        else next.delete(item.canonicalKey);
        writeGuestBookmarkedKeys(next);
        setGuestBookmarkOverride(next);
        if (nextBookmarked) {
          promptGuestLogin(
            'Bookmarked locally — sign in to save',
            'Keep your bookmarks synced across devices.'
          );
        }
        return;
      }

      await mutate(
        (current) => {
          if (!current) return current;
          const prevSt = current.userStateByKey[item.canonicalKey];
          return {
            ...current,
            userStateByKey: {
              ...current.userStateByKey,
              [item.canonicalKey]: {
                completed: prevSt?.completed ?? false,
                sheetDone: prevSt?.sheetDone ?? false,
                bookmarked: nextBookmarked,
                tracked: prevSt?.tracked ?? false,
                problemId: prevSt?.problemId ?? null,
                status: prevSt?.status ?? null,
                currentStep: prevSt?.currentStep ?? null,
                nextRevisionAt: prevSt?.nextRevisionAt ?? null,
                revisionCount: prevSt?.revisionCount ?? 0,
                lastConfidence: prevSt?.lastConfidence ?? null,
                notes: prevSt?.notes ?? null,
                isDue: prevSt?.isDue ?? false,
                overdueDays: prevSt?.overdueDays ?? 0,
              },
            },
          };
        },
        { revalidate: false }
      );

      try {
        const res = await fetch('/api/sheets/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sheetSlug: sheet.slug,
            itemId: item.id,
            canonicalKey: item.canonicalKey,
            bookmarked: nextBookmarked,
          }),
        });
        if (!res.ok) throw new Error('Failed to save bookmark');
        const json = await res.json();

        startTransition(() => {
          void mutate(
            (current) => {
              if (!current) return current;
              const prevSt = current.userStateByKey[item.canonicalKey];
              return {
                ...current,
                userStateByKey: {
                  ...current.userStateByKey,
                  [item.canonicalKey]: mergePreserveTracked(prevSt, json.state),
                },
              };
            },
            { revalidate: false }
          );
        });
      } catch {
        toast.error('Could not save bookmark. Please try again.');
        mutate();
      }
    },
    [authenticated, guestBookmarkKeys, mutate, promptGuestLogin, sheet.slug]
  );

  // Actions: Track 1 problem directly into user's Recall list
  const handleTrackItem = useCallback(
    async (item: NormalizedSheetItem) => {
      if (!authenticated) {
        promptGuestLogin(
          'Sign in to add to your list',
          'Track problems in Recall and schedule 3, 7, 14, 30-day reviews.'
        );
        return;
      }

      try {
        const res = await fetch('/api/sheets/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sheetSlug: sheet.slug,
            itemId: item.id,
            canonicalKey: item.canonicalKey,
            completed: true,
            trackInRecall: true,
          }),
        });
        if (!res.ok) throw new Error('Track failed');
        const json = await res.json();

        startTransition(() => {
          void mutate(
            (current) => {
              if (!current) return current;
              const prevSt = current.userStateByKey[item.canonicalKey];
              return {
                ...current,
                userStateByKey: {
                  ...current.userStateByKey,
                  [item.canonicalKey]: mergePreserveTracked(prevSt, json.state),
                },
              };
            },
            { revalidate: false }
          );
        });

        toast.success(`Added "${item.title}" to Recall`);
        revalidateRecallCaches();
      } catch {
        toast.error('Failed to add problem to Recall');
      }
    },
    [authenticated, mutate, promptGuestLogin, revalidateRecallCaches, sheet.slug]
  );

  // Actions: Inline confidence quick-revise
  const handleReviseItem = useCallback(
    async (
      item: NormalizedSheetItem,
      problemId: string,
      confidence: 'CLEAN' | 'SHAKY' | 'STRUGGLED'
    ) => {
      await reviseProblemWithToast(
        { id: problemId, title: item.title, currentStep: effectiveUserStateByKey[item.canonicalKey]?.currentStep ?? 0 },
        confidence,
        {
          onSuccess: () => {
            mutate();
            revalidateRecallCaches();
          },
        }
      );
    },
    [effectiveUserStateByKey, mutate, revalidateRecallCaches]
  );

  // Actions: Save notes from drawer
  const handleSaveNotes = useCallback(
    async (problemId: string, notes: string) => {
      const res = await fetch(`/api/problems/${problemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) {
        toast.error('Failed to save notes');
        throw new Error('Failed to save notes');
      }
      toast.success('Notes saved');
      mutate();
      globalMutate('/api/problems');
    },
    [globalMutate, mutate]
  );

  // Actions: Pin/Unpin sheet
  const handleTogglePin = async () => {
    if (!authenticated) {
      promptGuestLogin(
        'Sign in to pin sheets',
        'Save pinned sheets across your workspace.'
      );
      return;
    }
    const nextPinned = !isPinned;
    await mutate((c) => (c ? { ...c, isPinned: nextPinned } : c), { revalidate: false });
    const res = await fetch('/api/sheets/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sheetSlug: sheet.slug, pinned: nextPinned }),
    });
    if (!res.ok) {
      mutate();
      toast.error('Could not update pin');
      return;
    }
    toast.success(nextPinned ? `Pinned ${sheet.shortTitle}` : `Unpinned ${sheet.shortTitle}`);
  };

  const handleToggleAutoTrack = () => {
    const next = !autoTrackChecked;
    setAutoTrackOverride(next);
    writeAutoTrackPref(next);
    toast.info(
      next
        ? 'Checked problems will now auto-schedule in Recall (+3d)'
        : 'Auto-scheduling turned off — use + Track manually'
    );
  };

  const hookSidebarItems = useMemo(
    () =>
      filteredSections.map((s) => ({
        label: trimSectionTitle(s.title),
      })),
    [filteredSections]
  );

  return (
    <div className="mx-auto w-full max-w-6xl pb-24 sm:pb-12">
      {/* Top Breadcrumb + Version Switcher + Actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <Link
            href="/sheets"
            data-inline-link
            className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[var(--text-dim)] transition-colors hover:bg-[var(--table-row-hover)] hover:text-[var(--text-strong)]"
          >
            <ArrowLeft size={13.5} />
            <span>DSA Sheets</span>
          </Link>
          <span className="text-[var(--text-faint)]">/</span>
          <span className="font-medium text-[var(--text-normal)]">{sheet.shortTitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sheet.pairedVersionSlug && (
            <SegmentedControl size="sm">
              <SegmentedControlItem
                data-checked=""
                className="text-xs"
              >
                {sheet.era === 'new' ? `New (${sheet.stats.totalItems})` : `Old (${sheet.stats.totalItems})`}
              </SegmentedControlItem>
              <SegmentedControlItem
                render={<Link href={`/sheets/${sheet.pairedVersionSlug}`} />}
                className="text-xs"
              >
                {sheet.pairedVersionLabel}
              </SegmentedControlItem>
            </SegmentedControl>
          )}

          <a
            href={sheet.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-inline-link
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2.5 text-xs font-medium text-[var(--text-dim)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)]"
            title="View original source sheet"
          >
            <span>Source</span>
            <ExternalLink size={11.5} />
          </a>

          <Button
            variant="outline"
            size="sm"
            onClick={handleTogglePin}
            className="h-7 gap-1.5 px-2.5 text-xs"
            title={isPinned ? 'Unpin sheet' : 'Pin sheet'}
          >
            {isPinned ? (
              <>
                <Pin size={13} className="fill-current text-[#F7981E]" />
                <span>Pinned</span>
              </>
            ) : (
              <>
                <Pin size={13} />
                <span>Pin</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Sheet Hero Header + Animated Progress */}
      <header className="mb-5 rounded-xl border border-[var(--table-border)] bg-[var(--daily-card-bg)] p-5">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-[var(--table-border)] bg-[var(--daily-header-bg)]">
            <SheetCuratorLogo slug={sheet.slug} era={sheet.era} sourceUrl={sheet.sourceUrl} size={18} />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-[var(--text-strong)] sm:text-2xl">
                {sheet.title}
              </h1>
              <span className="text-xs text-[var(--text-muted)]">· {sheet.author}</span>
            </div>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[var(--text-muted)]">
              {sheet.description}
            </p>
          </div>
        </div>

        {/* Live Telemetry & Progress Bar */}
        <div className="mt-5 flex flex-col gap-2.5 border-t border-[var(--table-border)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[var(--text-dim)]">
              <span className="inline-flex items-baseline gap-1">
                <AnimatedCounter
                  value={liveStats.completed}
                  duration={0.45}
                  className="font-mono text-sm font-semibold text-[var(--text-strong)] tabular-nums"
                />
                <span className="font-mono text-[var(--text-muted)] tabular-nums">
                  / {liveStats.total}
                </span>
                <span>completed</span>
              </span>

              {authenticated && (
                <>
                  <span className="text-[var(--text-faint)]">·</span>
                  <span className="inline-flex items-baseline gap-1">
                    <AnimatedCounter
                      value={liveStats.tracked}
                      duration={0.45}
                      className="font-mono text-sm font-semibold text-[var(--text-strong)] tabular-nums"
                    />
                    <span>in Recall</span>
                  </span>

                  <span className="text-[var(--text-faint)]">·</span>
                  <span className="inline-flex items-baseline gap-1">
                    <AnimatedCounter
                      value={liveStats.mastered}
                      duration={0.45}
                      className="font-mono text-sm font-semibold text-[#34d399] tabular-nums"
                    />
                    <span>mastered</span>
                  </span>

                  {liveStats.due > 0 && (
                    <>
                      <span className="text-[var(--text-faint)]">·</span>
                      <span className="font-mono font-medium text-[#F7981E] tabular-nums">
                        {liveStats.due} due
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-3 font-mono text-[11.5px] tabular-nums">
              <span className="hidden items-center gap-2 text-[var(--text-muted)] sm:inline-flex">
                <span className="text-[var(--easy-text)]">{sheet.stats.easyCount}E</span>
                <span className="text-[var(--text-faint)]">/</span>
                <span className="text-[var(--medium-text)]">{sheet.stats.mediumCount}M</span>
                <span className="text-[var(--text-faint)]">/</span>
                <span className="text-[var(--hard-text)]">{sheet.stats.hardCount}H</span>
              </span>
              <span className="font-medium text-[var(--text-strong)]">{liveStats.pct}%</span>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="h-full rounded-full transition-[width] duration-300 ease-out"
              style={{
                width: `${liveStats.pct}%`,
                background: liveStats.pct === 100 ? 'var(--success)' : '#F7981E',
              }}
            />
          </div>
        </div>
      </header>

      {/* Guest Callout Banner */}
      {!authenticated && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--table-border)] bg-[var(--daily-header-bg)] px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-[var(--text-dim)]">
            <Sparkles size={14} className="shrink-0 text-[#F7981E]" />
            <span>
              Checkmarks save locally in this browser. Sign in to save across devices and unlock Daily Revision.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RecallGuidePopover
              triggerLabel="What is Recall?"
              triggerClassName="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--table-border)] bg-[var(--daily-card-bg)] px-2.5 text-xs font-medium text-[var(--text-dim)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)]"
            />
            <Link
              href={`/auth/login?callbackUrl=${encodeURIComponent(`/sheets/${sheet.slug}`)}`}
              className="inline-flex h-7 shrink-0 items-center rounded-md bg-[var(--new-problem-btn-bg)] px-3 text-xs font-medium text-[var(--new-problem-btn-color)] transition-opacity hover:opacity-90"
            >
              Sign in to save →
            </Link>
          </div>
        </div>
      )}

      {/* Streamlined Filter & Control Toolbar */}
      <div className="mb-5 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Search Input */}
          <div className="relative min-w-52 flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-faint)]"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problem, topic, or company..."
              aria-label="Search sheet problems"
              className="h-8 w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] pl-8 pr-8 text-xs text-[var(--text-strong)] placeholder:text-[var(--text-faint)] focus:border-[var(--input-focus-border)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                data-sheet-compact
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-[var(--text-faint)] hover:text-[var(--text-strong)]"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Difficulty Filter (Motion-Primitives AnimatedBackground) */}
          <div className="flex items-center rounded-lg border border-[var(--table-border)] bg-[var(--daily-card-bg)] p-0.5">
            <AnimatedBackground
              defaultValue={difficultyFilter}
              onValueChange={(val) => {
                if (val) setDifficultyFilter(val as DifficultyFilter);
              }}
              className="rounded-md bg-[var(--filter-chip-bg)]"
              transition={{ type: 'spring', bounce: 0.15, duration: 0.28 }}
            >
              {(['ALL', 'EASY', 'MEDIUM', 'HARD'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  data-id={diff}
                  data-sheet-compact
                  className="cursor-pointer px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-muted)] transition-colors data-[checked=true]:text-[var(--text-strong)]"
                >
                  {diff === 'ALL' ? 'All' : diff.charAt(0) + diff.slice(1).toLowerCase()}
                </button>
              ))}
            </AnimatedBackground>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Recall Status Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: 'All items' },
                { id: 'TODO', label: 'Todo' },
                {
                  id: 'BOOKMARKED',
                  label:
                    liveStats.bookmarked > 0 ? `Bookmarked (${liveStats.bookmarked})` : 'Bookmarked',
                },
                ...(authenticated
                  ? [
                      { id: 'UNTRACKED', label: 'Untracked' },
                      { id: 'DUE', label: 'Due' },
                      { id: 'MASTERED', label: 'Mastered' },
                    ]
                  : []),
              ] as const
            ).map((opt) => {
              const active = statusFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-sheet-compact
                  onClick={() => setStatusFilter(opt.id as StatusFilter)}
                  className="cursor-pointer rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors"
                  style={{
                    background: active ? 'var(--sidebar-item-active-bg)' : 'transparent',
                    borderColor: active ? 'var(--text-faint)' : 'var(--table-border)',
                    color: active ? 'var(--text-strong)' : 'var(--text-muted)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Utility Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            {sheet.stats.learningCount > 0 && (
              <button
                type="button"
                data-sheet-compact
                onClick={() => setHideTheory((v) => !v)}
                className="cursor-pointer rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors"
                style={{
                  background: hideTheory ? 'var(--sidebar-item-active-bg)' : 'transparent',
                  borderColor: hideTheory ? 'var(--text-faint)' : 'var(--table-border)',
                  color: hideTheory ? 'var(--text-strong)' : 'var(--text-muted)',
                }}
              >
                {hideTheory ? `Theory hidden (${sheet.stats.learningCount})` : `Hide theory (${sheet.stats.learningCount})`}
              </button>
            )}

            {authenticated && (
              <div
                className="inline-flex items-center overflow-hidden rounded-md border transition-colors"
                style={{
                  background: autoTrackChecked ? 'rgba(247, 152, 30, 0.12)' : 'transparent',
                  borderColor: autoTrackChecked ? 'rgba(247, 152, 30, 0.35)' : 'var(--table-border)',
                }}
              >
                <button
                  type="button"
                  data-sheet-compact
                  onClick={handleToggleAutoTrack}
                  title="Automatically schedule checked problems into Recall (+3d)"
                  className="cursor-pointer px-2.5 py-1 text-[11.5px] font-medium transition-colors"
                  style={{
                    color: autoTrackChecked ? '#F7981E' : 'var(--text-muted)',
                  }}
                >
                  Auto-track: {autoTrackChecked ? 'On' : 'Off'}
                </button>
                <span
                  className="flex h-6 items-center border-l px-1.5"
                  style={{
                    borderColor: autoTrackChecked ? 'rgba(247, 152, 30, 0.28)' : 'var(--table-border)',
                  }}
                >
                  <RecallGuidePopover />
                </span>
              </div>
            )}

            <button
              type="button"
              data-sheet-compact
              onClick={handleToggleExpandAll}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--table-border)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-dim)] transition-colors hover:border-[var(--text-faint)] hover:text-[var(--text-strong)]"
            >
              {allExpanded ? <ChevronsDownUp size={12.5} /> : <ChevronsUpDown size={12.5} />}
              <span>{allExpanded ? 'Collapse all' : 'Expand all'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Accordion Tree + RareUI HookSidebar */}
      <div className="flex items-start gap-8">
        <div className="min-w-0 flex-1">
          <SheetAccordionTree
            sections={filteredSections}
            openSectionIds={visibleOpenSectionIds}
            onOpenSectionsChange={handleOpenSectionsChange}
            openSubSectionIds={openSubSectionIds}
            onOpenSubSectionsChange={handleOpenSubSectionsChange}
            userStateByKey={effectiveUserStateByKey}
            authenticated={authenticated}
            onToggleDone={handleToggleDone}
            onToggleBookmark={handleToggleBookmark}
            onTrack={handleTrackItem}
            onRevise={handleReviseItem}
            onOpenDrawer={setDrawerItem}
            onSectionHover={hoverChannel.setHover}
            onSectionClick={setActiveSectionIdx}
          />
        </div>

        {/* Sticky Right Rail with RareUI HookSidebar */}
        {hookSidebarItems.length > 1 && (
          <aside className="sticky top-8 hidden w-56 shrink-0 lg:block">
            <div className="max-h-[calc(100vh-4rem)] overflow-y-auto pl-0.5 pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <SyncedHookSidebar
                hoverChannel={hoverChannel}
                items={hookSidebarItems}
                activeSectionIdx={activeSectionIdx}
                onChange={handleJumpToSection}
              />
            </div>
          </aside>
        )}
      </div>

      {/* Walkthrough Video + Recall Notes Drawer */}
      <VideoNotesDrawer
        item={drawerItem}
        state={drawerItem ? effectiveUserStateByKey[drawerItem.canonicalKey] : undefined}
        authenticated={authenticated}
        onClose={() => setDrawerItem(null)}
        onTrack={handleTrackItem}
        onRevise={handleReviseItem}
        onSaveNotes={handleSaveNotes}
      />
    </div>
  );
}
