import {
  calculateStreakWithHolds,
  isArchiveSentinelDate,
  shiftDateByDays,
  calendarDayDiff,
  toLocalDateKey,
  type HoldPeriod,
} from './hold';

export type AdminSortKey =
  | 'createdAt'
  | 'lastActiveAt'
  | 'name'
  | 'email'
  | 'problemsCount'
  | 'revisionsCount'
  | 'activeDaysCount'
  | 'avgDaysBetweenVisits'
  | 'currentStreak'
  | 'longestStreak'
  | 'masteredCount'
  | 'overdueCount';

export type AdminUserRow = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  emailVerified: string | null;
  createdAt: string;
  providers: string[];
  hasPassword: boolean;
  customColumnsCount: number;
  problemsCount: number;
  activeProblemsCount: number;
  masteredCount: number;
  retiredCount: number;
  favoriteCount: number;
  dueCount: number;
  overdueCount: number;
  revisionsCount: number;
  cleanCount: number;
  shakyCount: number;
  struggledCount: number;
  platforms: Record<string, number>;
  difficulties: { EASY: number; MEDIUM: number; HARD: number };
  activeDaysCount: number;
  activeDaysLast7: number;
  activeDaysLast30: number;
  last7DaysActive: boolean[];
  avgDaysBetweenVisits: number | null;
  maxGapDays: number | null;
  currentStreak: number;
  longestStreak: number;
  lastActiveAt: string | null;
  lastActivityType: 'Revised' | 'Added problem' | 'Put on hold' | 'Signed up';
  isOnHold: boolean;
  activeHoldStartedAt: string | null;
  holdCount: number;
};

export type AdminSummary = {
  totalUsers: number;
  verifiedUsers: number;
  newLast7d: number;
  newLast30d: number;
  activeLast7d: number;
  activeLast30d: number;
  returningUsersCount: number;
  usersWithProblemsCount: number;
  usersWithRevisionsCount: number;
  usersOnHoldCount: number;
  totalProblems: number;
  totalRevisions: number;
  totalMastered: number;
  powerUsersCount: number;
};

export type DailyPulsePoint = {
  date: string;
  signups: number;
  activeUsers: number;
  revisions: number;
  problemsAdded: number;
};

export type GlobalActivityEvent = {
  id: string;
  userId: string;
  userName: string | null;
  userEmail: string;
  kind: 'REVISION' | 'PROBLEM_ADDED' | 'HOLD_STARTED' | 'SIGNED_UP';
  at: string;
  title: string;
  detail: string;
};

export type AdminOverview = {
  dailySeries: DailyPulsePoint[];
  platformTotals: Array<{ platform: string; count: number }>;
  confidenceTotals: { CLEAN: number; SHAKY: number; STRUGGLED: number };
  difficultyTotals: { EASY: number; MEDIUM: number; HARD: number };
  recentFeed: GlobalActivityEvent[];
};

export type RawAdminUserInput = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  emailVerified: Date | null;
  hasPassword: boolean;
  createdAt: Date;
  providers: string[];
  customColumnsCount: number;
  holds: Array<{ startedAt: Date; endedAt: Date | null }>;
  problems: Array<{
    id: string;
    platform: string;
    difficulty: string;
    status: string;
    isFavorite: boolean;
    nextRevisionAt: Date;
    createdAt: Date;
    updatedAt: Date;
  }>;
  revisions: Array<{
    revisedAt: Date;
    confidence: string;
    type: string;
  }>;
  streakLogs: Array<{
    date: Date;
    completed: boolean;
  }>;
};

const MS_PER_DAY = 86_400_000;

