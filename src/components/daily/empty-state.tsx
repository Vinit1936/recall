'use client';

import Link from 'next/link';
import { formatDistanceToNowStrict, startOfDay } from 'date-fns';
import { PlatformLogo } from '@/lib/platforms/logos';

type UpcomingPreviewItem = {
  id: string;
  title: string;
  platform?: string;
  nextRevisionAt: string;
};

type EmptyStateProps = {
  totalProblems?: number;
  dueTomorrowCount?: number;
  dueDayAfterCount?: number;
  upcomingLaterCount?: number;
  upcomingPreview?: UpcomingPreviewItem[];
};

function formatUpcomingLabel(isoDate: string): string {
  const today = startOfDay(new Date());
  const target = startOfDay(new Date(isoDate));
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 1) return 'Tomorrow';
  return `in ${diffDays}d`;
}

export function EmptyState({
  totalProblems = 0,
  dueTomorrowCount = 0,
  dueDayAfterCount = 0,
  upcomingLaterCount = 0,
  upcomingPreview = [],
}: EmptyStateProps) {
  const queuedCount = dueTomorrowCount + dueDayAfterCount + upcomingLaterCount;

  const scheduleParts: string[] = [];
  if (dueTomorrowCount > 0) scheduleParts.push(`${dueTomorrowCount} tomorrow`);
  if (dueDayAfterCount > 0) scheduleParts.push(`${dueDayAfterCount} in 2d`);
  if (upcomingLaterCount > 0) scheduleParts.push(`${upcomingLaterCount} later`);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '64px 16px',
        gap: 12,
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--foreground)' }}>
        {totalProblems === 0 ? '⌈ Start your revision queue ⌋' : "⌈ You're all caught up ⌋"}
      </div>

      {totalProblems === 0 ? (
        <div style={{ fontSize: 14, color: 'var(--text-dim)', lineHeight: 1.6, marginTop: 4, maxWidth: 420 }}>
          Add problems you&apos;ve solved in All Problems. New problems arrive for their first review in 3 days.
        </div>
      ) : (
        <div style={{ fontSize: 14, color: 'var(--text-dim)', lineHeight: 1.6, marginTop: 4, maxWidth: 440 }}>
          No problems due today.
          {queuedCount > 0 && (
            <>
              <br />
              <span style={{ color: 'var(--text-normal)', fontWeight: 500 }}>
                {queuedCount} {queuedCount === 1 ? 'problem' : 'problems'} scheduled:
              </span>{' '}
              <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 12.5 }}>
                {scheduleParts.join(' · ')}
              </span>
            </>
          )}
        </div>
      )}

      {upcomingPreview.length > 0 && (
        <div
          style={{
            marginTop: 8,
            width: '100%',
            maxWidth: 420,
            background: 'var(--daily-card-bg)',
            border: '1px solid var(--daily-card-border)',
            borderRadius: 8,
            overflow: 'hidden',
            textAlign: 'left',
          }}
        >
          <div
            style={{
              padding: '7px 12px',
              background: 'var(--daily-header-bg)',
              borderBottom: '1px solid var(--table-border)',
              fontSize: 10.5,
              fontWeight: 600,
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              fontFamily: 'var(--font-geist-mono), monospace',
            }}
          >
            Next in queue
          </div>
          {upcomingPreview.map((item, idx) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '8px 12px',
                borderBottom: idx === upcomingPreview.length - 1 ? 'none' : '1px solid var(--table-border)',
                fontSize: 13,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <PlatformLogo platform={item.platform ?? 'LEETCODE'} size={15} padding={0} />
                <span style={{ color: 'var(--text-strong)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.title}
                </span>
              </div>
              <span
                title={formatDistanceToNowStrict(new Date(item.nextRevisionAt), { addSuffix: true })}
                style={{
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                  flexShrink: 0,
                }}
              >
                {formatUpcomingLabel(item.nextRevisionAt)}
              </span>
            </div>
          ))}
        </div>
      )}

      <Link
        href="/dashboard"
        style={{
          marginTop: 10,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          background: 'var(--icon-btn-bg)',
          border: '1px solid var(--icon-btn-border)',
          borderRadius: 6,
          color: 'var(--icon-btn-color)',
          fontSize: 13,
          padding: '7px 16px',
          textDecoration: 'none',
          transition: 'color 0.15s, border-color 0.15s',
        }}
      >
        {totalProblems === 0 ? 'Add solved problems →' : 'Go to All Problems →'}
      </Link>
    </div>
  );
}
