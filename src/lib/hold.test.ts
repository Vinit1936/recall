import { describe, it, expect } from 'vitest';
import {
  calendarDayDiff,
  shiftDateByDays,
  computeEffectiveShiftDays,
  calculateStreakWithHolds,
} from './hold';

describe('hold scheduling helpers', () => {
  it('preserves exact relative due dates for the issue #29 scenario (5 tomorrow, 10 day after, 3-day hold)', () => {
    // Pause on Dec 8 at 10:00 AM IST (UTC+5:30 => tzOffsetMinutes = -330)
    const holdStartedAt = new Date('2026-12-08T04:30:00.000Z');
    // Resume on Dec 11 at 08:00 AM IST (only 2d 22h elapsed, but 3 calendar days!)
    const resumedAt = new Date('2026-12-11T02:30:00.000Z');
    const tzOffsetMinutes = -330;

    const tomorrowProblemDue = new Date('2026-12-09T04:30:00.000Z');
    const dayAfterProblemDue = new Date('2026-12-10T04:30:00.000Z');
    const createdAt = new Date('2026-12-05T04:30:00.000Z');

    const shiftTomorrow = computeEffectiveShiftDays({
      holdStartedAt,
      resumedAt,
      tzOffsetMinutes,
      problemStatus: 'ACTIVE',
      nextRevisionAt: tomorrowProblemDue,
      createdAt,
    });
    const shiftDayAfter = computeEffectiveShiftDays({
      holdStartedAt,
      resumedAt,
      tzOffsetMinutes,
      problemStatus: 'ACTIVE',
      nextRevisionAt: dayAfterProblemDue,
      createdAt,
    });

    expect(shiftTomorrow).toBe(3);
    expect(shiftDayAfter).toBe(3);

    // After resuming on Dec 11:
    // - 5 problems are due Dec 12 ("tomorrow")
    // - 10 problems are due Dec 13 ("day after tomorrow")
    const newTomorrowDue = shiftDateByDays(tomorrowProblemDue, shiftTomorrow);
    const newDayAfterDue = shiftDateByDays(dayAfterProblemDue, shiftDayAfter);

    expect(calendarDayDiff(resumedAt, newTomorrowDue, tzOffsetMinutes)).toBe(1);
    expect(calendarDayDiff(resumedAt, newDayAfterDue, tzOffsetMinutes)).toBe(2);
  });

  it('handles UTC midnight boundary accurately in negative/positive timezones', () => {
    // 11:30 PM IST Dec 8 -> 01:00 AM IST Dec 9 is 1 calendar day in IST even though 1.5h elapsed
    const dec8LateIST = new Date('2026-12-08T18:00:00.000Z');
    const dec9EarlyIST = new Date('2026-12-08T19:30:00.000Z');
    expect(calendarDayDiff(dec8LateIST, dec9EarlyIST, -330)).toBe(1);
    expect(calendarDayDiff(dec8LateIST, dec9EarlyIST, 0)).toBe(0);
  });

  it('returns 0 shift days for same-day pause and resume', () => {
    const start = new Date('2026-12-08T09:00:00.000Z');
    const end = new Date('2026-12-08T21:00:00.000Z');
    const shift = computeEffectiveShiftDays({
      holdStartedAt: start,
      resumedAt: end,
      tzOffsetMinutes: 0,
      problemStatus: 'ACTIVE',
      nextRevisionAt: new Date('2026-12-09T09:00:00.000Z'),
      createdAt: new Date('2026-12-05T09:00:00.000Z'),
    });
    expect(shift).toBe(0);
  });

  it('does not shift MASTERED, RETIRED, or archived 2099 problems', () => {
    const start = new Date('2026-12-08T09:00:00.000Z');
    const end = new Date('2026-12-12T09:00:00.000Z');
    const createdAt = new Date('2026-12-01T09:00:00.000Z');

    expect(
      computeEffectiveShiftDays({
        holdStartedAt: start,
        resumedAt: end,
        tzOffsetMinutes: 0,
        problemStatus: 'MASTERED',
        nextRevisionAt: new Date('2026-12-10T09:00:00.000Z'),
        createdAt,
      })
    ).toBe(0);

    expect(
      computeEffectiveShiftDays({
        holdStartedAt: start,
        resumedAt: end,
        tzOffsetMinutes: 0,
        problemStatus: 'RETIRED',
        nextRevisionAt: new Date('2026-12-10T09:00:00.000Z'),
        createdAt,
      })
    ).toBe(0);

    expect(
      computeEffectiveShiftDays({
        holdStartedAt: start,
        resumedAt: end,
        tzOffsetMinutes: 0,
        problemStatus: 'ACTIVE',
        nextRevisionAt: new Date('2099-12-31T00:00:00.000Z'),
        createdAt,
      })
    ).toBe(0);
  });

  it('shifts problems created during a hold only from their creation day', () => {
    const holdStartedAt = new Date('2026-12-08T09:00:00.000Z');
    const createdDuringHold = new Date('2026-12-10T09:00:00.000Z');
    const resumedAt = new Date('2026-12-12T09:00:00.000Z');

    const shift = computeEffectiveShiftDays({
      holdStartedAt,
      resumedAt,
      tzOffsetMinutes: 0,
      problemStatus: 'ACTIVE',
      nextRevisionAt: new Date('2026-12-13T09:00:00.000Z'),
      createdAt: createdDuringHold,
    });

    // Created Dec 10, resumed Dec 12 => +2 days so it's due Dec 15 (+3d from Dec 12)
    expect(shift).toBe(2);
  });
});