function parseDateKeyToUtcNoon(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function computeLongestStreak(activeDates: Set<string>, holds: HoldPeriod[], today: Date): number {
  if (activeDates.size === 0) return 0;

  const sortedKeys = Array.from(activeDates).sort();
  const todayUtcNoon = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0));

  const isKeyOnHold = (dayUtcNoon: Date): boolean => {
    const dayTime = dayUtcNoon.getTime();
    for (const h of holds) {
      const start = Date.UTC(h.startedAt.getFullYear(), h.startedAt.getMonth(), h.startedAt.getDate(), 12, 0, 0);
      if (h.endedAt === null) {
        if (dayTime >= start && dayTime <= todayUtcNoon.getTime()) return true;
      } else {
        const end = Date.UTC(h.endedAt.getFullYear(), h.endedAt.getMonth(), h.endedAt.getDate(), 12, 0, 0);
        if (dayTime >= start && dayTime < end) return true;
      }
    }
    return false;
  };

  let best = 0;
  let current = 0;
  let prevDayMs: number | null = null;

  for (const key of sortedKeys) {
    const dayDate = parseDateKeyToUtcNoon(key);
    const dayMs = dayDate.getTime();

    if (prevDayMs === null) {
      current = 1;
    } else {
      const diffDays = Math.round((dayMs - prevDayMs) / MS_PER_DAY);
      if (diffDays === 1) {
        current++;
      } else if (diffDays > 1) {
        let bridged = true;
        for (let step = 1; step < diffDays; step++) {
          const between = new Date(prevDayMs + step * MS_PER_DAY);
          if (!isKeyOnHold(between)) {
            bridged = false;
            break;
          }
        }
        current = bridged ? current + 1 : 1;
      }
    }

    if (current > best) best = current;
    prevDayMs = dayMs;
  }

  return best;
}

