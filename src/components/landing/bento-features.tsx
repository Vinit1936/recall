'use client';

import { useRef, useState } from 'react';
import { BookOpen, Check, Database, FileSpreadsheet, RotateCcw } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { SheetCuratorLogo, YouTubeIcon } from '@/components/sheets/sheet-icons';
import { PlatformLogo } from '@/lib/platforms/logos';
import {
  TASK_STRIKE_STYLE,
  TASK_STRIKE_TRANSITION,
  TaskCheckbox,
  useTaskCheckStage,
} from '@/components/ui/task-list';

type ConfidenceKey = 'CLEAN' | 'SHAKY' | 'STRUGGLED';

const CONFIDENCE_VIEW: Record<
  ConfidenceKey,
  { label: string; color: string; bg: string; border: string; activeStep: number; nextLabel: string }
> = {
  CLEAN: {
    label: 'Clean',
    color: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.12)',
    border: 'rgba(74, 222, 128, 0.32)',
    activeStep: 2,
    nextLabel: 'Next review in 14 days',
  },
  SHAKY: {
    label: 'Shaky',
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.12)',
    border: 'rgba(251, 146, 60, 0.32)',
    activeStep: 1,
    nextLabel: 'Repeats in 7 days',
  },
  STRUGGLED: {
    label: 'Struggled',
    color: '#f87171',
    bg: 'rgba(248, 113, 113, 0.12)',
    border: 'rgba(248, 113, 113, 0.32)',
    activeStep: 0,
    nextLabel: 'Resets to 3 days',
  },
};

