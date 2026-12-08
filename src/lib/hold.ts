/**
 * hold.ts — Pure utilities for Revision Hold ("Pause / Vacation Mode").
 *
 * When a user puts revisions on hold, their schedule is frozen:
 * - While paused, due dates and streaks remain intact.
 * - On resume, active problems shift forward by the exact number of calendar
 *   days elapsed since the hold began (in the user's local timezone).
 */

export const MS_PER_DAY = 86_400_000;
const ARCHIVE_YEAR_THRESHOLD = 2090;

/**
 * Returns an integer day index in the user's local timezone.
 * `tzOffsetMinutes` follows JS `Date.prototype.getTimezoneOffset()` semantics
 * (`UTC - local` in minutes, e.g. -330 for IST +05:30, +300 for EST -05:00).
 */
export function getCalendarDayIndex(date: Date, tzOffsetMinutes = 0): number {
  const localMs = date.getTime() - tzOffsetMinutes * 60_000;
  return Math.floor(localMs / MS_PER_DAY);
}

/**
 * Whole calendar-day difference (`toDate - fromDate`) in the given timezone.
 */
export function calendarDayDiff(fromDate: Date, toDate: Date, tzOffsetMinutes = 0): number {
  return getCalendarDayIndex(toDate, tzOffsetMinutes) - getCalendarDayIndex(fromDate, tzOffsetMinutes);
}

/**
 * Returns a new Date shifted forward/backward by `days * 24h` without mutating `date`.
 */
export function shiftDateByDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/**
 * Sentinel archive dates (e.g. 2099-12-31) should never be shifted.
 */
export function isArchiveSentinelDate(date: Date): boolean {
  return date.getUTCFullYear() >= ARCHIVE_YEAR_THRESHOLD;
}

export type EffectiveShiftInput = {
  holdStartedAt: Date;
  resumedAt: Date;
  tzOffsetMinutes: number;
  problemStatus: string;
  nextRevisionAt: Date;
  createdAt: Date;
  latestRevisedAt?: Date | null;
};

/**
 * Computes how many calendar days an individual problem's `nextRevisionAt`
 * should shift when a revision hold ends.
 *
 * - Non-ACTIVE problems (MASTERED / RETIRED) and archive sentinel dates return 0.
 * - Pre-existing problems shift by the full hold duration (`resumedAt - holdStartedAt`).
 * - Problems created or manually revised during the hold shift only by the days
 *   elapsed since that creation/revision, so their countdown isn't over-extended.
 */
export function computeEffectiveShiftDays(input: EffectiveShiftInput): number {
  const {
    holdStartedAt,
    resumedAt,
    tzOffsetMinutes,
    problemStatus,
    nextRevisionAt,
    createdAt,
    latestRevisedAt,
  } = input;

  if (problemStatus !== 'ACTIVE') return 0;
  if (isArchiveSentinelDate(nextRevisionAt)) return 0;

  const anchorMs = Math.max(
    holdStartedAt.getTime(),
    createdAt.getTime(),
    latestRevisedAt ? latestRevisedAt.getTime() : 0
  );

  const shiftDays = calendarDayDiff(new Date(anchorMs), resumedAt, tzOffsetMinutes);
  return Math.max(0, shiftDays);
}

export function toLocalDateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export type HoldPeriod = {
  startedAt: Date;
  endedAt: Date | null;
};

/**
 * Calculates the user's current daily streak while bridging any days covered
 * by a `RevisionHold`.
 *
 * - Active hold (`endedAt === null`): protects `[startDay .. todayDay]` inclusive.
 * - Completed hold (`endedAt !== null`): protects `[startDay .. endDay)` so the
 *   resume day itself is a normal active day where the user can continue their streak.
 * - Hold days never increment the streak; they only prevent the streak from resetting.
 */
export function calculateStreakWithHolds(params: {
  activeDates: Set<string>;
  holds: HoldPeriod[];
  today?: Date;
}): { currentStreak: number; todayCompleted: boolean } {
  const { activeDates, holds } = params;
  const today = params.today ? new Date(params.today) : new Date();
  const todayDay = startOfLocalDay(today);
  const todayKey = toLocalDateKey(todayDay);

  const yesterdayDay = new Date(todayDay);
  yesterdayDay.setDate(yesterdayDay.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterdayDay);

  const isDayOnHold = (day: Date): boolean => {
    const t = day.getTime();
    for (const h of holds) {
      const start = startOfLocalDay(h.startedAt).getTime();
      if (h.endedAt === null) {
        if (t >= start && t <= todayDay.getTime()) return true;
      } else {
        const end = startOfLocalDay(h.endedAt).getTime();
        if (t >= start && t < end) return true;
      }
    }
    return false;
  };

  const todayCompleted = activeDates.has(todayKey);
  const yesterdayProtected = activeDates.has(yesterdayKey) || isDayOnHold(yesterdayDay);

  if (!todayCompleted && !yesterdayProtected) {
    return { currentStreak: 0, todayCompleted: false };
  }

  let streak = 0;
  const cursor = new Date(todayDay);
  if (!todayCompleted) {
    cursor.setDate(cursor.getDate() - 1);
  }

  const MAX_LOOKBACK_DAYS = 3650;
  for (let i = 0; i < MAX_LOOKBACK_DAYS; i++) {
    const key = toLocalDateKey(cursor);
    if (activeDates.has(key)) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }
    if (isDayOnHold(cursor)) {
      cursor.setDate(cursor.getDate() - 1);
      continue;
    }
    break;
  }

  return { currentStreak: streak, todayCompleted };
}
