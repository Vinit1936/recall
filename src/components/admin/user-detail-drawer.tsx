'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { format, formatDistanceToNowStrict } from 'date-fns';
import { X, ExternalLink, Loader2 } from 'lucide-react';
import { fetcher } from '@/lib/fetcher';
import { PlatformLogo } from '@/lib/platforms/logos';
import { getDifficultyStyle } from '@/components/problems-table/columns';
import { getTopicColor } from '@/lib/topic-colors';
import { Pill } from '@/components/ui/pill';
import type { AdminUserRow } from '@/lib/admin-metrics';
import type { AdminTimelineEvent } from '@/app/api/admin/users/[id]/route';

type UserDetailResponse = {
  summary: AdminUserRow;
  customColumns: Array<{ id: string; name: string; order: number }>;
  holds: Array<{
    id: string;
    startedAt: string;
    endedAt: string | null;
    daysShifted: number | null;
  }>;
  problems: Array<{
    id: string;
    platform: string;
    problemNumber: number;
    title: string;
    url: string;
    difficulty: string;
    topic: string;
    status: string;
    currentStep: number;
    revisionCount: number;
    nextRevisionAt: string;
    dateSolved: string;
    notes: string | null;
    isFavorite: boolean;
    createdAt: string;
  }>;
  activityCounts: Record<string, number>;
  timeline: AdminTimelineEvent[];
};