const SYNCED_SHEETS = [
  { slug: 'striver-a2z', title: "Striver's A2Z", baseDone: 42, total: 495, sourceUrl: 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet', era: 'new' },
  { slug: 'neetcode-150', title: 'NeetCode 150', baseDone: 31, total: 150, sourceUrl: 'https://neetcode.io/practice?tab=neetcode150', era: 'official' },
  { slug: 'grind-169', title: 'Grind 169', baseDone: 27, total: 169, sourceUrl: 'https://www.techinterviewhandbook.org/grind75?hours=40&weeks=26', era: 'official' },
  { slug: 'blind-75', title: 'Blind 75', baseDone: 18, total: 75, sourceUrl: 'https://leetcode.com/discuss/general-discussion/460599/blind-75-leetcode-questions', era: 'official' },
];

const PLATFORMS: Array<{ id: 'LEETCODE' | 'CODEFORCES' | 'GFG' | 'HACKERRANK' | 'CODECHEF'; name: string }> = [
  { id: 'LEETCODE', name: 'LeetCode' },
  { id: 'CODEFORCES', name: 'Codeforces' },
  { id: 'GFG', name: 'GFG' },
  { id: 'HACKERRANK', name: 'HackerRank' },
  { id: 'CODECHEF', name: 'CodeChef' },
];

export function BentoFeatures() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  const [syncedDone, setSyncedDone] = useState(true);
  const { filled, struck, onDrawn } = useTaskCheckStage(syncedDone);
  const [confidence, setConfidence] = useState<ConfidenceKey>('CLEAN');
  const [selectedCol, setSelectedCol] = useState('Pattern');

  const confMeta = CONFIDENCE_VIEW[confidence];
  const steps = ['3d', '7d', '14d', '30d'];

  return (
    <section
      id="features"
      style={{
        width: '100%',
        padding: '48px 24px 96px',
        scrollMarginTop: '68px',
      }}
    >
      <div ref={ref} style={{ maxWidth: '1120px', margin: '0 auto' }}>
        {/* Section Title */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          style={{ marginBottom: '40px', maxWidth: '620px' }}
        >
          <h2
            style={{
              margin: 0,
              marginBottom: '12px',
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontWeight: 500,
              fontSize: 'clamp(28px, 3.2vw, 40px)',
              lineHeight: 1.12,
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)',
            }}
          >
            Built for retention, not busywork.
          </h2>
          <p
            style={{
              margin: 0,
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '15.5px',
              lineHeight: 1.6,
              color: 'var(--text-secondary)',
            }}
          >
            Every detail removes spreadsheet overhead so your energy goes into solving and recalling patterns.
          </p>
        </motion.div>

        {/* 12-Column Asymmetric Bento Grid */}
        <div
          className="bento-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
            gap: '16px',
          }}
        >
          {/* Card 1 (7 cols): Cross-sheet canonical sync */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.6, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="bento-col-7"
            style={{
              gridColumn: 'span 7',
              borderRadius: '14px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '24px',
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  marginBottom: '8px',
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '18px',
                  fontWeight: 500,
                  letterSpacing: '-0.015em',
                  color: 'var(--text-primary)',
                }}
              >
                Solve once, sync everywhere
              </h3>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '14px',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                  maxWidth: '460px',
                }}
              >
                Checking off a canonical problem like Two Sum updates progress bars, bookmarks, and notes across every sheet that includes it.
              </p>
            </div>

            {/* Live interactive sync preview */}
            <div
              style={{
                borderRadius: '10px',
                border: '1px solid var(--demo-border)',
                background: 'var(--demo-bg)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '10px',
                  borderBottom: '1px solid var(--demo-border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <TaskCheckbox
                    checked={syncedDone}
                    filled={filled}
                    onDrawn={onDrawn}
                    onChange={() => setSyncedDone((v) => !v)}
                    title="Toggle Two Sum cross-sheet sync"
                    size={18}
                    accent="#F7981E"
                  />
                  <span
                    style={{
                      fontFamily: 'var(--font-geist-sans), sans-serif',
                      fontSize: '13.5px',
                      fontWeight: 500,
                      color: struck ? 'var(--demo-text-muted)' : 'var(--demo-text)',
                    }}
                  >
                    <motion.span
                      style={TASK_STRIKE_STYLE}
                      initial={false}
                      animate={{ backgroundSize: `${struck ? 100 : 0}% 1.5px` }}
                      transition={TASK_STRIKE_TRANSITION}
                    >
                      1. Two Sum
                    </motion.span>
                  </span>
                </div>

                <span
                  style={{
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: '11px',
                    color: syncedDone ? '#F7981E' : 'var(--demo-text-faint)',
                  }}
                >
                  {syncedDone ? 'Synced in 11 sheets' : 'Unchecked in 11 sheets'}
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '8px',
                }}
                className="bento-sync-mini-grid"
              >
                {SYNCED_SHEETS.map((s) => {
                  const done = s.baseDone + (syncedDone ? 1 : 0);
                  return (
                    <div
                      key={s.slug}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: 'var(--demo-surface)',
                        border: `1px solid ${syncedDone ? 'rgba(247, 152, 30, 0.25)' : 'var(--demo-border-subtle)'}`,
                        transition: 'border-color 0.2s ease',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                        <SheetCuratorLogo slug={s.slug} era={s.era} sourceUrl={s.sourceUrl} size={13} />
                        <span
                          style={{
                            fontFamily: 'var(--font-geist-sans), sans-serif',
                            fontSize: '12px',
                            color: 'var(--demo-text)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {s.title}
                        </span>
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-geist-mono), monospace',
                          fontSize: '11px',
                          color: syncedDone ? '#F7981E' : 'var(--demo-text-faint)',
                          fontVariantNumeric: 'tabular-nums',
                          flexShrink: 0,
                        }}
                      >
                        {done}/{s.total}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>

          {/* Card 2 (5 cols): Adaptive spaced repetition */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.6, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="bento-col-5"
            style={{
              gridColumn: 'span 5',
              borderRadius: '14px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '24px',
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  marginBottom: '8px',
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '18px',
                  fontWeight: 500,
                  letterSpacing: '-0.015em',
                  color: 'var(--text-primary)',
                }}
              >
                Confidence-driven schedule
              </h3>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '14px',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                }}
              >
                Rate each problem after solving. Clean advances along 3 → 7 → 14 → 30 days; weak ones stay close.
              </p>
            </div>

            <div
              style={{
                borderRadius: '10px',
                border: '1px solid var(--demo-border)',
                background: 'var(--demo-bg)',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              {/* Confidence selector pills */}
              <div style={{ display: 'flex', gap: '6px' }}>
                {(['CLEAN', 'SHAKY', 'STRUGGLED'] as ConfidenceKey[]).map((key) => {
                  const meta = CONFIDENCE_VIEW[key];
                  const active = confidence === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setConfidence(key)}
                      style={{
                        flex: 1,
                        padding: '7px 8px',
                        borderRadius: '7px',
                        border: `1px solid ${active ? meta.border : 'var(--demo-border)'}`,
                        background: active ? meta.bg : 'var(--demo-surface)',
                        color: active ? meta.color : 'var(--demo-text-muted)',
                        fontFamily: 'var(--font-geist-sans), sans-serif',
                        fontSize: '12px',
                        fontWeight: 500,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              {/* Interval Ladder */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                {steps.map((step, i) => {
                  const isActive = i === confMeta.activeStep;
                  const isPassed = i < confMeta.activeStep;
                  return (
                    <div
                      key={step}
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        padding: '8px 0',
                        borderRadius: '7px',
                        border: `1px solid ${isActive ? confMeta.border : 'var(--demo-border-subtle)'}`,
                        background: isActive ? confMeta.bg : 'var(--demo-surface)',
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontSize: '12px',
                        fontWeight: isActive ? 600 : 400,
                        color: isActive
                          ? confMeta.color
                          : isPassed
                            ? 'var(--demo-text)'
                            : 'var(--demo-text-faint)',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {step}
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: '11px',
                  color: confMeta.color,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <RotateCcw size={11.5} />
                  {confMeta.nextLabel}
                </span>
                <span style={{ color: 'var(--demo-text-faint)' }}>4 steps = Mastered</span>
              </div>
            </div>
          </motion.div>

          {/* Card 3 (5 cols): Multi-platform autofill & walkthroughs */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.6, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="bento-col-5"
            style={{
              gridColumn: 'span 5',
              borderRadius: '14px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '24px',
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  marginBottom: '8px',
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '18px',
                  fontWeight: 500,
                  letterSpacing: '-0.015em',
                  color: 'var(--text-primary)',
                }}
              >
                Instant metadata &amp; videos
              </h3>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '14px',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                }}
              >
                3,400+ LeetCode problems indexed locally, multi-platform URL parsing, plus verified video walkthroughs and editorials.
              </p>
            </div>

            <div
              style={{
                borderRadius: '10px',
                border: '1px solid var(--demo-border)',
                background: 'var(--demo-bg)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {PLATFORMS.map((p) => (
                  <span
                    key={p.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '5px 9px',
                      borderRadius: '6px',
                      background: 'var(--demo-surface)',
                      border: '1px solid var(--demo-border-subtle)',
                      fontFamily: 'var(--font-geist-sans), sans-serif',
                      fontSize: '11.5px',
                      color: 'var(--demo-text-muted)',
                    }}
                  >
                    <PlatformLogo platform={p.id} size={13} borderRadius={2} />
                    {p.name}
                  </span>
                ))}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '9px 11px',
                  borderRadius: '8px',
                  background: 'var(--demo-surface)',
                  border: '1px solid var(--demo-border-subtle)',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: '11.5px',
                    color: 'var(--demo-text)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  #53 · Kadane&apos;s Algorithm
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', flexShrink: 0 }}>
                  <span style={{ fontSize: '11px', color: 'var(--medium-text)', fontWeight: 500 }}>Med</span>
                  <YouTubeIcon size={13} />
                  <BookOpen size={12.5} style={{ color: 'var(--demo-text-muted)' }} />
                </span>
              </div>
            </div>
          </motion.div>

          {/* Card 4 (7 cols): Guest-ready + ownership */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.6, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="bento-col-7"
            style={{
              gridColumn: 'span 7',
              borderRadius: '14px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '24px',
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  marginBottom: '8px',
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '18px',
                  fontWeight: 500,
                  letterSpacing: '-0.015em',
                  color: 'var(--text-primary)',
                }}
              >
                Start without an account. Keep full control.
              </h3>
              <p
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '14px',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                  maxWidth: '480px',
                }}
              >
                Begin ticking sheets in guest mode immediately—your browser state merges cleanly when you sign in. Add custom columns or export anytime.
              </p>
            </div>

            <div
              style={{
                borderRadius: '10px',
                border: '1px solid var(--demo-border)',
                background: 'var(--demo-bg)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontFamily: 'var(--font-geist-sans), sans-serif',
                    fontSize: '12.5px',
                    color: 'var(--demo-text)',
                  }}
                >
                  <Database size={13.5} style={{ color: '#F7981E' }} />
                  Guest progress merges to cloud automatically on sign-in
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: '11px',
                    color: '#34d399',
                  }}
                >
                  <Check size={12} />
                  Zero data loss
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {['Pattern', 'Time Complexity', 'Companies Asked', 'Approach Notes'].map((col) => {
                  const active = selectedCol === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedCol(col)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '6px',
                        border: `1px solid ${active ? 'rgba(247, 152, 30, 0.4)' : 'var(--demo-border-subtle)'}`,
                        background: active ? 'rgba(247, 152, 30, 0.1)' : 'var(--demo-surface)',
                        color: active ? '#F7981E' : 'var(--demo-text-muted)',
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontSize: '11px',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      + {col}
                    </button>
                  );
                })}
                <span
                  style={{
                    marginLeft: 'auto',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: '11px',
                    color: 'var(--demo-text-faint)',
                  }}
                >
                  <FileSpreadsheet size={12.5} />
                  CSV Import / Export
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      <style>{`
        @media (max-width: 960px) {
          .bento-col-7,
          .bento-col-5 {
            grid-column: span 12 !important;
          }
        }
        @media (max-width: 560px) {
          .bento-sync-mini-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </section>
  );
}
