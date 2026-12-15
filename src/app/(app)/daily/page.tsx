'use client';

import useSWR, { useSWRConfig } from 'swr';
import { useState, useEffect, useCallback, useMemo, useSyncExternalStore } from 'react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { Pause } from 'lucide-react';
import { SHEET_CATALOG } from '@/data/sheets';
import { SheetCuratorLogo } from '@/components/sheets/sheet-icons';
import { StatsStrip } from '@/components/daily/stats-strip';
import { NotionTableHeader } from '@/components/daily/table-header';
import { ProblemRevisionRow } from '@/components/daily/problem-row';
import { AllDone } from '@/components/daily/all-done';
import { EmptyState } from '@/components/daily/empty-state';
import { ContributionHeatmap } from '@/components/heatmap';
import { CompletedSection } from '@/components/daily/completed-section';
import { HoldConfirmModal } from '@/components/daily/hold-modal';
import { RevisionHoldCard } from '@/components/daily/hold-card';
import { useRevisionHold } from '@/hooks/use-revision-hold';
import { shiftDateByDays, isArchiveSentinelDate } from '@/lib/hold';
import { undoProblemRevision } from '@/lib/problem-actions';
import { computeTopicColumnWidth } from '@/lib/topic-colors';
import { toast } from '@/components/ui/toast';

import { fetcher } from '@/lib/fetcher';

const emptySubscribe = () => () => {};

function useQuerySheetParam(): string | null {
  return useSyncExternalStore(
    emptySubscribe,
    () => new URLSearchParams(window.location.search).get('sheet'),
    () => null
  );
}

