'use client';

import { useState, useEffect } from 'react';

type StatsStripProps = {
  streak: number;
  totalProblems: number;
  masteredCount: number;
  dueCount: number;
  overdueCount?: number;
  todayCompleted?: boolean;
  isOnHold?: boolean;
  dailyTarget?: number;
  completedTodayCount?: number;
};

export function StatsStrip({
  streak,
  totalProblems,
  masteredCount,
  dueCount,
  overdueCount = 0,
  todayCompleted = false,
  isOnHold = false,
  dailyTarget = 5,
  completedTodayCount = 0,
}: StatsStripProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const displayStreak = mounted ? streak : 0;
  const displayTotal = mounted ? totalProblems : 0;
  const displayMastered = mounted ? masteredCount : 0;
  const displayDue = mounted ? dueCount : 0;
  const displayOverdue = mounted ? overdueCount : 0;
  const isFlameLit = mounted && (streak > 0 || todayCompleted || isOnHold);

  return (
    <div style={{ marginBottom: 28 }}>
      {/* Minimalist Hero Streak Display */}
      <div
        title="Finish all due problems today to keep your streak alive. Going away? Use Hold revisions."
        style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 8, flexWrap: 'wrap', cursor: 'help', width: 'fit-content' }}
      >
        <span style={{ fontSize: 28, filter: isFlameLit ? 'none' : 'grayscale(1) opacity(0.4)', transition: 'filter 0.2s' }}>
          🔥
        </span>
        <span
          style={{
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: 38,
            fontWeight: 700,
            color: 'var(--foreground)',
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}
        >
          {displayStreak}
        </span>
        <span style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-dim)', letterSpacing: '-0.01em' }}>
          day streak
        </span>
        {mounted && isOnHold && (
          <span
            style={{
              alignSelf: 'center',
              fontSize: 11,
              fontFamily: 'var(--font-geist-mono), monospace',
              color: '#fb923c',
              background: 'rgba(251, 146, 60, 0.1)',
              border: '1px solid rgba(251, 146, 60, 0.25)',
              borderRadius: 9999,
              padding: '2px 8px',
              lineHeight: 1.4,
            }}
          >
            Protected
          </span>
        )}
      </div>

      {/* Clean secondary inline metadata */}
      <div data-stats-strip style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: 'var(--text-dim)' }}>
        {mounted && isOnHold ? (
          <span style={{ color: '#fb923c', fontWeight: 500 }}>Queue paused</span>
        ) : (
          <span>
            <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontWeight: 600, color: 'var(--text-strong)' }}>
              {displayDue}
            </span>{' '}
            due today {displayOverdue > 0 && <span style={{ color: 'var(--text-muted)' }}>({displayOverdue} overdue)</span>}
          </span>
        )}
        <span style={{ color: 'var(--text-faint)' }}>·</span>
        <span>
          <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontWeight: 600, color: 'var(--text-strong)' }}>
            {displayTotal}
          </span>{' '}
          total problems
        </span>
        <span style={{ color: 'var(--text-faint)' }}>·</span>
        <span>
          <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontWeight: 600, color: 'var(--text-strong)' }}>
            {displayMastered}
          </span>{' '}
          mastered
        </span>
        {mounted && dailyTarget > 0 && (
          <>
            <span style={{ color: 'var(--text-faint)' }}>·</span>
            <span title="Configured in Settings → Daily Revision Goal">
              goal{' '}
              <span
                style={{
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontWeight: 600,
                  color: completedTodayCount >= dailyTarget ? 'var(--success)' : 'var(--text-strong)',
                }}
              >
                {completedTodayCount}/{dailyTarget}
              </span>
            </span>
          </>
        )}
      </div>
    </div>
  );
}





