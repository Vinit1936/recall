'use client';

import useSWR, { useSWRConfig } from 'swr';
import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { Pause } from 'lucide-react';
import { GuestLoginBar } from '@/components/app/guest-login-bar';
import { getGuestPreviewProblems } from '@/lib/guest-preview';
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

export default function DailyRevisionPage() {
  const { data: session, status: sessionStatus } = useSession();
  const isAuthenticated = Boolean(session?.user);
  const isGuest = sessionStatus === 'unauthenticated' || (sessionStatus !== 'loading' && !session?.user);

  const { mutate } = useSWRConfig();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

  const dueUrl = mounted && isAuthenticated ? `/api/problems/due?before=${endOfToday.toISOString()}` : null;
  const revisedUrl = mounted && isAuthenticated ? `/api/problems/revised-today?before=${endOfToday.toISOString()}` : null;

  const { data: dueProblems, isLoading: dueLoading } = useSWR(dueUrl, fetcher);
  const { data: revisedProblems } = useSWR(revisedUrl, fetcher);
  const { data: allProblems } = useSWR(isAuthenticated ? '/api/problems' : null, fetcher);
  const { data: streakData } = useSWR(isAuthenticated ? '/api/streak' : null, fetcher);
  const { data: activity } = useSWR(isAuthenticated ? '/api/activity' : null, fetcher);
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

  const isDailyLoading = isGuest ? !mounted : !mounted || holdLoading || (dueLoading && !dueProblems);

  const promptDailyLogin = useCallback(() => {
    toast.info('Login to continue', {
      id: 'daily-guest-login',
      description: 'Sign in to log confidence ratings and keep your streak alive.',
      action: {
        label: 'Login →',
        onClick: () => {
          window.location.href = '/auth/login?callbackUrl=%2Fdaily';
        },
      },
    });
  }, []);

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

  const guestPreviewProblems =
    isGuest && mounted ? getGuestPreviewProblems(todayMidnight.getTime()) : [];
  const rawDueList = isGuest
    ? guestPreviewProblems.filter((p) => p.status === 'ACTIVE' && p.nextRevisionAt && new Date(p.nextRevisionAt) <= endOfToday)
    : Array.isArray(dueProblems)
      ? dueProblems
      : [];
  const completedList = !isGuest && mounted && Array.isArray(revisedProblems) ? revisedProblems : [];
  const allList = isGuest ? guestPreviewProblems : Array.isArray(allProblems) ? allProblems : [];

  // Overdue: strictly before today's start
  const overdue = rawDueList.filter((p: any) => new Date(p.nextRevisionAt) < todayMidnight);
  // Due Today: between today's start and today's end (never includes tomorrow)
  const dueToday = rawDueList.filter((p: any) => {
    const d = new Date(p.nextRevisionAt);
    return d >= todayMidnight && d <= endOfToday;
  });

  const activeDueList = [...overdue, ...dueToday];

  const totalProblems = allList.length;
  const masteredCount = allList.filter((p: any) => p.status === 'MASTERED').length;
  const dueCount = activeDueList.length;
  const streak = isGuest ? 14 : streakData?.currentStreak ?? 0;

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
    activeDueList.map((p: any) => p.topic ?? ''),
    { minWidth: 116, maxWidth: 280, cellPaddingPx: 14 }
  );
  const hasFinishedAll = (activeDueList.length > 0 && unrevisedDue.length === 0) || (activeDueList.length === 0 && completedList.length > 0);
  const dateLabel = format(today, 'EEEE, MMMM d');

  return (
    <div style={{ maxWidth: 1150, margin: '0 auto', paddingBottom: 48 }}>
      {/* Notion-style Page Header */}
      <div data-daily-header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 style={{ fontSize: 24, fontWeight: 600, color: 'var(--foreground)', margin: 0, letterSpacing: '-0.01em' }}>
            Daily Revision
          </h1>
          {isGuest && (
            <span
              style={{
                fontFamily: 'var(--font-geist-mono), monospace',
                fontSize: 10.5,
                fontWeight: 600,
                color: '#F7981E',
                background: 'rgba(247, 152, 30, 0.1)',
                border: '1px solid rgba(247, 152, 30, 0.25)',
                borderRadius: 4,
                padding: '1px 6px',
                letterSpacing: '0.02em',
              }}
            >
              Sample Data
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span suppressHydrationWarning style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 13, color: 'var(--text-muted)' }}>
            {dateLabel}
          </span>
          {mounted && !isGuest && !isOnHold && (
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

      {/* Guest Login Bar */}
      {isGuest && (
        <GuestLoginBar
          title="Showing a demo queue"
          message="Sign in to rate your own solved problems and build a real daily streak."
          callbackUrl="/daily"
        />
      )}

      {/* Minimal Inline Metadata Strip */}
      <StatsStrip
        streak={streak}
        totalProblems={totalProblems}
        masteredCount={masteredCount}
        dueCount={dueCount}
        overdueCount={overdue.length}
        todayCompleted={streakData?.todayCompleted || completedList.length > 0}
        isOnHold={isOnHold}
      />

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
                {overdue.length > 0 && (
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
                      Overdue ({overdue.length})
                    </div>

                    {overdue.map((p: any) => (
                      <ProblemRevisionRow
                        key={p.id}
                        problem={p}
                        topicWidth={dueTopicWidth}
                        onRevised={handleRevised}
                        onToast={showToast}
                        onRequireAuth={isGuest ? promptDailyLogin : undefined}
                      />
                    ))}
                  </div>
                )}

                {/* Due Today Section */}
                {dueToday.length > 0 && (
                  <div>
                    {overdue.length > 0 && (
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
                        Due Today ({dueToday.length})
                      </div>
                    )}
                    {dueToday.map((p: any) => (
                      <ProblemRevisionRow
                        key={p.id}
                        problem={p}
                        topicWidth={dueTopicWidth}
                        onRevised={handleRevised}
                        onToast={showToast}
                        onRequireAuth={isGuest ? promptDailyLogin : undefined}
                      />
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Completed Today Section */}
          {mounted && !isGuest && (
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

