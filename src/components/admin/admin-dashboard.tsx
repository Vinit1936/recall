'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { format, formatDistanceToNowStrict } from 'date-fns';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Download,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { fetcher } from '@/lib/fetcher';
import { PlatformLogo } from '@/lib/platforms/logos';
import { UserDetailDrawer } from '@/components/admin/user-detail-drawer';
import type {
  AdminOverview,
  AdminSortKey,
  AdminSummary,
  AdminUserRow,
  DailyPulsePoint,
  GlobalActivityEvent,
} from '@/lib/admin-metrics';

type AdminUsersResponse = {
  summary: AdminSummary;
  overview: AdminOverview;
  users: AdminUserRow[];
  generatedAt: string;
};

type AdminView = 'users' | 'activity' | 'overview';
type SegmentFilter = 'all' | 'active7d' | 'returning' | 'power' | 'onhold' | 'dormant';
type AuthFilter = 'all' | 'google' | 'github' | 'credentials' | 'verified' | 'unverified';
type ActivityKindFilter = 'ALL' | GlobalActivityEvent['kind'];
type PulseMetric = 'revisions' | 'activeUsers' | 'problemsAdded' | 'signups';

const SORT_LABELS: Record<AdminSortKey, string> = {
  lastActiveAt: 'Last active',
  createdAt: 'Joined',
  problemsCount: 'Problems',
  revisionsCount: 'Revisions',
  activeDaysCount: 'Active days',
  avgDaysBetweenVisits: 'Return gap',
  currentStreak: 'Current streak',
  longestStreak: 'Best streak',
  masteredCount: 'Mastered',
  overdueCount: 'Overdue',
  name: 'Name',
  email: 'Email',
};

function compareUsers(
  a: AdminUserRow,
  b: AdminUserRow,
  key: AdminSortKey,
  dir: 'asc' | 'desc'
): number {
  const mult = dir === 'asc' ? 1 : -1;

  if (key === 'name' || key === 'email') {
    const va = (key === 'name' ? (a.name ?? a.email) : a.email).toLowerCase();
    const vb = (key === 'name' ? (b.name ?? b.email) : b.email).toLowerCase();
    return va.localeCompare(vb) * mult;
  }

  if (key === 'createdAt' || key === 'lastActiveAt') {
    const va = a[key] ? new Date(a[key]!).getTime() : null;
    const vb = b[key] ? new Date(b[key]!).getTime() : null;
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    return (va - vb) * mult;
  }

  if (key === 'avgDaysBetweenVisits') {
    const va = a.avgDaysBetweenVisits;
    const vb = b.avgDaysBetweenVisits;
    if (va === null && vb === null) return 0;
    if (va === null) return 1;
    if (vb === null) return -1;
    return (va - vb) * mult;
  }

  return ((a[key] as number) - (b[key] as number)) * mult;
}

