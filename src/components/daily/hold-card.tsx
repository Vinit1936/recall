'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import { motion } from 'motion/react';
import { Play, Loader2 } from 'lucide-react';
import type { ActiveHold } from '@/hooks/use-revision-hold';

type RevisionHoldCardProps = {
  hold: ActiveHold;
  activeCount: number;
  dueTomorrowCount: number;
  dueDayAfterCount: number;
  resuming: boolean;
  onResume: () => void;
};

export function RevisionHoldCard({
  hold,
  activeCount,
  dueTomorrowCount,
  dueDayAfterCount,
  resuming,
  onResume,
}: RevisionHoldCardProps) {
  const startedLabel = format(new Date(hold.startedAt), 'MMM d');
  const pausedLabel =
    hold.pausedDays === 0
      ? 'Started today'
      : hold.pausedDays === 1
        ? '1 day paused'
        : `${hold.pausedDays} days paused`;

  const queueDetail =
    dueTomorrowCount > 0 || dueDayAfterCount > 0
      ? `${dueTomorrowCount} tomorrow · ${dueDayAfterCount} in 2d`
      : `${activeCount} active`;

  return (
    <motion.div
      key="hold-card"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      data-revision-hold-card
      style={{
        border: '1px solid var(--daily-card-border)',
        borderRadius: 8,
        background: 'var(--daily-card-bg)',
        padding: '48px 24px',
        textAlign: 'center',
      }}
    >
      <div style={{ maxWidth: 460, margin: '0 auto' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: 11.5,
            color: '#fb923c',
            marginBottom: 12,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: '#fb923c',
              display: 'inline-block',
            }}
          />
          On hold since {startedLabel} · {pausedLabel}
        </div>

        <h2
          style={{
            margin: 0,
            fontSize: 19,
            fontWeight: 600,
            color: 'var(--foreground)',
            letterSpacing: '-0.01em',
          }}
        >
          Revisions are paused
        </h2>

        <p
          style={{
            margin: '8px auto 16px',
            fontSize: 13.5,
            lineHeight: 1.55,
            color: 'var(--text-dim)',
          }}
        >
          Your streak is protected and due dates are frozen. Resuming shifts active problems forward by{' '}
          <span style={{ color: 'var(--text-strong)', fontFamily: 'var(--font-geist-mono), monospace' }}>
            +{hold.pausedDays}d
          </span>
          .
        </p>

        <div
          style={{
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: 12,
            color: 'var(--text-muted)',
            marginBottom: 24,
          }}
        >
          Frozen queue: {queueDetail}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            data-resume-revisions-btn
            onClick={onResume}
            disabled={resuming}
            style={{
              background: 'var(--new-problem-btn-bg)',
              border: '1px solid var(--new-problem-btn-border)',
              borderRadius: 6,
              color: 'var(--new-problem-btn-color)',
              fontSize: 13,
              fontWeight: 500,
              padding: '7px 16px',
              cursor: resuming ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              opacity: resuming ? 0.75 : 1,
              transition: 'opacity 0.15s ease, transform 0.1s ease',
            }}
            onMouseEnter={(e) => {
              if (!resuming) e.currentTarget.style.opacity = '0.88';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = resuming ? '0.75' : '1';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            onMouseDown={(e) => {
              if (!resuming) e.currentTarget.style.transform = 'scale(0.98)';
            }}
            onMouseUp={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            {resuming ? <Loader2 size={13} className="animate-spin" /> : <Play size={12} fill="currentColor" />}
            {resuming ? 'Resuming...' : 'Resume revisions'}
          </button>

          <Link
            href="/dashboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '7px 14px',
              borderRadius: 6,
              background: 'var(--icon-btn-bg)',
              border: '1px solid var(--icon-btn-border)',
              color: 'var(--text-normal)',
              fontSize: 13,
              textDecoration: 'none',
              transition: 'border-color 0.15s ease, color 0.15s ease',
            }}
          >
            View all problems →
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