export function computeAdminUserRow(user: RawAdminUserInput, now: Date = new Date()): AdminUserRow {
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const cutoff7d = new Date(now.getTime() - 7 * MS_PER_DAY);
  const cutoff30d = new Date(now.getTime() - 30 * MS_PER_DAY);

  const activeHold = user.holds.find((h) => h.endedAt === null) ?? null;
  const pausedDays = activeHold ? Math.max(0, calendarDayDiff(activeHold.startedAt, now, 0)) : 0;

  let activeProblemsCount = 0;
  let masteredCount = 0;
  let retiredCount = 0;
  let favoriteCount = 0;
  let dueCount = 0;
  let overdueCount = 0;
  const platforms: Record<string, number> = {};
  const difficulties = { EASY: 0, MEDIUM: 0, HARD: 0 };

  const activeDayKeys = new Set<string>();
  const streakActiveDates = new Set<string>();

  let latestRevAt: Date | null = null;
  let latestProbAt: Date | null = null;

  for (const p of user.problems) {
    if (p.status === 'ACTIVE') activeProblemsCount++;
    else if (p.status === 'MASTERED') masteredCount++;
    else if (p.status === 'RETIRED') retiredCount++;

    if (p.isFavorite) favoriteCount++;

    platforms[p.platform] = (platforms[p.platform] ?? 0) + 1;
    if (p.difficulty === 'EASY' || p.difficulty === 'MEDIUM' || p.difficulty === 'HARD') {
      difficulties[p.difficulty]++;
    }

    if (p.status === 'ACTIVE' && !isArchiveSentinelDate(p.nextRevisionAt)) {
      const effectiveDue = activeHold && pausedDays > 0 ? shiftDateByDays(p.nextRevisionAt, pausedDays) : p.nextRevisionAt;
      if (effectiveDue <= endOfToday) dueCount++;
      if (effectiveDue < todayMidnight) overdueCount++;
    }

    activeDayKeys.add(toLocalDateKey(p.createdAt));
    if (!latestProbAt || p.createdAt > latestProbAt) latestProbAt = p.createdAt;
  }

  let cleanCount = 0;
  let shakyCount = 0;
  let struggledCount = 0;

  for (const r of user.revisions) {
    if (r.confidence === 'CLEAN') cleanCount++;
    else if (r.confidence === 'SHAKY') shakyCount++;
    else if (r.confidence === 'STRUGGLED') struggledCount++;

    const key = toLocalDateKey(r.revisedAt);
    activeDayKeys.add(key);
    streakActiveDates.add(key);
    if (!latestRevAt || r.revisedAt > latestRevAt) latestRevAt = r.revisedAt;
  }

  for (const log of user.streakLogs) {
    if (log.completed) {
      const key = toLocalDateKey(log.date);
      activeDayKeys.add(key);
      streakActiveDates.add(key);
    }
  }

  let activeDaysLast7 = 0;
  let activeDaysLast30 = 0;
  const sortedDayMs = Array.from(activeDayKeys)
    .sort()
    .map((k) => parseDateKeyToUtcNoon(k).getTime());

  const cut7Key = toLocalDateKey(cutoff7d);
  const cut30Key = toLocalDateKey(cutoff30d);
  for (const key of activeDayKeys) {
    if (key >= cut7Key) activeDaysLast7++;
    if (key >= cut30Key) activeDaysLast30++;
  }

  // Last 7 days presence [today-6 .. today]
  const last7DaysActive: boolean[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(todayMidnight);
    d.setDate(d.getDate() - offset);
    last7DaysActive.push(activeDayKeys.has(toLocalDateKey(d)));
  }

  let avgDaysBetweenVisits: number | null = null;
  let maxGapDays: number | null = null;
  if (sortedDayMs.length >= 2) {
    const totalSpanDays = Math.round((sortedDayMs[sortedDayMs.length - 1] - sortedDayMs[0]) / MS_PER_DAY);
    avgDaysBetweenVisits = Number((totalSpanDays / (sortedDayMs.length - 1)).toFixed(1));
    let maxGap = 0;
    for (let i = 1; i < sortedDayMs.length; i++) {
      const gap = Math.round((sortedDayMs[i] - sortedDayMs[i - 1]) / MS_PER_DAY);
      if (gap > maxGap) maxGap = gap;
    }
    maxGapDays = maxGap;
  }

  const { currentStreak } = calculateStreakWithHolds({
    activeDates: streakActiveDates,
    holds: user.holds,
    today: now,
  });
  const longestStreak = computeLongestStreak(streakActiveDates, user.holds, now);

  let lastActiveAt: Date | null = null;
  let lastActivityType: AdminUserRow['lastActivityType'] = 'Signed up';

  const candidates: Array<{ date: Date | null; type: AdminUserRow['lastActivityType'] }> = [
    { date: latestRevAt, type: 'Revised' },
    { date: latestProbAt, type: 'Added problem' },
    { date: activeHold?.startedAt ?? null, type: 'Put on hold' },
  ];

  for (const c of candidates) {
    if (c.date && (!lastActiveAt || c.date > lastActiveAt)) {
      lastActiveAt = c.date;
      lastActivityType = c.type;
    }
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    emailVerified: user.emailVerified ? user.emailVerified.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    providers: user.providers,
    hasPassword: user.hasPassword,
    customColumnsCount: user.customColumnsCount,
    problemsCount: user.problems.length,
    activeProblemsCount,
    masteredCount,
    retiredCount,
    favoriteCount,
    dueCount,
    overdueCount,
    revisionsCount: user.revisions.length,
    cleanCount,
    shakyCount,
    struggledCount,
    platforms,
    difficulties,
    activeDaysCount: activeDayKeys.size,
    activeDaysLast7,
    activeDaysLast30,
    last7DaysActive,
    avgDaysBetweenVisits,
    maxGapDays,
    currentStreak,
    longestStreak,
    lastActiveAt: lastActiveAt ? lastActiveAt.toISOString() : null,
    lastActivityType,
    isOnHold: Boolean(activeHold),
    activeHoldStartedAt: activeHold ? activeHold.startedAt.toISOString() : null,
    holdCount: user.holds.length,
  };
}