function escapeCsvCell(value: string | number | boolean | null): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (raw.includes(',') || raw.includes('"') || raw.includes('\n')) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function downloadUsersCsv(users: AdminUserRow[]): void {
  const headers = [
    'Name',
    'Email',
    'Joined',
    'Verified',
    'Providers',
    'Problems',
    'ActiveProblems',
    'Mastered',
    'Overdue',
    'Revisions',
    'Clean',
    'Shaky',
    'Struggled',
    'ActiveDays',
    'ActiveDays7d',
    'ActiveDays30d',
    'AvgGapDays',
    'CurrentStreak',
    'LongestStreak',
    'LastActive',
    'LastAction',
    'OnHold',
  ];

  const rows = users.map((u) => [
    u.name ?? '',
    u.email,
    u.createdAt,
    u.emailVerified ? 'yes' : 'no',
    u.providers.join('+'),
    u.problemsCount,
    u.activeProblemsCount,
    u.masteredCount,
    u.overdueCount,
    u.revisionsCount,
    u.cleanCount,
    u.shakyCount,
    u.struggledCount,
    u.activeDaysCount,
    u.activeDaysLast7,
    u.activeDaysLast30,
    u.avgDaysBetweenVisits ?? '',
    u.currentStreak,
    u.longestStreak,
    u.lastActiveAt ?? '',
    u.lastActivityType,
    u.isOnHold ? 'yes' : 'no',
  ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `recall-users-${format(new Date(), 'yyyy-MM-dd')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function relativeShort(iso: string | null): string {
  if (!iso) return 'Never';
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
  } catch {
    return '—';
  }
}

function providerShortTags(providers: string[]): string {
  if (providers.length === 0) return '—';
  return providers
    .map((p) => {
      if (p === 'google') return 'G';
      if (p === 'github') return 'GH';
      if (p === 'credentials') return 'PW';
      return p.slice(0, 2).toUpperCase();
    })
    .join('·');
}

function eventDotColor(event: GlobalActivityEvent): string {
  switch (event.kind) {
    case 'REVISION':
      if (event.detail.startsWith('Struggled')) return 'var(--error)';
      if (event.detail.startsWith('Shaky')) return 'var(--medium-text)';
      return 'var(--success)';
    case 'PROBLEM_ADDED':
      return 'var(--info)';
    case 'HOLD_STARTED':
      return 'var(--medium-text)';
    case 'SIGNED_UP':
      return 'var(--text-muted)';
  }
}

function PulseChart({ series }: { series: DailyPulsePoint[] }) {
  const [metric, setMetric] = useState<PulseMetric>('revisions');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const maxVal = useMemo(() => {
    let m = 1;
    for (const pt of series) {
      if (pt[metric] > m) m = pt[metric];
    }
    return m;
  }, [series, metric]);

  const totalForMetric = useMemo(
    () => series.reduce((sum, pt) => sum + pt[metric], 0),
    [series, metric]
  );

  const activePoint = hoverIdx !== null ? series[hoverIdx] : series[series.length - 1] ?? null;

  const metricTabs: Array<{ id: PulseMetric; label: string }> = [
    { id: 'revisions', label: 'Revisions' },
    { id: 'activeUsers', label: 'Active users' },
    { id: 'problemsAdded', label: 'Problems added' },
    { id: 'signups', label: 'Signups' },
  ];

  const width = 900;
  const height = 148;
  const padTop = 8;
  const padBottom = 22;
  const plotH = height - padTop - padBottom;
  const step = series.length > 0 ? width / series.length : 30;
  const barW = Math.max(8, Math.min(18, step - 7));

  return (
    <div style={{ padding: '20px 0', borderBottom: '1px solid var(--table-border)' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: 11,
              fontFamily: 'var(--font-geist-mono), monospace',
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              color: 'var(--text-muted)',
            }}
          >
            30-day pulse · {totalForMetric} total
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {metricTabs.map((t) => {
              const active = metric === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMetric(t.id)}
                  style={{
                    padding: '3px 9px',
                    borderRadius: 5,
                    fontSize: 11.5,
                    border: active
                      ? '1px solid var(--border)'
                      : '1px solid transparent',
                    background: active ? 'var(--table-row-selected)' : 'transparent',
                    color: active ? 'var(--text-strong)' : 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {activePoint && (
          <div
            style={{
              fontSize: 11.5,
              fontFamily: 'var(--font-geist-mono), monospace',
              fontVariantNumeric: 'tabular-nums',
              color: 'var(--text-dim)',
            }}
          >
            <span style={{ color: 'var(--text-strong)' }}>
              {format(new Date(`${activePoint.date}T12:00:00`), 'MMM d')}
            </span>
            {' · '}
            {activePoint.revisions} rev · {activePoint.activeUsers} active ·{' '}
            {activePoint.problemsAdded} added · {activePoint.signups} signup
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 152, display: 'block', overflow: 'visible' }}
      >
        {/* subtle horizontal hairlines */}
        {[0, 0.5, 1].map((frac) => {
          const y = padTop + plotH * (1 - frac);
          return (
            <line
              key={frac}
              x1={0}
              x2={width}
              y1={y}
              y2={y}
              stroke="var(--table-border)"
              strokeWidth={1}
              strokeDasharray={frac === 0 ? undefined : '2 3'}
            />
          );
        })}

        {series.map((pt, idx) => {
          const val = pt[metric];
          const barH = val > 0 ? Math.max(3, (val / maxVal) * (plotH - 4)) : 2;
          const x = idx * step + (step - barW) / 2;
          const y = padTop + plotH - barH;
          const isHovered = hoverIdx === idx;
          const showLabel = idx === 0 || idx === series.length - 1 || idx % 7 === 0;

          return (
            <g
              key={pt.date}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={idx * step}
                y={0}
                width={step}
                height={height}
                fill="transparent"
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={2}
                fill={
                  val === 0
                    ? 'var(--table-border)'
                    : isHovered
                      ? 'var(--text-strong)'
                      : 'var(--text-dim)'
                }
                opacity={val === 0 ? 0.55 : isHovered ? 1 : 0.72}
              />
              {showLabel && (
                <text
                  x={x + barW / 2}
                  y={height - 4}
                  textAnchor="middle"
                  fill="var(--text-subtle)"
                  fontSize="10"
                  fontFamily="var(--font-geist-mono), monospace"
                >
                  {format(new Date(`${pt.date}T12:00:00`), 'MMM d')}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function AdminDashboard() {
  const { data, isLoading, isValidating, error, mutate } = useSWR<AdminUsersResponse>(
    '/api/admin/users',
    fetcher,
    { refreshInterval: 60_000 }
  );

  const [view, setView] = useState<AdminView>('users');
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<SegmentFilter>('all');
  const [authFilter, setAuthFilter] = useState<AuthFilter>('all');
  const [sortKey, setSortKey] = useState<AdminSortKey>('lastActiveAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [activityFilter, setActivityFilter] = useState<ActivityKindFilter>('ALL');
  const [activitySearch, setActivitySearch] = useState('');
  const [fallbackNowMs] = useState<number>(() => Date.now());
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const referenceNowMs = data?.generatedAt
    ? new Date(data.generatedAt).getTime()
    : fallbackNowMs;
  const users = useMemo(() => data?.users ?? [], [data?.users]);
  const summary = data?.summary;
  const overview = data?.overview;

  const selectedUser = useMemo(
    () => (selectedUserId ? users.find((u) => u.id === selectedUserId) ?? null : null),
    [selectedUserId, users]
  );

  const segmentCounts = useMemo(() => {
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    let active7d = 0;
    let returning = 0;
    let power = 0;
    let onhold = 0;
    let dormant = 0;

    for (const u of users) {
      const ageSinceActive = u.lastActiveAt
        ? referenceNowMs - new Date(u.lastActiveAt).getTime()
        : Number.POSITIVE_INFINITY;
      if (ageSinceActive <= sevenDaysMs) active7d++;
      if (u.activeDaysCount >= 2) returning++;
      if (u.activeDaysCount >= 5 || u.revisionsCount >= 15) power++;
      if (u.isOnHold) onhold++;
      if (ageSinceActive > fourteenDaysMs) dormant++;
    }

    return {
      all: users.length,
      active7d,
      returning,
      power,
      onhold,
      dormant,
    };
  }, [users, referenceNowMs]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

    const list = users.filter((u) => {
      if (q) {
        const platMatch = Object.keys(u.platforms).some((p) =>
          p.toLowerCase().includes(q)
        );
        const match =
          (u.name ?? '').toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.providers.some((p) => p.toLowerCase().includes(q)) ||
          platMatch;
        if (!match) return false;
      }

      if (segment !== 'all') {
        const ageSinceActive = u.lastActiveAt
          ? referenceNowMs - new Date(u.lastActiveAt).getTime()
          : Number.POSITIVE_INFINITY;
        if (segment === 'active7d' && ageSinceActive > sevenDaysMs) return false;
        if (segment === 'returning' && u.activeDaysCount < 2) return false;
        if (segment === 'power' && u.activeDaysCount < 5 && u.revisionsCount < 15) return false;
        if (segment === 'onhold' && !u.isOnHold) return false;
        if (segment === 'dormant' && ageSinceActive <= fourteenDaysMs) return false;
      }

      if (authFilter === 'google' && !u.providers.includes('google')) return false;
      if (authFilter === 'github' && !u.providers.includes('github')) return false;
      if (authFilter === 'credentials' && !u.hasPassword) return false;
      if (authFilter === 'verified' && !u.emailVerified) return false;
      if (authFilter === 'unverified' && u.emailVerified) return false;

      return true;
    });

    return [...list].sort((a, b) => compareUsers(a, b, sortKey, sortDir));
  }, [users, search, segment, authFilter, sortKey, sortDir, referenceNowMs]);

  const filteredFeed = useMemo(() => {
    const feed = overview?.recentFeed ?? [];
    const q = activitySearch.trim().toLowerCase();
    return feed.filter((item) => {
      if (activityFilter !== 'ALL' && item.kind !== activityFilter) return false;
      if (!q) return true;
      return (
        (item.userName ?? '').toLowerCase().includes(q) ||
        item.userEmail.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
      );
    });
  }, [overview?.recentFeed, activityFilter, activitySearch]);

  const handleSortHeader = (key: AdminSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'email' || key === 'avgDaysBetweenVisits' ? 'asc' : 'desc');
    }
  };

  const renderSortGlyph = (key: AdminSortKey) => {
    if (sortKey !== key) return null;
    return sortDir === 'asc' ? (
      <ArrowUp style={{ width: 11, height: 11, display: 'inline', marginLeft: 3 }} />
    ) : (
      <ArrowDown style={{ width: 11, height: 11, display: 'inline', marginLeft: 3 }} />
    );
  };

  const activePct =
    summary && summary.totalUsers > 0
      ? Math.round((summary.activeLast7d / summary.totalUsers) * 100)
      : 0;
  const returningPct =
    summary && summary.totalUsers > 0
      ? Math.round((summary.returningUsersCount / summary.totalUsers) * 100)
      : 0;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)', color: 'var(--text-normal)' }}>
      <div style={{ maxWidth: 1360, margin: '0 auto', padding: '0 24px 64px' }}>
        {/* Top bar */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            padding: '18px 0',
            borderBottom: '1px solid var(--table-border)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Link
              href="/dashboard"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                color: 'var(--text-muted)',
                textDecoration: 'none',
              }}
            >
              <ArrowLeft style={{ width: 13, height: 13 }} />
              App
            </Link>
            <span style={{ color: 'var(--table-border)' }}>/</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  color: 'var(--text-strong)',
                  letterSpacing: '-0.01em',
                }}
              >
                Admin
              </span>
              {data?.generatedAt && (
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--text-subtle)',
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {format(new Date(data.generatedAt), 'HH:mm')}
                </span>
              )}
            </div>
          </div>

          {/* Right controls: View switch + Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                padding: 2,
                borderRadius: 7,
                border: '1px solid var(--table-border)',
                background: 'var(--daily-card-bg)',
              }}
            >
              {(
                [
                  { id: 'users', label: 'Users' },
                  { id: 'activity', label: 'Activity' },
                  { id: 'overview', label: 'Overview' },
                ] as const
              ).map((tab) => {
                const active = view === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setView(tab.id)}
                    style={{
                      padding: '4px 11px',
                      borderRadius: 5,
                      fontSize: 12,
                      fontWeight: active ? 500 : 400,
                      border: 'none',
                      background: active ? 'var(--table-row-selected)' : 'transparent',
                      color: active ? 'var(--text-strong)' : 'var(--text-muted)',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => mutate()}
              disabled={isValidating}
              title="Refresh data"
              style={{
                height: 29,
                padding: '0 9px',
                borderRadius: 6,
                border: '1px solid var(--table-border)',
                background: 'transparent',
                color: 'var(--text-dim)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              <RefreshCw
                className={isValidating ? 'animate-spin' : undefined}
                style={{ width: 12, height: 12 }}
              />
            </button>

            <button
              type="button"
              onClick={() => downloadUsersCsv(filteredUsers)}
              disabled={filteredUsers.length === 0}
              style={{
                height: 29,
                padding: '0 10px',
                borderRadius: 6,
                border: '1px solid var(--table-border)',
                background: 'transparent',
                color: 'var(--text-dim)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                cursor: filteredUsers.length === 0 ? 'default' : 'pointer',
                opacity: filteredUsers.length === 0 ? 0.45 : 1,
              }}
            >
              <Download style={{ width: 12, height: 12 }} />
              CSV
            </button>
          </div>
        </header>

        {/* Single Hairline Telemetry Strip (No card boxes) */}
        {summary && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              borderBottom: '1px solid var(--table-border)',
            }}
          >
            {[
              {
                label: 'Users',
                value: String(summary.totalUsers),
                sub: `+${summary.newLast7d} in 7d`,
              },
              {
                label: 'Active 7d',
                value: String(summary.activeLast7d),
                sub: `${activePct}% of users`,
              },
              {
                label: 'Returning 2+d',
                value: String(summary.returningUsersCount),
                sub: `${returningPct}% came back`,
              },
              {
                label: 'Power users',
                value: String(summary.powerUsersCount),
                sub: '5+ days or 15+ rev',
              },
              {
                label: 'Problems',
                value: String(summary.totalProblems),
                sub: `${summary.totalMastered} mastered`,
              },
              {
                label: 'Revisions',
                value: String(summary.totalRevisions),
                sub: `${summary.usersOnHoldCount} on hold`,
              },
            ].map((item, idx) => (
              <div
                key={item.label}
                style={{
                  padding: '13px 16px 13px 0',
                  paddingLeft: idx === 0 ? 0 : 16,
                  borderRight: idx < 5 ? '1px solid var(--table-border)' : 'none',
                }}
              >
                <div
                  style={{
                    fontSize: 10.5,
                    color: 'var(--text-muted)',
                    fontFamily: 'var(--font-geist-mono), monospace',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                  }}
                >
                  {item.label}
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 3 }}>
                  <span
                    style={{
                      fontSize: 20,
                      fontWeight: 600,
                      color: 'var(--text-strong)',
                      fontVariantNumeric: 'tabular-nums',
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {item.value}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: 'var(--text-subtle)',
                      fontFamily: 'var(--font-geist-mono), monospace',
                    }}
                  >
                    {item.sub}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Loading / Error */}
        {isLoading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '48px 0',
              color: 'var(--text-muted)',
              fontSize: 13,
            }}
          >
            <Loader2 className="animate-spin" style={{ width: 15, height: 15 }} />
            Loading operator ledger...
          </div>
        ) : error ? (
          <div style={{ padding: '32px 0', color: 'var(--error)', fontSize: 13 }}>
            Failed to load admin telemetry.
          </div>
        ) : view === 'users' ? (
          <div>
            {/* Toolbar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '14px 0',
                flexWrap: 'wrap',
              }}
            >
              {/* Segment chips */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                {(
                  [
                    { id: 'all', label: 'All', count: segmentCounts.all },
                    { id: 'active7d', label: 'Active 7d', count: segmentCounts.active7d },
                    { id: 'returning', label: 'Returning', count: segmentCounts.returning },
                    { id: 'power', label: 'Power', count: segmentCounts.power },
                    { id: 'onhold', label: 'On hold', count: segmentCounts.onhold },
                    { id: 'dormant', label: 'Dormant 14d+', count: segmentCounts.dormant },
                  ] as const
                ).map((chip) => {
                  const active = segment === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setSegment(chip.id)}
                      style={{
                        height: 27,
                        padding: '0 9px',
                        borderRadius: 6,
                        fontSize: 12,
                        border: active
                          ? '1px solid var(--border)'
                          : '1px solid transparent',
                        background: active ? 'var(--table-row-selected)' : 'transparent',
                        color: active ? 'var(--text-strong)' : 'var(--text-muted)',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <span>{chip.label}</span>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontFamily: 'var(--font-geist-mono), monospace',
                          color: 'var(--text-subtle)',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {chip.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search, Auth, Sort */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ position: 'relative' }}>
                  <Search
                    style={{
                      width: 12.5,
                      height: 12.5,
                      position: 'absolute',
                      left: 9,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-subtle)',
                      pointerEvents: 'none',
                    }}
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search user or platform... ( / )"
                    style={{
                      height: 28,
                      width: 220,
                      padding: '0 10px 0 28px',
                      borderRadius: 6,
                      border: '1px solid var(--table-border)',
                      background: 'transparent',
                      color: 'var(--text-strong)',
                      fontSize: 12,
                      outline: 'none',
                    }}
                  />
                </div>

                <select
                  aria-label="Filter by authentication"
                  value={authFilter}
                  onChange={(e) => setAuthFilter(e.target.value as AuthFilter)}
                  style={{
                    height: 28,
                    padding: '0 8px',
                    borderRadius: 6,
                    border: '1px solid var(--table-border)',
                    background: 'var(--background)',
                    color: 'var(--text-dim)',
                    fontSize: 12,
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="all">All auth</option>
                  <option value="google">Google</option>
                  <option value="github">GitHub</option>
                  <option value="credentials">Password</option>
                  <option value="verified">Verified</option>
                  <option value="unverified">Unverified</option>
                </select>

                <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <select
                    aria-label="Sort users"
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as AdminSortKey)}
                    style={{
                      height: 28,
                      padding: '0 8px',
                      borderTopLeftRadius: 6,
                      borderBottomLeftRadius: 6,
                      border: '1px solid var(--table-border)',
                      borderRight: 'none',
                      background: 'var(--background)',
                      color: 'var(--text-dim)',
                      fontSize: 12,
                      outline: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {(Object.keys(SORT_LABELS) as AdminSortKey[]).map((key) => (
                      <option key={key} value={key}>
                        Sort: {SORT_LABELS[key]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
                    aria-label="Toggle sort direction"
                    title={sortDir === 'desc' ? 'Descending' : 'Ascending'}
                    style={{
                      height: 28,
                      width: 28,
                      borderTopRightRadius: 6,
                      borderBottomRightRadius: 6,
                      border: '1px solid var(--table-border)',
                      background: 'transparent',
                      color: 'var(--text-dim)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {sortDir === 'desc' ? (
                      <ArrowDown style={{ width: 12, height: 12 }} />
                    ) : (
                      <ArrowUp style={{ width: 12, height: 12 }} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* 1-Line-Per-Row Ledger Table */}
            <div
              style={{
                border: '1px solid var(--table-border)',
                borderRadius: 8,
                overflowX: 'auto',
              }}
            >
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 12.5,
                  minWidth: 900,
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: '1px solid var(--table-border)',
                      background: 'var(--daily-header-bg)',
                    }}
                  >
                    {(
                      [
                        { key: 'name' as const, label: 'User', align: 'left' as const },
                        { key: 'createdAt' as const, label: 'Joined', align: 'left' as const },
                        { key: 'lastActiveAt' as const, label: 'Last active', align: 'left' as const },
                        { key: 'problemsCount' as const, label: 'Problems', align: 'right' as const },
                        { key: 'revisionsCount' as const, label: 'Revisions', align: 'right' as const },
                        { key: 'activeDaysCount' as const, label: 'Comeback (7d)', align: 'right' as const },
                        { key: 'currentStreak' as const, label: 'Streak', align: 'right' as const },
                        { key: 'overdueCount' as const, label: 'Overdue', align: 'right' as const },
                      ]
                    ).map((col) => {
                      const active = sortKey === col.key;
                      return (
                        <th
                          key={col.key}
                          onClick={() => handleSortHeader(col.key)}
                          style={{
                            padding: '9px 14px',
                            textAlign: col.align,
                            fontSize: 10.5,
                            fontWeight: 500,
                            fontFamily: 'var(--font-geist-mono), monospace',
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                            color: active ? 'var(--text-strong)' : 'var(--text-muted)',
                            cursor: 'pointer',
                            userSelect: 'none',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {col.label}
                          {renderSortGlyph(col.key)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        style={{
                          padding: '36px 16px',
                          textAlign: 'center',
                          color: 'var(--text-muted)',
                          fontSize: 12.5,
                        }}
                      >
                        No users match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelected = selectedUserId === u.id;
                      return (
                        <tr
                          key={u.id}
                          onClick={() => setSelectedUserId(u.id)}
                          style={{
                            borderBottom: '1px solid var(--table-border)',
                            background: isSelected ? 'var(--table-row-selected)' : 'transparent',
                            cursor: 'pointer',
                            transition: 'background-color 100ms ease',
                          }}
                          className="hover:bg-[var(--table-row-hover)]"
                        >
                          {/* User */}
                          <td style={{ padding: '10px 14px', maxWidth: 320 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                              <span
                                title={u.emailVerified ? 'Verified email' : 'Unverified email'}
                                style={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: '50%',
                                  background: u.emailVerified
                                    ? 'var(--success)'
                                    : 'var(--table-border)',
                                  flexShrink: 0,
                                }}
                              />
                              <span
                                style={{
                                  fontWeight: 500,
                                  color: 'var(--text-strong)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {u.name ?? u.email.split('@')[0]}
                              </span>
                              <span
                                style={{
                                  color: 'var(--text-muted)',
                                  fontSize: 11.5,
                                  fontFamily: 'var(--font-geist-mono), monospace',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {u.email}
                              </span>
                              <span
                                style={{
                                  fontSize: 10,
                                  color: 'var(--text-subtle)',
                                  fontFamily: 'var(--font-geist-mono), monospace',
                                  flexShrink: 0,
                                }}
                              >
                                {providerShortTags(u.providers)}
                              </span>
                              {u.isOnHold && (
                                <span
                                  style={{
                                    fontSize: 10,
                                    padding: '1px 5px',
                                    borderRadius: 4,
                                    background: 'var(--medium-bg)',
                                    color: 'var(--medium-text)',
                                    fontFamily: 'var(--font-geist-mono), monospace',
                                    flexShrink: 0,
                                  }}
                                >
                                  hold
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Joined */}
                          <td
                            style={{
                              padding: '10px 14px',
                              whiteSpace: 'nowrap',
                              color: 'var(--text-dim)',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontSize: 11.5,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {format(new Date(u.createdAt), 'MMM d, yy')}
                          </td>

                          {/* Last active */}
                          <td
                            title={
                              u.lastActiveAt
                                ? `${u.lastActivityType} · ${format(new Date(u.lastActiveAt), 'MMM d, yyyy HH:mm')}`
                                : 'No activity'
                            }
                            style={{
                              padding: '10px 14px',
                              whiteSpace: 'nowrap',
                              color: u.lastActiveAt ? 'var(--text-normal)' : 'var(--text-faint)',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontSize: 11.5,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {relativeShort(u.lastActiveAt)}
                          </td>

                          {/* Problems */}
                          <td
                            title={`${u.activeProblemsCount} active · ${u.masteredCount} mastered · ${u.retiredCount} retired`}
                            style={{
                              padding: '10px 14px',
                              textAlign: 'right',
                              whiteSpace: 'nowrap',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontVariantNumeric: 'tabular-nums',
                              color: u.problemsCount > 0 ? 'var(--text-strong)' : 'var(--text-faint)',
                            }}
                          >
                            {u.problemsCount}
                          </td>

                          {/* Revisions */}
                          <td
                            title={`${u.cleanCount} clean · ${u.shakyCount} shaky · ${u.struggledCount} struggled`}
                            style={{
                              padding: '10px 14px',
                              textAlign: 'right',
                              whiteSpace: 'nowrap',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontVariantNumeric: 'tabular-nums',
                              color: u.revisionsCount > 0 ? 'var(--text-strong)' : 'var(--text-faint)',
                            }}
                          >
                            {u.revisionsCount}
                          </td>

                          {/* Comeback (7d dots + active days) */}
                          <td
                            title={`Active ${u.activeDaysCount} total days · ${u.activeDaysLast30} in 30d${u.avgDaysBetweenVisits !== null ? ` · ~${u.avgDaysBetweenVisits}d avg gap` : ''}`}
                            style={{
                              padding: '10px 14px',
                              textAlign: 'right',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: 8,
                              }}
                            >
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2.5 }}>
                                {u.last7DaysActive.map((active, i) => (
                                  <span
                                    key={i}
                                    style={{
                                      width: 5,
                                      height: 5,
                                      borderRadius: '50%',
                                      background: active ? 'var(--success)' : 'var(--table-border)',
                                      opacity: active ? 0.9 : 0.75,
                                    }}
                                  />
                                ))}
                              </div>
                              <span
                                style={{
                                  minWidth: 28,
                                  textAlign: 'right',
                                  fontFamily: 'var(--font-geist-mono), monospace',
                                  fontSize: 11.5,
                                  fontVariantNumeric: 'tabular-nums',
                                  color: u.activeDaysCount > 0 ? 'var(--text-normal)' : 'var(--text-faint)',
                                }}
                              >
                                {u.activeDaysCount}d
                              </span>
                            </div>
                          </td>

                          {/* Streak */}
                          <td
                            title={`Longest streak: ${u.longestStreak}d`}
                            style={{
                              padding: '10px 14px',
                              textAlign: 'right',
                              whiteSpace: 'nowrap',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontSize: 11.5,
                              fontVariantNumeric: 'tabular-nums',
                              color: u.currentStreak > 0 ? 'var(--text-strong)' : 'var(--text-faint)',
                            }}
                          >
                            {u.currentStreak}d
                          </td>

                          {/* Overdue */}
                          <td
                            title={`${u.dueCount} due today · ${u.overdueCount} overdue`}
                            style={{
                              padding: '10px 14px',
                              textAlign: 'right',
                              whiteSpace: 'nowrap',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontSize: 11.5,
                              fontVariantNumeric: 'tabular-nums',
                              color: u.overdueCount > 0 ? 'var(--error)' : 'var(--text-faint)',
                            }}
                          >
                            {u.overdueCount}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div
              style={{
                marginTop: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11.5,
                color: 'var(--text-subtle)',
                fontFamily: 'var(--font-geist-mono), monospace',
              }}
            >
              <span>
                Showing {filteredUsers.length} of {users.length} users
              </span>
              <span>Click any row to inspect history</span>
            </div>
          </div>
        ) : view === 'activity' ? (
          <div>
            {/* Activity Filter Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '14px 0',
                borderBottom: '1px solid var(--table-border)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                {(
                  [
                    { id: 'ALL', label: 'All events' },
                    { id: 'REVISION', label: 'Revisions' },
                    { id: 'PROBLEM_ADDED', label: 'Problems added' },
                    { id: 'HOLD_STARTED', label: 'Holds' },
                    { id: 'SIGNED_UP', label: 'Signups' },
                  ] as const
                ).map((chip) => {
                  const active = activityFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setActivityFilter(chip.id)}
                      style={{
                        height: 27,
                        padding: '0 9px',
                        borderRadius: 6,
                        fontSize: 12,
                        border: active
                          ? '1px solid var(--border)'
                          : '1px solid transparent',
                        background: active ? 'var(--table-row-selected)' : 'transparent',
                        color: active ? 'var(--text-strong)' : 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={activitySearch}
                onChange={(e) => setActivitySearch(e.target.value)}
                placeholder="Filter by user or problem..."
                style={{
                  height: 28,
                  width: 220,
                  padding: '0 10px',
                  borderRadius: 6,
                  border: '1px solid var(--table-border)',
                  background: 'transparent',
                  color: 'var(--text-strong)',
                  fontSize: 12,
                  outline: 'none',
                }}
              />
            </div>

            {/* Global Chronological Ledger */}
            <div>
              {filteredFeed.length === 0 ? (
                <div style={{ padding: '36px 0', color: 'var(--text-muted)', fontSize: 12.5 }}>
                  No recent events match this filter.
                </div>
              ) : (
                filteredFeed.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                      padding: '10px 4px',
                      borderBottom: '1px solid var(--table-border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: eventDotColor(ev),
                          flexShrink: 0,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedUserId(ev.userId)}
                        style={{
                          padding: 0,
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--text-strong)',
                          fontWeight: 500,
                          fontSize: 12.5,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                        className="hover:underline"
                      >
                        {ev.userName ?? ev.userEmail.split('@')[0]}
                      </button>
                      <span
                        style={{
                          color: 'var(--text-normal)',
                          fontSize: 12.5,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {ev.title}
                      </span>
                      <span
                        style={{
                          color: 'var(--text-muted)',
                          fontSize: 11.5,
                          fontFamily: 'var(--font-geist-mono), monospace',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {ev.detail}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--text-subtle)',
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {relativeShort(ev.at)} · {format(new Date(ev.at), 'MMM d, HH:mm')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* View 3: Overview */
          <div>
            {overview && <PulseChart series={overview.dailySeries} />}

            {summary && overview && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                  gap: 36,
                  paddingTop: 22,
                }}
              >
                {/* Activation & Retention Funnel */}
                <div>
                  <div
                    style={{
                      fontSize: 11,
                      fontFamily: 'var(--font-geist-mono), monospace',
                      textTransform: 'uppercase',
                      letterSpacing: '0.07em',
                      color: 'var(--text-muted)',
                      marginBottom: 14,
                    }}
                  >
                    Activation & retention funnel
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                    {[
                      { label: 'Signed up', count: summary.totalUsers },
                      { label: 'Email verified', count: summary.verifiedUsers },
                      { label: 'Added 1+ problem', count: summary.usersWithProblemsCount },
                      { label: 'Completed 1+ revision', count: summary.usersWithRevisionsCount },
                      { label: 'Returned 2+ days', count: summary.returningUsersCount },
                      { label: 'Power users (5+d or 15+ rev)', count: summary.powerUsersCount },
                    ].map((stage) => {
                      const pct =
                        summary.totalUsers > 0
                          ? Math.round((stage.count / summary.totalUsers) * 100)
                          : 0;
                      return (
                        <div key={stage.label}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 12,
                              marginBottom: 4,
                            }}
                          >
                            <span style={{ color: 'var(--text-normal)' }}>{stage.label}</span>
                            <span
                              style={{
                                fontFamily: 'var(--font-geist-mono), monospace',
                                fontVariantNumeric: 'tabular-nums',
                                color: 'var(--text-dim)',
                              }}
                            >
                              {stage.count}{' '}
                              <span style={{ color: 'var(--text-subtle)' }}>({pct}%)</span>
                            </span>
                          </div>
                          <div
                            style={{
                              height: 4,
                              borderRadius: 2,
                              background: 'var(--table-border)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                background: 'var(--text-dim)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Platforms, Difficulty & Confidence */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                  {/* Platforms */}
                  <div>
                    <div
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-geist-mono), monospace',
                        textTransform: 'uppercase',
                        letterSpacing: '0.07em',
                        color: 'var(--text-muted)',
                        marginBottom: 12,
                      }}
                    >
                      Platform distribution
                    </div>
                    {overview.platformTotals.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text-faint)' }}>No problems yet.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                        {overview.platformTotals.map((p) => {
                          const pct =
                            summary.totalProblems > 0
                              ? Math.round((p.count / summary.totalProblems) * 100)
                              : 0;
                          return (
                            <div
                              key={p.platform}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 12,
                                paddingBottom: 7,
                                borderBottom: '1px solid var(--table-border)',
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--text-normal)' }}>
                                <PlatformLogo platform={p.platform} size={13} />
                                {p.platform}
                              </span>
                              <span
                                style={{
                                  fontFamily: 'var(--font-geist-mono), monospace',
                                  fontVariantNumeric: 'tabular-nums',
                                  color: 'var(--text-dim)',
                                }}
                              >
                                {p.count} <span style={{ color: 'var(--text-subtle)' }}>({pct}%)</span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Confidence + Difficulty */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-geist-mono), monospace',
                        textTransform: 'uppercase',
                        letterSpacing: '0.07em',
                        color: 'var(--text-muted)',
                      }}
                    >
                      Revision confidence & difficulty
                    </div>

                    {summary.totalRevisions > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          height: 6,
                          borderRadius: 3,
                          overflow: 'hidden',
                          gap: 2,
                        }}
                      >
                        <div
                          style={{
                            width: `${(overview.confidenceTotals.CLEAN / summary.totalRevisions) * 100}%`,
                            background: 'var(--success)',
                            opacity: 0.75,
                          }}
                        />
                        <div
                          style={{
                            width: `${(overview.confidenceTotals.SHAKY / summary.totalRevisions) * 100}%`,
                            background: 'var(--medium-text)',
                            opacity: 0.75,
                          }}
                        />
                        <div
                          style={{
                            width: `${(overview.confidenceTotals.STRUGGLED / summary.totalRevisions) * 100}%`,
                            background: 'var(--error)',
                            opacity: 0.75,
                          }}
                        />
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                        fontFamily: 'var(--font-geist-mono), monospace',
                        paddingBottom: 8,
                        borderBottom: '1px solid var(--table-border)',
                      }}
                    >
                      <span style={{ color: 'var(--success)' }}>
                        Clean {overview.confidenceTotals.CLEAN}
                      </span>
                      <span style={{ color: 'var(--medium-text)' }}>
                        Shaky {overview.confidenceTotals.SHAKY}
                      </span>
                      <span style={{ color: 'var(--error)' }}>
                        Struggled {overview.confidenceTotals.STRUGGLED}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                        fontFamily: 'var(--font-geist-mono), monospace',
                      }}
                    >
                      <span style={{ color: 'var(--easy-text)' }}>
                        Easy {overview.difficultyTotals.EASY}
                      </span>
                      <span style={{ color: 'var(--medium-text)' }}>
                        Medium {overview.difficultyTotals.MEDIUM}
                      </span>
                      <span style={{ color: 'var(--hard-text)' }}>
                        Hard {overview.difficultyTotals.HARD}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <UserDetailDrawer
        user={selectedUser}
        referenceIso={data?.generatedAt}
        onClose={() => setSelectedUserId(null)}
      />
    </div>
  );
}