function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function ActivityStrip({
  activityCounts,
  referenceDate,
}: {
  activityCounts: Record<string, number>;
  referenceDate: Date;
}) {
  const [hovered, setHovered] = useState<{ label: string; count: number } | null>(null);
  const days = 84; // 12 weeks
  const cells: Array<{ key: string; dateLabel: string; count: number }> = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - i);
    const key = toKey(d);
    cells.push({
      key,
      dateLabel: format(d, 'MMM d, yyyy'),
      count: activityCounts[key] ?? 0,
    });
  }

  return (
    <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--table-border)' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
          fontSize: 11,
          color: 'var(--text-muted)',
          fontFamily: 'var(--font-geist-mono), monospace',
        }}
      >
        <span style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          12-week cadence
        </span>
        <span style={{ color: hovered ? 'var(--text-normal)' : 'var(--text-subtle)' }}>
          {hovered
            ? `${hovered.label} · ${hovered.count} ${hovered.count === 1 ? 'action' : 'actions'}`
            : 'Last 84 days'}
        </span>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateRows: 'repeat(7, 8px)',
          gridAutoFlow: 'column',
          gap: 3,
          overflowX: 'auto',
          paddingBottom: 2,
        }}
      >
        {cells.map((c) => {
          let bg = 'var(--table-border)';
          let opacity = 0.6;
          if (c.count === 1) {
            bg = 'var(--success)';
            opacity = 0.4;
          } else if (c.count === 2) {
            bg = 'var(--success)';
            opacity = 0.65;
          } else if (c.count >= 3) {
            bg = 'var(--success)';
            opacity = 0.95;
          }
          return (
            <div
              key={c.key}
              onMouseEnter={() => setHovered({ label: c.dateLabel, count: c.count })}
              onMouseLeave={() => setHovered(null)}
              title={`${c.dateLabel}: ${c.count} ${c.count === 1 ? 'action' : 'actions'}`}
              style={{
                width: 8,
                height: 8,
                borderRadius: 2,
                backgroundColor: bg,
                opacity,
                transition: 'opacity 120ms ease',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function eventDotColor(event: AdminTimelineEvent): string {
  switch (event.kind) {
    case 'REVISION':
      if (event.detail.startsWith('Struggled')) return 'var(--error)';
      if (event.detail.startsWith('Shaky')) return 'var(--medium-text)';
      return 'var(--success)';
    case 'PROBLEM_ADDED':
      return 'var(--info)';
    case 'HOLD_STARTED':
      return 'var(--medium-text)';
    case 'HOLD_RESUMED':
      return 'var(--text-dim)';
    case 'SIGNED_UP':
      return 'var(--text-muted)';
  }
}

function relativeTime(iso: string, now: Date): string {
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true, unit: undefined });
  } catch {
    return format(now, 'MMM d');
  }
}

export function UserDetailDrawer({
  user,
  referenceIso,
  onClose,
}: {
  user: AdminUserRow | null;
  referenceIso?: string | null;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'timeline' | 'problems'>('timeline');
  const [problemFilter, setProblemFilter] = useState('');
  const [fallbackNow] = useState<Date>(() => new Date());

  const { data, isLoading, error } = useSWR<UserDetailResponse>(
    user ? `/api/admin/users/${user.id}` : null,
    fetcher
  );

  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, onClose]);

  if (!user) return null;

  const s = data?.summary ?? user;
  const referenceDate = referenceIso ? new Date(referenceIso) : fallbackNow;
  const platformEntries = Object.entries(s.platforms).sort((a, b) => b[1] - a[1]);

  const problems = data?.problems ?? [];
  const filteredProblems = problemFilter.trim()
    ? problems.filter((p) => {
        const q = problemFilter.trim().toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.topic.toLowerCase().includes(q) ||
          p.platform.toLowerCase().includes(q) ||
          String(p.problemNumber).includes(q)
        );
      })
    : problems;

  const timeline = data?.timeline ?? [];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
    >
      <div
        onClick={onClose}
        style={{
          position: 'absolute',
          inset: 0,
          background: 'var(--overlay)',
        }}
      />

      <aside
        role="dialog"
        aria-label={`Inspect ${s.name ?? s.email}`}
        style={{
          position: 'relative',
          width: 'min(640px, 100vw)',
          height: '100%',
          background: 'var(--background)',
          borderLeft: '1px solid var(--table-border)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            padding: '16px 20px',
            borderBottom: '1px solid var(--table-border)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  color: 'var(--text-strong)',
                  letterSpacing: '-0.01em',
                }}
              >
                {s.name ?? s.email.split('@')[0]}
              </span>
              {s.emailVerified && (
                <span
                  title={`Verified ${format(new Date(s.emailVerified), 'MMM d, yyyy')}`}
                  style={{
                    fontSize: 11,
                    color: 'var(--success)',
                    fontFamily: 'var(--font-geist-mono), monospace',
                  }}
                >
                  verified
                </span>
              )}
              {s.isOnHold && (
                <span
                  style={{
                    fontSize: 10.5,
                    padding: '1px 7px',
                    borderRadius: 4,
                    background: 'var(--medium-bg)',
                    color: 'var(--medium-text)',
                    border: '1px solid var(--medium-border)',
                    fontFamily: 'var(--font-geist-mono), monospace',
                  }}
                >
                  on hold
                </span>
              )}
            </div>
            <div
              style={{
                marginTop: 3,
                fontSize: 12,
                color: 'var(--text-muted)',
                fontFamily: 'var(--font-geist-mono), monospace',
                wordBreak: 'break-all',
              }}
            >
              {s.email} · joined {format(new Date(s.createdAt), 'MMM d, yyyy')} ·{' '}
              {s.providers.length > 0 ? s.providers.join('+') : 'unknown'}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              border: '1px solid var(--table-border)',
              background: 'transparent',
              color: 'var(--text-dim)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X style={{ width: 14, height: 14 }} />
          </button>
        </div>

        {/* Scrollable content */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {/* Hairline 6-metric strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
              borderBottom: '1px solid var(--table-border)',
            }}
          >
            {[
              {
                label: 'Problems',
                value: String(s.problemsCount),
                hint: `${s.activeProblemsCount} active · ${s.masteredCount} mastered`,
              },
              {
                label: 'Revisions',
                value: String(s.revisionsCount),
                hint: `${s.cleanCount} clean · ${s.shakyCount} shaky · ${s.struggledCount} struggled`,
              },
              {
                label: 'Active days',
                value: `${s.activeDaysCount}d`,
                hint: `${s.activeDaysLast7}d in 7d · ${s.activeDaysLast30}d in 30d`,
              },
              {
                label: 'Gap avg',
                value: s.avgDaysBetweenVisits !== null ? `${s.avgDaysBetweenVisits}d` : '—',
                hint: s.maxGapDays !== null ? `Max gap ${s.maxGapDays}d` : 'Needs 2+ active days',
              },
              {
                label: 'Streak',
                value: `${s.currentStreak}d`,
                hint: `Best ${s.longestStreak}d`,
              },
              {
                label: 'Overdue',
                value: String(s.overdueCount),
                hint: `${s.dueCount} due today`,
                warn: s.overdueCount > 0,
              },
            ].map((cell, idx) => (
              <div
                key={cell.label}
                title={cell.hint}
                style={{
                  padding: '11px 12px',
                  borderRight: idx < 5 ? '1px solid var(--table-border)' : 'none',
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    color: 'var(--text-muted)',
                    fontFamily: 'var(--font-geist-mono), monospace',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  {cell.label}
                </div>
                <div
                  style={{
                    marginTop: 2,
                    fontSize: 15,
                    fontWeight: 600,
                    color: cell.warn ? 'var(--error)' : 'var(--text-strong)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {cell.value}
                </div>
              </div>
            ))}
          </div>

          {/* 12-week cadence strip */}
          <ActivityStrip
            activityCounts={data?.activityCounts ?? {}}
            referenceDate={referenceDate}
          />

          {/* Compact breakdown ledger */}
          <div
            style={{
              padding: '12px 20px',
              borderBottom: '1px solid var(--table-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 7,
              fontSize: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono), monospace', fontSize: 11 }}>
                Platforms
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-normal)' }}>
                {platformEntries.length === 0 ? (
                  <span style={{ color: 'var(--text-faint)' }}>—</span>
                ) : (
                  platformEntries.map(([plat, count]) => (
                    <span
                      key={plat}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontSize: 11.5,
                      }}
                    >
                      <PlatformLogo platform={plat} size={12} />
                      <span>{plat}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{count}</span>
                    </span>
                  ))
                )}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono), monospace', fontSize: 11 }}>
                Difficulty
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: 11.5,
                  color: 'var(--text-normal)',
                }}
              >
                <span style={{ color: 'var(--easy-text)' }}>E {s.difficulties.EASY}</span>
                <span style={{ color: 'var(--medium-text)' }}>M {s.difficulties.MEDIUM}</span>
                <span style={{ color: 'var(--hard-text)' }}>H {s.difficulties.HARD}</span>
                {s.customColumnsCount > 0 && (
                  <span style={{ color: 'var(--text-muted)' }}>· {s.customColumnsCount} cols</span>
                )}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono), monospace', fontSize: 11 }}>
                Confidence
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: 11.5,
                }}
              >
                {s.revisionsCount === 0 ? (
                  <span style={{ color: 'var(--text-faint)' }}>No revisions yet</span>
                ) : (
                  <>
                    <span style={{ color: 'var(--success)' }}>Clean {s.cleanCount}</span>
                    <span style={{ color: 'var(--medium-text)' }}>Shaky {s.shakyCount}</span>
                    <span style={{ color: 'var(--error)' }}>Struggled {s.struggledCount}</span>
                  </>
                )}
              </span>
            </div>

            {data && data.holds.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-geist-mono), monospace', fontSize: 11 }}>
                  Holds
                </span>
                <span
                  style={{
                    color: 'var(--text-dim)',
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: 11.5,
                  }}
                >
                  {data.holds.length} total · latest{' '}
                  {format(new Date(data.holds[0].startedAt), 'MMM d')}
                  {data.holds[0].endedAt
                    ? ` → ${format(new Date(data.holds[0].endedAt), 'MMM d')}`
                    : ' (active)'}
                </span>
              </div>
            )}
          </div>

          {/* Hairline Tabs */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 20px',
              borderBottom: '1px solid var(--table-border)',
              background: 'var(--background)',
              position: 'sticky',
              top: 0,
              zIndex: 2,
            }}
          >
            <div style={{ display: 'flex', gap: 18 }}>
              {(
                [
                  { id: 'timeline', label: `Timeline (${timeline.length})` },
                  { id: 'problems', label: `Problems (${problems.length})` },
                ] as const
              ).map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    style={{
                      padding: '10px 0',
                      fontSize: 12.5,
                      fontWeight: active ? 600 : 400,
                      color: active ? 'var(--text-strong)' : 'var(--text-muted)',
                      border: 'none',
                      borderBottom: active ? '1.5px solid var(--text-strong)' : '1.5px solid transparent',
                      background: 'transparent',
                      cursor: 'pointer',
                      fontFamily: 'var(--font-geist-mono), monospace',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {tab === 'problems' && problems.length > 0 && (
              <input
                type="text"
                value={problemFilter}
                onChange={(e) => setProblemFilter(e.target.value)}
                placeholder="Filter problems..."
                style={{
                  height: 26,
                  width: 150,
                  padding: '0 8px',
                  fontSize: 11.5,
                  borderRadius: 5,
                  border: '1px solid var(--table-border)',
                  background: 'transparent',
                  color: 'var(--text-strong)',
                  outline: 'none',
                }}
              />
            )}
          </div>

          {/* Body */}
          {isLoading ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '32px 20px',
                color: 'var(--text-muted)',
                fontSize: 12.5,
              }}
            >
              <Loader2 className="animate-spin" style={{ width: 14, height: 14 }} />
              Loading activity...
            </div>
          ) : error ? (
            <div style={{ padding: '24px 20px', color: 'var(--error)', fontSize: 12.5 }}>
              Failed to load user details.
            </div>
          ) : tab === 'timeline' ? (
            <div>
              {timeline.length === 0 ? (
                <div style={{ padding: '28px 20px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  No recorded activity yet.
                </div>
              ) : (
                timeline.slice(0, 120).map((event) => (
                  <div
                    key={event.id}
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '9px 20px',
                      borderBottom: '1px solid var(--table-border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, minWidth: 0 }}>
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: eventDotColor(event),
                          flexShrink: 0,
                          transform: 'translateY(-1px)',
                        }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 12.5,
                            color: 'var(--text-strong)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {event.title}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: 'var(--text-muted)',
                            fontFamily: 'var(--font-geist-mono), monospace',
                          }}
                        >
                          {event.detail}
                          {event.meta ? ` · ${event.meta}` : ''}
                        </div>
                      </div>
                    </div>

                    <div
                      title={format(new Date(event.at), 'MMM d, yyyy HH:mm')}
                      style={{
                        fontSize: 11,
                        color: 'var(--text-subtle)',
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontVariantNumeric: 'tabular-nums',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {relativeTime(event.at, referenceDate)}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div>
              {filteredProblems.length === 0 ? (
                <div style={{ padding: '28px 20px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {problems.length === 0 ? 'No problems added yet.' : 'No matching problems.'}
                </div>
              ) : (
                filteredProblems.map((p) => {
                  const diffStyle = getDifficultyStyle(p.difficulty);
                  const topicStyle = getTopicColor(p.topic);
                  const isOverdue =
                    p.status === 'ACTIVE' && new Date(p.nextRevisionAt).getTime() < referenceDate.getTime();
                  return (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '9px 20px',
                        borderBottom: '1px solid var(--table-border)',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          <PlatformLogo platform={p.platform} size={12} />
                          <span
                            style={{
                              fontSize: 11.5,
                              color: 'var(--text-muted)',
                              fontFamily: 'var(--font-geist-mono), monospace',
                            }}
                          >
                            #{p.problemNumber}
                          </span>
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              fontSize: 12.5,
                              fontWeight: 500,
                              color: 'var(--text-strong)',
                              textDecoration: 'none',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {p.title}
                            </span>
                            <ExternalLink style={{ width: 10, height: 10, opacity: 0.45, flexShrink: 0 }} />
                          </a>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4, flexWrap: 'wrap' }}>
                          <Pill bg={diffStyle.bg} text={diffStyle.text} border={diffStyle.border}>
                            {p.difficulty.charAt(0) + p.difficulty.slice(1).toLowerCase()}
                          </Pill>
                          {p.topic && (
                            <Pill bg={topicStyle.bg} text={topicStyle.text} border={topicStyle.border}>
                              {p.topic}
                            </Pill>
                          )}
                          <span
                            style={{
                              fontSize: 11,
                              color: 'var(--text-muted)',
                              fontFamily: 'var(--font-geist-mono), monospace',
                            }}
                          >
                            step {p.currentStep} · {p.revisionCount} rev
                          </span>
                        </div>
                      </div>

                      <div
                        style={{
                          textAlign: 'right',
                          fontSize: 11,
                          fontFamily: 'var(--font-geist-mono), monospace',
                          fontVariantNumeric: 'tabular-nums',
                          flexShrink: 0,
                          color: isOverdue
                            ? 'var(--error)'
                            : p.status === 'MASTERED'
                              ? 'var(--success)'
                              : 'var(--text-subtle)',
                        }}
                      >
                        {p.status === 'ACTIVE'
                          ? isOverdue
                            ? `overdue · ${format(new Date(p.nextRevisionAt), 'MMM d')}`
                            : `due ${format(new Date(p.nextRevisionAt), 'MMM d')}`
                          : p.status.toLowerCase()}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