export function computeAdminSummary(rows: AdminUserRow[], now: Date = new Date()): AdminSummary {
  const cutoff7dMs = now.getTime() - 7 * MS_PER_DAY;
  const cutoff30dMs = now.getTime() - 30 * MS_PER_DAY;

  let verifiedUsers = 0;
  let newLast7d = 0;
  let newLast30d = 0;
  let activeLast7d = 0;
  let activeLast30d = 0;
  let returningUsersCount = 0;
  let usersWithProblemsCount = 0;
  let usersWithRevisionsCount = 0;
  let usersOnHoldCount = 0;
  let totalProblems = 0;
  let totalRevisions = 0;
  let totalMastered = 0;
  let powerUsersCount = 0;

  for (const r of rows) {
    if (r.emailVerified) verifiedUsers++;
    const createdMs = new Date(r.createdAt).getTime();
    if (createdMs >= cutoff7dMs) newLast7d++;
    if (createdMs >= cutoff30dMs) newLast30d++;

    if (r.lastActiveAt) {
      const lastMs = new Date(r.lastActiveAt).getTime();
      if (lastMs >= cutoff7dMs) activeLast7d++;
      if (lastMs >= cutoff30dMs) activeLast30d++;
    }

    if (r.activeDaysCount >= 2) returningUsersCount++;
    if (r.problemsCount > 0) usersWithProblemsCount++;
    if (r.revisionsCount > 0) usersWithRevisionsCount++;
    if (r.isOnHold) usersOnHoldCount++;
    if (r.problemsCount >= 10 || r.revisionsCount >= 5) powerUsersCount++;

    totalProblems += r.problemsCount;
    totalRevisions += r.revisionsCount;
    totalMastered += r.masteredCount;
  }

  return {
    totalUsers: rows.length,
    verifiedUsers,
    newLast7d,
    newLast30d,
    activeLast7d,
    activeLast30d,
    returningUsersCount,
    usersWithProblemsCount,
    usersWithRevisionsCount,
    usersOnHoldCount,
    totalProblems,
    totalRevisions,
    totalMastered,
    powerUsersCount,
  };
}

export function computeAdminOverview(params: {
  rows: AdminUserRow[];
  userMap: Map<string, { name: string | null; email: string }>;
  problems: Array<{
    id: string;
    userId: string;
    title: string;
    platform: string;
    difficulty: string;
    createdAt: Date;
  }>;
  revisions: Array<{
    id: string;
    revisedAt: Date;
    confidence: string;
    stepBefore: number;
    stepAfter: number;
    problem: { userId: string; title: string };
  }>;
  holds: Array<{
    id: string;
    userId: string;
    startedAt: Date;
  }>;
  now?: Date;
}): AdminOverview {
  const { rows, userMap, problems, revisions, holds } = params;
  const now = params.now ?? new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Build 30-day daily pulse series
  const dayBuckets = new Map<
    string,
    { signups: number; activeSet: Set<string>; revisions: number; problemsAdded: number }
  >();
  const dayKeys: string[] = [];

  for (let i = 29; i >= 0; i--) {
    const d = new Date(todayMidnight);
    d.setDate(d.getDate() - i);
    const key = toLocalDateKey(d);
    dayKeys.push(key);
    dayBuckets.set(key, {
      signups: 0,
      activeSet: new Set(),
      revisions: 0,
      problemsAdded: 0,
    });
  }

  for (const r of rows) {
    const k = toLocalDateKey(new Date(r.createdAt));
    const b = dayBuckets.get(k);
    if (b) b.signups++;
  }

  const platformCountMap = new Map<string, number>();
  const difficultyTotals = { EASY: 0, MEDIUM: 0, HARD: 0 };

  for (const p of problems) {
    platformCountMap.set(p.platform, (platformCountMap.get(p.platform) ?? 0) + 1);
    if (p.difficulty === 'EASY' || p.difficulty === 'MEDIUM' || p.difficulty === 'HARD') {
      difficultyTotals[p.difficulty]++;
    }
    const k = toLocalDateKey(p.createdAt);
    const b = dayBuckets.get(k);
    if (b) {
      b.problemsAdded++;
      b.activeSet.add(p.userId);
    }
  }

  const confidenceTotals = { CLEAN: 0, SHAKY: 0, STRUGGLED: 0 };
  for (const rev of revisions) {
    if (rev.confidence === 'CLEAN' || rev.confidence === 'SHAKY' || rev.confidence === 'STRUGGLED') {
      confidenceTotals[rev.confidence]++;
    }
    const k = toLocalDateKey(rev.revisedAt);
    const b = dayBuckets.get(k);
    if (b) {
      b.revisions++;
      b.activeSet.add(rev.problem.userId);
    }
  }

  const dailySeries: DailyPulsePoint[] = dayKeys.map((date) => {
    const b = dayBuckets.get(date)!;
    return {
      date,
      signups: b.signups,
      activeUsers: b.activeSet.size,
      revisions: b.revisions,
      problemsAdded: b.problemsAdded,
    };
  });

  const platformTotals = Array.from(platformCountMap.entries())
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count);

  // Build global recent feed (latest 100 events)
  const events: GlobalActivityEvent[] = [];

  for (const rev of revisions) {
    const u = userMap.get(rev.problem.userId);
    if (!u) continue;
    events.push({
      id: `rev-${rev.id}`,
      userId: rev.problem.userId,
      userName: u.name,
      userEmail: u.email,
      kind: 'REVISION',
      at: rev.revisedAt.toISOString(),
      title: rev.problem.title,
      detail: `${rev.confidence.charAt(0) + rev.confidence.slice(1).toLowerCase()} · Step ${rev.stepBefore} → ${rev.stepAfter}`,
    });
  }

  for (const p of problems) {
    const u = userMap.get(p.userId);
    if (!u) continue;
    events.push({
      id: `prob-${p.id}`,
      userId: p.userId,
      userName: u.name,
      userEmail: u.email,
      kind: 'PROBLEM_ADDED',
      at: p.createdAt.toISOString(),
      title: p.title,
      detail: `${p.platform} · ${p.difficulty.charAt(0) + p.difficulty.slice(1).toLowerCase()}`,
    });
  }

  for (const h of holds) {
    const u = userMap.get(h.userId);
    if (!u) continue;
    events.push({
      id: `hold-${h.id}`,
      userId: h.userId,
      userName: u.name,
      userEmail: u.email,
      kind: 'HOLD_STARTED',
      at: h.startedAt.toISOString(),
      title: 'Put revisions on hold',
      detail: 'Schedule & streak paused',
    });
  }

  for (const r of rows) {
    events.push({
      id: `signup-${r.id}`,
      userId: r.id,
      userName: r.name,
      userEmail: r.email,
      kind: 'SIGNED_UP',
      at: r.createdAt,
      title: 'Joined Recall',
      detail: r.providers.length > 0 ? r.providers.join(', ') : 'account',
    });
  }

  events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  return {
    dailySeries,
    platformTotals,
    confidenceTotals,
    difficultyTotals,
    recentFeed: events.slice(0, 100),
  };
}

