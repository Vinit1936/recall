import { describe, it, expect } from 'vitest';
import {
  computeAdminUserRow,
  computeAdminSummary,
  computeAdminOverview,
  sortAdminUsers,
  computeLongestStreak,
} from './admin-metrics';

describe('admin metrics & sorting', () => {
  const now = new Date('2026-12-08T12:00:00.000Z');

  it('computes active days, comeback cadence, problem/revision breakdowns, and last active', () => {
    const row = computeAdminUserRow(
      {
        id: 'u1',
        name: 'Alice',
        email: 'alice@example.com',
        image: null,
        emailVerified: new Date('2026-12-01T10:00:00.000Z'),
        hasPassword: false,
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        providers: ['google'],
        customColumnsCount: 2,
        holds: [],
        problems: [
          {
            id: 'p1',
            platform: 'LEETCODE',
            difficulty: 'MEDIUM',
            status: 'ACTIVE',
            isFavorite: true,
            nextRevisionAt: new Date('2026-12-07T10:00:00.000Z'), // overdue
            createdAt: new Date('2026-12-02T10:00:00.000Z'),
            updatedAt: new Date('2026-12-06T10:00:00.000Z'),
          },
          {
            id: 'p2',
            platform: 'CODEFORCES',
            difficulty: 'HARD',
            status: 'MASTERED',
            isFavorite: false,
            nextRevisionAt: new Date('2026-12-20T10:00:00.000Z'),
            createdAt: new Date('2026-12-04T10:00:00.000Z'),
            updatedAt: new Date('2026-12-08T09:00:00.000Z'),
          },
        ],
        revisions: [
          {
            revisedAt: new Date('2026-12-06T10:00:00.000Z'),
            confidence: 'SHAKY',
            type: 'REGULAR',
          },
          {
            revisedAt: new Date('2026-12-08T09:00:00.000Z'),
            confidence: 'CLEAN',
            type: 'REGULAR',
          },
        ],
        streakLogs: [],
      },
      now
    );

    expect(row.problemsCount).toBe(2);
    expect(row.activeProblemsCount).toBe(1);
    expect(row.masteredCount).toBe(1);
    expect(row.overdueCount).toBe(1);
    expect(row.dueCount).toBe(1);
    expect(row.revisionsCount).toBe(2);
    expect(row.cleanCount).toBe(1);
    expect(row.shakyCount).toBe(1);
    expect(row.platforms).toEqual({ LEETCODE: 1, CODEFORCES: 1 });
    expect(row.difficulties).toEqual({ EASY: 0, MEDIUM: 1, HARD: 1 });
    // Distinct active days: Dec 2, Dec 4, Dec 6, Dec 8 => 4 days, span = 6 days => 6 / 3 = 2.0 days
    expect(row.activeDaysCount).toBe(4);
    expect(row.avgDaysBetweenVisits).toBe(2);
    expect(row.maxGapDays).toBe(2);
    expect(row.lastActivityType).toBe('Revised');
    expect(row.lastActiveAt).toBe('2026-12-08T09:00:00.000Z');
    expect(row.currentStreak).toBe(1);
    expect(row.last7DaysActive).toEqual([true, false, true, false, true, false, true]);
  });

  it('bridges longest streak across hold periods without inflating streak count', () => {
    const activeDates = new Set(['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-06']);
    const holds = [
      {
        startedAt: new Date(2026, 11, 3, 9, 0),
        endedAt: new Date(2026, 11, 5, 9, 0),
      },
    ];
    expect(computeLongestStreak(activeDates, holds, now)).toBe(4);
  });

  it('computes global summary and sorts null lastActiveAt / cadence values to the bottom', () => {
    const activeUser = computeAdminUserRow(
      {
        id: 'u1',
        name: 'Bob',
        email: 'bob@example.com',
        image: null,
        emailVerified: new Date('2026-12-05T10:00:00.000Z'),
        hasPassword: true,
        createdAt: new Date('2026-12-05T10:00:00.000Z'),
        providers: ['credentials'],
        customColumnsCount: 0,
        holds: [],
        problems: [
          {
            id: 'p1',
            platform: 'LEETCODE',
            difficulty: 'EASY',
            status: 'ACTIVE',
            isFavorite: false,
            nextRevisionAt: new Date('2026-12-12T10:00:00.000Z'),
            createdAt: new Date('2026-12-05T10:00:00.000Z'),
            updatedAt: new Date('2026-12-05T10:00:00.000Z'),
          },
        ],
        revisions: [
          {
            revisedAt: new Date('2026-12-07T10:00:00.000Z'),
            confidence: 'CLEAN',
            type: 'REGULAR',
          },
        ],
        streakLogs: [],
      },
      now
    );

    const dormantUser = computeAdminUserRow(
      {
        id: 'u2',
        name: null,
        email: 'dormant@example.com',
        image: null,
        emailVerified: null,
        hasPassword: true,
        createdAt: new Date('2026-11-01T10:00:00.000Z'),
        providers: ['credentials'],
        customColumnsCount: 0,
        holds: [],
        problems: [],
        revisions: [],
        streakLogs: [],
      },
      now
    );

    const summary = computeAdminSummary([activeUser, dormantUser], now);
    expect(summary.totalUsers).toBe(2);
    expect(summary.verifiedUsers).toBe(1);
    expect(summary.newLast7d).toBe(1);
    expect(summary.activeLast7d).toBe(1);
    expect(summary.returningUsersCount).toBe(1);
    expect(summary.totalProblems).toBe(1);
    expect(summary.totalRevisions).toBe(1);

    // Both asc and desc keep never-active / null cadence users at the bottom
    expect(sortAdminUsers([dormantUser, activeUser], 'lastActiveAt', 'desc').map((u) => u.id)).toEqual([
      'u1',
      'u2',
    ]);
    expect(sortAdminUsers([dormantUser, activeUser], 'lastActiveAt', 'asc').map((u) => u.id)).toEqual([
      'u1',
      'u2',
    ]);
  });

  it('computes 30-day overview series, platform/confidence/difficulty totals, and global feed', () => {
    const sampleRow = computeAdminUserRow(
      {
        id: 'u1',
        name: 'Bob',
        email: 'bob@example.com',
        image: null,
        emailVerified: new Date('2026-12-06T10:00:00.000Z'),
        hasPassword: true,
        createdAt: new Date('2026-12-06T10:00:00.000Z'),
        providers: ['google'],
        customColumnsCount: 0,
        holds: [],
        problems: [],
        revisions: [],
        streakLogs: [],
      },
      now
    );

    const overview = computeAdminOverview({
      rows: [sampleRow],
      userMap: new Map([['u1', { name: 'Bob', email: 'bob@example.com' }]]),
      problems: [
        {
          id: 'p1',
          userId: 'u1',
          title: 'Two Sum',
          platform: 'LEETCODE',
          difficulty: 'EASY',
          createdAt: new Date('2026-12-07T10:00:00.000Z'),
        },
      ],
      revisions: [
        {
          id: 'r1',
          revisedAt: new Date('2026-12-08T09:00:00.000Z'),
          confidence: 'CLEAN',
          stepBefore: 0,
          stepAfter: 1,
          problem: { userId: 'u1', title: 'Two Sum' },
        },
      ],
      holds: [],
      now,
    });

    expect(overview.dailySeries).toHaveLength(30);
    expect(overview.dailySeries[overview.dailySeries.length - 1]).toMatchObject({
      date: '2026-12-08',
      revisions: 1,
      activeUsers: 1,
    });
    expect(overview.platformTotals).toEqual([{ platform: 'LEETCODE', count: 1 }]);
    expect(overview.confidenceTotals).toEqual({ CLEAN: 1, SHAKY: 0, STRUGGLED: 0 });
    expect(overview.difficultyTotals).toEqual({ EASY: 1, MEDIUM: 0, HARD: 0 });
    expect(overview.recentFeed.map((e) => e.kind)).toEqual([
      'REVISION',
      'PROBLEM_ADDED',
      'SIGNED_UP',
    ]);
  });
});