describe('calculateStreakWithHolds', () => {
  it('preserves an existing streak across an active hold without inflating it', () => {
    const activeDates = new Set(['2026-12-06', '2026-12-07', '2026-12-08']);
    const holds = [{ startedAt: new Date(2026, 11, 8, 12, 0), endedAt: null }];
    const today = new Date(2026, 11, 11, 10, 0); // Dec 11, still on hold

    const res = calculateStreakWithHolds({ activeDates, holds, today });
    expect(res).toEqual({ currentStreak: 3, todayCompleted: false });
  });

  it('preserves streak on resume day and increments when user revises that day', () => {
    const holds = [
      {
        startedAt: new Date(2026, 11, 8, 12, 0),
        endedAt: new Date(2026, 11, 11, 9, 0),
      },
    ];
    const today = new Date(2026, 11, 11, 10, 0);

    // Before revising on Dec 11
    const beforeRevise = calculateStreakWithHolds({
      activeDates: new Set(['2026-12-06', '2026-12-07', '2026-12-08']),
      holds,
      today,
    });
    expect(beforeRevise).toEqual({ currentStreak: 3, todayCompleted: false });

    // After revising on Dec 11
    const afterRevise = calculateStreakWithHolds({
      activeDates: new Set(['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-11']),
      holds,
      today,
    });
    expect(afterRevise).toEqual({ currentStreak: 4, todayCompleted: true });
  });

  it('resets streak if user skips the resume day and checks the next day', () => {
    const holds = [
      {
        startedAt: new Date(2026, 11, 8, 12, 0),
        endedAt: new Date(2026, 11, 11, 9, 0),
      },
    ];
    // Dec 12: Dec 11 was after hold ended and had no revision
    const res = calculateStreakWithHolds({
      activeDates: new Set(['2026-12-06', '2026-12-07', '2026-12-08']),
      holds,
      today: new Date(2026, 11, 12, 10, 0),
    });
    expect(res).toEqual({ currentStreak: 0, todayCompleted: false });
  });

  it('returns 0 when user had no streak before the hold', () => {
    const holds = [{ startedAt: new Date(2026, 11, 8, 12, 0), endedAt: null }];
    const res = calculateStreakWithHolds({
      activeDates: new Set(),
      holds,
      today: new Date(2026, 11, 11, 10, 0),
    });
    expect(res).toEqual({ currentStreak: 0, todayCompleted: false });
  });
});