export function sortAdminUsers(
  rows: AdminUserRow[],
  sortKey: AdminSortKey,
  sortOrder: 'asc' | 'desc'
): AdminUserRow[] {
  const dir = sortOrder === 'asc' ? 1 : -1;

  return [...rows].sort((a, b) => {
    switch (sortKey) {
      case 'name':
        return dir * (a.name ?? '').localeCompare(b.name ?? '');
      case 'email':
        return dir * a.email.localeCompare(b.email);
      case 'createdAt':
        return dir * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      case 'lastActiveAt': {
        const ta = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : -1;
        const tb = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : -1;
        if (ta === -1 && tb === -1) return 0;
        if (ta === -1) return 1;
        if (tb === -1) return -1;
        return dir * (ta - tb);
      }
      case 'avgDaysBetweenVisits': {
        const va = a.avgDaysBetweenVisits;
        const vb = b.avgDaysBetweenVisits;
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return dir * (va - vb);
      }
      case 'problemsCount':
        return dir * (a.problemsCount - b.problemsCount);
      case 'revisionsCount':
        return dir * (a.revisionsCount - b.revisionsCount);
      case 'activeDaysCount':
        return dir * (a.activeDaysCount - b.activeDaysCount);
      case 'currentStreak':
        return dir * (a.currentStreak - b.currentStreak);
      case 'longestStreak':
        return dir * (a.longestStreak - b.longestStreak);
      case 'masteredCount':
        return dir * (a.masteredCount - b.masteredCount);
      case 'overdueCount':
        return dir * (a.overdueCount - b.overdueCount);
      default:
        return 0;
    }
  });
}