export default function DailyRevisionPage() {
  const { mutate } = useSWRConfig();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

  const dueUrl = mounted ? `/api/problems/due?before=${endOfToday.toISOString()}` : '/api/problems/due';
  const revisedUrl = mounted ? `/api/problems/revised-today?before=${endOfToday.toISOString()}` : '/api/problems/revised-today';

  const { data: dueProblems, isLoading: dueLoading } = useSWR(dueUrl, fetcher);
  const { data: revisedProblems } = useSWR(revisedUrl, fetcher);
  const { data: allProblems } = useSWR('/api/problems', fetcher);
  const { data: streakData } = useSWR('/api/streak', fetcher);
  const { data: activity } = useSWR('/api/activity', fetcher);
  const {
    activeHold,
    isOnHold,
    pausedDays,
    isLoading: holdLoading,
    mutating: holdMutating,
    startHold,
    resumeHold,
  } = useRevisionHold();

  const [revisedIds, setRevisedIds] = useState<Set<string>>(new Set());
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [dailyTarget, setDailyTarget] = useState(5);
  const querySheetParam = useQuerySheetParam();
  const [selectedSheetOverride, setSelectedSheetOverride] = useState<string | null>(null);
  const selectedSheet =
    selectedSheetOverride ??
    (querySheetParam && SHEET_CATALOG.some((s) => s.slug === querySheetParam)
      ? querySheetParam
      : 'ALL');

  useEffect(() => {
    try {
      const savedTarget = parseInt(localStorage.getItem('recall_daily_target') || '', 10);
      if (!isNaN(savedTarget) && savedTarget > 0) {
        setDailyTarget(savedTarget);
      }
    } catch {}
  }, []);

  const handleSelectSheet = useCallback((slug: string) => {
    setSelectedSheetOverride(slug);
    try {
      const url = new URL(window.location.href);
      if (slug === 'ALL') url.searchParams.delete('sheet');
      else url.searchParams.set('sheet', slug);
      window.history.replaceState(null, '', url.pathname + url.search);
    } catch {}
  }, []);

  const isDailyLoading = !mounted || holdLoading || (dueLoading && !dueProblems);

  const showToast = (msg: string, tone: 'error' | 'success' = 'error') => {
    if (tone === 'success') toast.success(msg);
    else toast.error(msg);
  };

  const handleRevised = (problem: any, _conf: 'CLEAN' | 'SHAKY' | 'STRUGGLED') => {
    setRevisedIds((prev) => new Set(prev).add(problem.id));
  };

  const handleUndo = useCallback(
    async (problemId: string) => {
      await undoProblemRevision(problemId, {
        fallbackMutate: mutate,
        onSuccess: () => {
          setRevisedIds((prev) => {
            const next = new Set(prev);
            next.delete(problemId);
            return next;
          });
        },
      });
    },
    [mutate]
  );

  const handleChangeConfidence = async (problemId: string, newConf: 'CLEAN' | 'SHAKY' | 'STRUGGLED') => {
    const revisedKeyMatcher = (key: any) => typeof key === 'string' && key.startsWith('/api/problems/revised-today');

    // 1. Optimistic update in SWR cache immediately (0ms feedback)
    mutate(
      revisedKeyMatcher,
      (current: any) => {
        if (!Array.isArray(current)) return current;
        return current.map((p: any) => {
          if (p.id !== problemId) return p;
          return {
            ...p,
            latestRevision: {
              ...(p.latestRevision ?? {}),
              confidence: newConf,
            },
          };
        });
      },
      { revalidate: false }
    );

    const confLabel = newConf.charAt(0) + newConf.slice(1).toLowerCase();

    const updateWork = async () => {
      const res = await fetch(`/api/problems/${problemId}/revise`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confidence: newConf, replaceLatest: true }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error ?? 'Failed to update revision');
      }

      // Background revalidation without blocking UI
      mutate(revisedKeyMatcher);
      mutate((key: any) => typeof key === 'string' && key.startsWith('/api/problems/due'));
      mutate('/api/problems');
    };

    try {
      await toast.promise(updateWork, {
        id: `confidence-${problemId}`,
        loading: 'Updating...',
        success: `Updated to ${confLabel}`,
        error: (err) => (err instanceof Error ? err.message : 'Failed to update status'),
      });
    } catch (e) {
      // Rollback on error
      mutate(revisedKeyMatcher);
      throw e;
    }
  };

  const rawDueList = Array.isArray(dueProblems) ? dueProblems : [];
  const completedList = mounted && Array.isArray(revisedProblems) ? revisedProblems : [];
  const allList = Array.isArray(allProblems) ? allProblems : [];

  // Overdue: strictly before today's start
  const overdue = rawDueList.filter((p: any) => new Date(p.nextRevisionAt) < todayMidnight);
  // Due Today: between today's start and today's end (never includes tomorrow)
  const dueToday = rawDueList.filter((p: any) => {
    const d = new Date(p.nextRevisionAt);
    return d >= todayMidnight && d <= endOfToday;
  });

  const activeDueList = useMemo(() => [...overdue, ...dueToday], [overdue, dueToday]);

  const availableDueSheets = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of activeDueList) {
      const slugs = Array.isArray(p.sheets) ? (p.sheets as string[]) : [];
      for (const slug of slugs) {
        counts.set(slug, (counts.get(slug) ?? 0) + 1);
      }
    }
    return SHEET_CATALOG.filter((s) => (counts.get(s.slug) ?? 0) > 0).map((s) => ({
      slug: s.slug,
      shortTitle: s.shortTitle,
      era: s.era,
      sourceUrl: s.sourceUrl,
      count: counts.get(s.slug) ?? 0,
    }));
  }, [activeDueList]);

  const activeSheetFilter =
    selectedSheet !== 'ALL' && SHEET_CATALOG.some((s) => s.slug === selectedSheet)
      ? selectedSheet
      : 'ALL';

  const filteredOverdue =
    activeSheetFilter === 'ALL'
      ? overdue
      : overdue.filter(
          (p: { sheets?: unknown }) =>
            Array.isArray(p.sheets) && p.sheets.includes(activeSheetFilter)
        );
  const filteredDueToday =
    activeSheetFilter === 'ALL'
      ? dueToday
      : dueToday.filter(
          (p: { sheets?: unknown }) =>
            Array.isArray(p.sheets) && p.sheets.includes(activeSheetFilter)
        );
  const filteredActiveDueList = [...filteredOverdue, ...filteredDueToday];

  const totalProblems = allList.length;
  const masteredCount = allList.filter((p: any) => p.status === 'MASTERED').length;
  const dueCount = activeDueList.length;
  const streak = streakData?.currentStreak ?? 0;

  // Schedule counts (using frozen dates when on hold so tomorrow / +2d match resume state)
  const tomorrowStart = new Date(todayMidnight);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const dayAfterStart = new Date(todayMidnight);
  dayAfterStart.setDate(dayAfterStart.getDate() + 2);
  const dayThreeStart = new Date(todayMidnight);
  dayThreeStart.setDate(dayThreeStart.getDate() + 3);

  const activeProblems = allList.filter((p: any) => p.status === 'ACTIVE' && p.nextRevisionAt);
  let dueTomorrowCount = 0;
  let dueDayAfterCount = 0;
  let upcomingLaterCount = 0;
  const upcomingCandidates: any[] = [];

  for (const p of activeProblems) {
    const rawDate = new Date(p.nextRevisionAt);
    if (isArchiveSentinelDate(rawDate)) continue;
    const effective = isOnHold && pausedDays > 0 ? shiftDateByDays(rawDate, pausedDays) : rawDate;
    if (effective >= tomorrowStart) {
      upcomingCandidates.push({
        id: p.id,
        title: p.title,
        platform: p.platform,
        nextRevisionAt: effective.toISOString(),
        _ts: effective.getTime(),
      });
    }
    if (effective >= tomorrowStart && effective < dayAfterStart) {
      dueTomorrowCount++;
    } else if (effective >= dayAfterStart && effective < dayThreeStart) {
      dueDayAfterCount++;
    } else if (effective >= dayThreeStart) {
      upcomingLaterCount++;
    }
  }

  const upcomingPreview = upcomingCandidates
    .sort((a, b) => a._ts - b._ts)
    .slice(0, 4)
    .map(({ id, title, platform, nextRevisionAt }) => ({ id, title, platform, nextRevisionAt }));

  const handleConfirmHold = async () => {
    try {
      await startHold();
      setShowHoldModal(false);
      showToast('Revisions put on hold — schedule & streak frozen', 'success');
    } catch (e: any) {
      showToast(e.message ?? 'Failed to put revisions on hold', 'error');
    }
  };

  const handleResumeHold = async () => {
    try {
      const res = await resumeHold();
      if (res.daysShifted > 0) {
        showToast(
          `Resumed — shifted ${res.problemsUpdated} ${res.problemsUpdated === 1 ? 'problem' : 'problems'} by ${res.daysShifted}d`,
          'success'
        );
      } else {
        showToast('Revisions resumed', 'success');
      }
    } catch (e: any) {
      showToast(e.message ?? 'Failed to resume revisions', 'error');
    }
  };

  const unrevisedDue = activeDueList.filter((p: any) => !revisedIds.has(p.id));
  const dueTopicWidth = computeTopicColumnWidth(
    filteredActiveDueList.map((p: any) => p.topic ?? ''),
    { minWidth: 116, maxWidth: 280, cellPaddingPx: 14 }
  );
  const hasFinishedAll = (activeDueList.length > 0 && unrevisedDue.length === 0) || (activeDueList.length === 0 && completedList.length > 0);
  const dateLabel = format(today, 'EEEE, MMMM d');

  return (
    <div style={{ maxWidth: 1150, margin: '0 auto', paddingBottom: 48 }}>
      {/* Notion-style Page Header */}
      <div data-daily-header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: 'var(--foreground)', margin: 0, letterSpacing: '-0.01em' }}>
          Daily Revision
        </h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span suppressHydrationWarning style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 13, color: 'var(--text-muted)' }}>
            {dateLabel}
          </span>
          {mounted && !isOnHold && (
            <button
              type="button"
              data-hold-revisions-btn
              onClick={() => setShowHoldModal(true)}
              title="Freeze due dates and protect your streak while away"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'var(--icon-btn-bg)',
                border: '1px solid var(--icon-btn-border)',
                borderRadius: 6,
                color: 'var(--text-normal)',
                fontSize: 12.5,
                fontWeight: 500,
                padding: '5px 11px',
                cursor: 'pointer',
                transition: 'border-color 0.15s ease, color 0.15s ease, background 0.15s ease, transform 0.1s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--icon-btn-hover-border)';
                e.currentTarget.style.color = 'var(--icon-btn-hover-color)';
                e.currentTarget.style.background = 'var(--secondary)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--icon-btn-border)';
                e.currentTarget.style.color = 'var(--text-normal)';
                e.currentTarget.style.background = 'var(--icon-btn-bg)';
                e.currentTarget.style.transform = 'scale(1)';
              }}
              onMouseDown={(e) => {
                e.currentTarget.style.transform = 'scale(0.97)';
              }}
              onMouseUp={(e) => {
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <Pause size={12} />
              Hold revisions
            </button>
          )}
        </div>
      </div>

      {/* Minimal Inline Metadata Strip */}
      <StatsStrip
        streak={streak}
        totalProblems={totalProblems}
        masteredCount={masteredCount}
        dueCount={dueCount}
        overdueCount={overdue.length}
        todayCompleted={streakData?.todayCompleted || completedList.length > 0}
        isOnHold={isOnHold}
        dailyTarget={dailyTarget}
        completedTodayCount={completedList.length}
      />

      {/* DSA Sheet Filter Strip (shown only when due problems belong to DSA sheets) */}
      {mounted && !isDailyLoading && !activeHold && !hasFinishedAll && availableDueSheets.length > 0 && (
        <div
          data-daily-sheet-filter
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 6,
            marginBottom: 14,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 500,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--text-faint)',
              marginRight: 4,
            }}
          >
            Sheet
          </span>
          <button
            type="button"
            onClick={() => handleSelectSheet('ALL')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 6,
              border: `1px solid ${activeSheetFilter === 'ALL' ? 'var(--text-faint)' : 'var(--table-border)'}`,
              background: activeSheetFilter === 'ALL' ? 'var(--sidebar-item-active-bg)' : 'var(--daily-card-bg)',
              color: activeSheetFilter === 'ALL' ? 'var(--text-strong)' : 'var(--text-muted)',
              fontSize: 11.5,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <span>All due</span>
            <span style={{ fontFamily: 'var(--font-geist-mono), monospace', opacity: 0.75 }}>
              {activeDueList.length}
            </span>
          </button>

          {availableDueSheets.map((s) => {
            const active = activeSheetFilter === s.slug;
            return (
              <button
                key={s.slug}
                type="button"
                onClick={() => handleSelectSheet(active ? 'ALL' : s.slug)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: `1px solid ${active ? 'rgba(247, 152, 30, 0.45)' : 'var(--table-border)'}`,
                  background: active ? 'rgba(247, 152, 30, 0.12)' : 'var(--daily-card-bg)',
                  color: active ? '#F7981E' : 'var(--text-dim)',
                  fontSize: 11.5,
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <SheetCuratorLogo slug={s.slug} era={s.era} sourceUrl={s.sourceUrl} size={12} />
                <span>{s.shortTitle}</span>
                <span style={{ fontFamily: 'var(--font-geist-mono), monospace', opacity: 0.75 }}>
                  {s.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Hero Questions Table Area */}
      <AnimatePresence mode="wait">
        {isDailyLoading ? (
          <div style={{ border: '1px solid var(--daily-card-border)', borderRadius: 8, background: 'var(--daily-card-bg)', overflow: 'hidden' }}>
            <NotionTableHeader />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} style={{ height: 48, borderBottom: '1px solid var(--table-border)', background: 'var(--daily-row-skeleton)', opacity: 0.5 }} />
              ))}
            </div>
          </div>
        ) : activeHold ? (
          <RevisionHoldCard
            key="hold"
            hold={activeHold}
            activeCount={activeProblems.length}
            dueTomorrowCount={dueTomorrowCount}
            dueDayAfterCount={dueDayAfterCount}
            resuming={holdMutating}
            onResume={handleResumeHold}
          />
        ) : activeDueList.length === 0 && completedList.length === 0 ? (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <EmptyState
              totalProblems={totalProblems}
              dueTomorrowCount={dueTomorrowCount}
              dueDayAfterCount={dueDayAfterCount}
              upcomingLaterCount={upcomingLaterCount}
              upcomingPreview={upcomingPreview}
            />
          </motion.div>
        ) : hasFinishedAll ? (
          <AllDone key="done" streak={streak} dueTomorrowCount={dueTomorrowCount} />
        ) : activeSheetFilter !== 'ALL' && filteredActiveDueList.length === 0 ? (
          <div
            key="filtered-empty"
            style={{
              border: '1px solid var(--daily-card-border)',
              borderRadius: 8,
              background: 'var(--daily-card-bg)',
              padding: '32px 24px',
              textAlign: 'center',
            }}
          >
            <p style={{ margin: 0, fontSize: 13.5, fontWeight: 500, color: 'var(--text-strong)' }}>
              No due problems left in this sheet right now
            </p>
            <p style={{ margin: '6px 0 14px', fontSize: 12, color: 'var(--text-muted)' }}>
              You still have {activeDueList.length} due {activeDueList.length === 1 ? 'problem' : 'problems'} across other lists.
            </p>
            <button
              type="button"
              onClick={() => handleSelectSheet('ALL')}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: '1px solid var(--table-border)',
                background: 'var(--daily-header-bg)',
                color: 'var(--text-strong)',
                fontSize: 12,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Show all due problems
            </button>
          </div>
        ) : (
          <motion.div
            data-daily-table
            key="table-view"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              border: '1px solid var(--daily-card-border)',
              borderRadius: 8,
              background: 'var(--daily-card-bg)',
              overflow: 'hidden',
              boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
            }}
          >
            <NotionTableHeader topicWidth={dueTopicWidth} />

            {/* Overdue Section */}
            {filteredOverdue.length > 0 && (
              <div>
                <div
                  style={{
                    padding: '7px 16px',
                    background: 'var(--daily-header-bg)',
                    borderBottom: '1px solid var(--table-border)',
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--text-normal)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: '#f87171', opacity: 0.8 }} />
                  Overdue ({filteredOverdue.length})
                </div>

                {filteredOverdue.map((p: any) => (
                  <ProblemRevisionRow key={p.id} problem={p} topicWidth={dueTopicWidth} onRevised={handleRevised} onToast={showToast} />
                ))}
              </div>
            )}

            {/* Due Today Section */}
            {filteredDueToday.length > 0 && (
              <div>
                {filteredOverdue.length > 0 && (
                  <div
                    style={{
                      padding: '8px 16px',
                      background: 'var(--daily-section-bg)',
                      borderBottom: '1px solid var(--table-border)',
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--text-dim)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    Due Today ({filteredDueToday.length})
                  </div>
                )}
                {filteredDueToday.map((p: any) => (
                  <ProblemRevisionRow key={p.id} problem={p} topicWidth={dueTopicWidth} onRevised={handleRevised} onToast={showToast} />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Completed Today Section */}
      {mounted && (
        <CompletedSection
          problems={completedList}
          onUndo={handleUndo}
          onChangeConfidence={handleChangeConfidence}
        />
      )}

      {/* Heatmap Section */}
      <div style={{ marginTop: 40 }}>
        <ContributionHeatmap activity={Array.isArray(activity) ? activity : []} />
      </div>

      {/* Hold Confirmation Modal */}
      <HoldConfirmModal
        open={showHoldModal}
        loading={holdMutating}
        dueTodayCount={dueCount}
        dueTomorrowCount={dueTomorrowCount}
        upcomingCount={dueDayAfterCount + upcomingLaterCount}
        onConfirm={handleConfirmHold}
        onClose={() => setShowHoldModal(false)}
      />
    </div>
  );
}

