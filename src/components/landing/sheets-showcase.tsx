'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useInView } from 'motion/react';
import { BookOpen, Bookmark, Check, Sparkles } from 'lucide-react';
import { Chrome } from './chrome';
import { SheetCuratorLogo, YouTubeIcon } from '@/components/sheets/sheet-icons';
import { PlatformLogo } from '@/lib/platforms/logos';
import {
  TASK_FLICK,
  TASK_NUDGE_TRANSITION,
  TASK_STRIKE_STYLE,
  TASK_STRIKE_TRANSITION,
  TaskCheckbox,
  useTaskCheckStage,
} from '@/components/ui/task-list';
import type { SheetCategoryGroup, SheetManifestEntry } from '@/lib/sheets/types';

type DemoProblem = {
  canonicalKey: string;
  title: string;
  num?: number;
  difficulty: 'Easy' | 'Med' | 'Hard';
  platform: 'LEETCODE' | 'GFG';
  syncsIn: number;
};

type DemoSheetConfig = {
  slug: string;
  label: string;
  curator: string;
  era?: string;
  sourceUrl: string;
  totalCount: number;
  baseCompleted: number;
  sectionTitle: string;
  sections: string[];
  activeSectionIdx: number;
  problems: DemoProblem[];
};

const DEMO_SHEETS: DemoSheetConfig[] = [
  {
    slug: 'striver-a2z',
    label: "Striver's A2Z",
    curator: 'takeUforward',
    era: 'new',
    sourceUrl: 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet',
    totalCount: 495,
    baseCompleted: 42,
    sectionTitle: 'Arrays & Hashing',
    sections: ['Beginner Problems', 'Sorting', 'Arrays', 'Binary Search', 'Graphs', 'Dynamic Programming'],
    activeSectionIdx: 2,
    problems: [
      { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', num: 1, difficulty: 'Easy', platform: 'LEETCODE', syncsIn: 11 },
      { canonicalKey: 'leetcode:maximum-subarray', title: "Kadane's Algorithm / Max Subarray", num: 53, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 9 },
      { canonicalKey: 'leetcode:merge-intervals', title: 'Merge Overlapping Intervals', num: 56, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 10 },
      { canonicalKey: 'leetcode:trapping-rain-water', title: 'Trapping Rain Water', num: 42, difficulty: 'Hard', platform: 'LEETCODE', syncsIn: 8 },
    ],
  },
  {
    slug: 'neetcode-150',
    label: 'NeetCode 150',
    curator: 'NeetCode',
    era: 'official',
    sourceUrl: 'https://neetcode.io/practice?tab=neetcode150',
    totalCount: 150,
    baseCompleted: 31,
    sectionTitle: 'Sliding Window & Stack',
    sections: ['Arrays & Hashing', 'Two Pointers', 'Sliding Window', 'Stack', 'Trees', '1-D DP'],
    activeSectionIdx: 2,
    problems: [
      { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', num: 1, difficulty: 'Easy', platform: 'LEETCODE', syncsIn: 11 },
      { canonicalKey: 'leetcode:valid-parentheses', title: 'Valid Parentheses', num: 20, difficulty: 'Easy', platform: 'LEETCODE', syncsIn: 11 },
      { canonicalKey: 'leetcode:lru-cache', title: 'LRU Cache', num: 146, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 10 },
      { canonicalKey: 'leetcode:trapping-rain-water', title: 'Trapping Rain Water', num: 42, difficulty: 'Hard', platform: 'LEETCODE', syncsIn: 8 },
    ],
  },
  {
    slug: 'grind-169',
    label: 'Grind 169',
    curator: 'Yangshun Tay',
    era: 'official',
    sourceUrl: 'https://www.techinterviewhandbook.org/grind75?hours=40&weeks=26',
    totalCount: 169,
    baseCompleted: 27,
    sectionTitle: 'Priority Interview Patterns',
    sections: ['Array', 'Stack', 'Linked List', 'Binary Search', 'Graph', 'Dynamic Programming'],
    activeSectionIdx: 4,
    problems: [
      { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', num: 1, difficulty: 'Easy', platform: 'LEETCODE', syncsIn: 11 },
      { canonicalKey: 'leetcode:merge-intervals', title: 'Merge Intervals', num: 56, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 10 },
      { canonicalKey: 'leetcode:lru-cache', title: 'LRU Cache', num: 146, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 10 },
      { canonicalKey: 'leetcode:word-ladder', title: 'Word Ladder', num: 127, difficulty: 'Hard', platform: 'LEETCODE', syncsIn: 7 },
    ],
  },
  {
    slug: 'leetcode-top-150',
    label: 'LC Top 150',
    curator: 'LeetCode',
    era: 'official',
    sourceUrl: 'https://leetcode.com/studyplan/top-interview-150/',
    totalCount: 150,
    baseCompleted: 24,
    sectionTitle: 'Core Study Plan',
    sections: ['Array / String', 'Two Pointers', 'Intervals', 'Binary Tree', 'Graph General', '1D DP'],
    activeSectionIdx: 0,
    problems: [
      { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', num: 1, difficulty: 'Easy', platform: 'LEETCODE', syncsIn: 11 },
      { canonicalKey: 'leetcode:valid-parentheses', title: 'Valid Parentheses', num: 20, difficulty: 'Easy', platform: 'LEETCODE', syncsIn: 11 },
      { canonicalKey: 'leetcode:maximum-subarray', title: 'Maximum Subarray', num: 53, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 9 },
      { canonicalKey: 'leetcode:merge-intervals', title: 'Merge Intervals', num: 56, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 10 },
    ],
  },
  {
    slug: 'love-babbar-450',
    label: 'Babbar 450',
    curator: 'Love Babbar',
    era: 'classic',
    sourceUrl: 'https://450dsa.com/',
    totalCount: 448,
    baseCompleted: 54,
    sectionTitle: 'Arrays & Placement Prep',
    sections: ['Array', 'Matrix', 'String', 'Searching & Sorting', 'BackTracking', 'Dynamic Programming'],
    activeSectionIdx: 0,
    problems: [
      { canonicalKey: 'leetcode:maximum-subarray', title: "Kadane's Algorithm", num: 53, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 9 },
      { canonicalKey: 'leetcode:merge-intervals', title: 'Merge Intervals', num: 56, difficulty: 'Med', platform: 'LEETCODE', syncsIn: 10 },
      { canonicalKey: 'leetcode:valid-parentheses', title: 'Balanced Parenthesis', num: 20, difficulty: 'Easy', platform: 'LEETCODE', syncsIn: 11 },
      { canonicalKey: 'leetcode:trapping-rain-water', title: 'Trapping Rain Water', num: 42, difficulty: 'Hard', platform: 'LEETCODE', syncsIn: 8 },
    ],
  },
];

const CATEGORY_COLUMNS: Array<{
  key: SheetCategoryGroup;
  title: string;
  subtitle: string;
}> = [
  {
    key: 'complete',
    title: 'Complete Prep',
    subtitle: 'Zero-to-advanced DSA roadmaps',
  },
  {
    key: 'interview',
    title: 'Interview Prep',
    subtitle: 'Curated pattern & company sets',
  },
  {
    key: 'quick',
    title: 'Quick Revision',
    subtitle: 'High-yield final sprint lists',
  },
];

function diffStyle(difficulty: DemoProblem['difficulty']) {
  if (difficulty === 'Easy') {
    return { color: 'var(--easy-text)', background: 'var(--easy-bg)' };
  }
  if (difficulty === 'Hard') {
    return { color: 'var(--hard-text)', background: 'var(--hard-bg)' };
  }
  return { color: 'var(--medium-text)', background: 'var(--medium-bg)' };
}

function DemoSheetRow({
  problem,
  done,
  tracked,
  bookmarked,
  onToggleDone,
  onToggleTrack,
  onToggleBookmark,
}: {
  problem: DemoProblem;
  done: boolean;
  tracked: boolean;
  bookmarked: boolean;
  onToggleDone: () => void;
  onToggleTrack: () => void;
  onToggleBookmark: () => void;
}) {
  const { filled, struck, nudging, onDrawn, onStruck, onFlicked } = useTaskCheckStage(done);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        padding: '9px 14px',
        borderBottom: '1px solid var(--demo-border-subtle)',
        background: struck ? 'var(--demo-surface)' : 'transparent',
        transition: 'background 0.2s ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
        <TaskCheckbox
          checked={done}
          filled={filled}
          onDrawn={onDrawn}
          onChange={onToggleDone}
          title={`Toggle ${problem.title}`}
          size={18}
          accent="#F7981E"
        />

        <motion.div
          animate={{ x: nudging ? TASK_FLICK : 0 }}
          transition={nudging ? TASK_NUDGE_TRANSITION : { duration: 0 }}
          onAnimationComplete={onFlicked}
          style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0, flex: 1 }}
        >
          <span
            style={{
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '12.5px',
              fontWeight: 500,
              color: struck ? 'var(--demo-text-muted)' : 'var(--demo-text)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              transition: 'color 0.25s ease',
            }}
          >
            <motion.span
              style={TASK_STRIKE_STYLE}
              initial={false}
              animate={{ backgroundSize: `${struck ? 100 : 0}% 1.5px` }}
              transition={TASK_STRIKE_TRANSITION}
              onAnimationComplete={onStruck}
            >
              {problem.title}
            </motion.span>
          </span>

          <span
            style={{
              ...diffStyle(problem.difficulty),
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '10px',
              fontWeight: 500,
              padding: '1px 5px',
              borderRadius: '4px',
              lineHeight: 1.4,
              flexShrink: 0,
            }}
          >
            {problem.difficulty}
          </span>

          {problem.num && (
            <span
              className="demo-num-tag"
              style={{
                fontFamily: 'var(--font-geist-mono), monospace',
                fontSize: '10.5px',
                color: 'var(--demo-text-faint)',
                flexShrink: 0,
              }}
            >
              #{problem.num}
            </span>
          )}
        </motion.div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
        <span
          className="demo-resource-icons"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: 0.8 }}
        >
          <YouTubeIcon size={13} />
          <PlatformLogo platform={problem.platform} size={13} borderRadius={2} />
          <BookOpen size={12.5} style={{ color: 'var(--demo-text-muted)' }} />
        </span>

        <button
          type="button"
          onClick={onToggleBookmark}
          aria-label={`Bookmark ${problem.title}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '24px',
            height: '24px',
            borderRadius: '5px',
            border: 'none',
            background: 'transparent',
            color: bookmarked ? '#F7981E' : 'var(--demo-text-faint)',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          <Bookmark size={12.5} className={bookmarked ? 'fill-current' : undefined} />
        </button>

        <button
          type="button"
          onClick={onToggleTrack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 8px',
            borderRadius: '5px',
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontSize: '11px',
            fontWeight: 500,
            cursor: 'pointer',
            border: tracked
              ? '1px solid rgba(52, 211, 153, 0.35)'
              : '1px solid var(--demo-control-border)',
            background: tracked ? 'rgba(52, 211, 153, 0.12)' : 'var(--demo-control)',
            color: tracked ? '#34d399' : 'var(--demo-text-muted)',
            transition: 'all 0.15s ease',
            minWidth: '64px',
            justifyContent: 'center',
          }}
        >
          {tracked ? (
            <>
              <Check size={10.5} />
              <span>In 3d</span>
            </>
          ) : (
            <span>+ Track</span>
          )}
        </button>
      </div>
    </div>
  );
}

export function SheetsShowcase({ sheets }: { sheets: SheetManifestEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [hoveredSidebarIdx, setHoveredSidebarIdx] = useState<number | null>(null);
  // Pre-seed Two Sum as completed + tracked so first-time visitors immediately see live cross-sheet sync
  const [completedKeys, setCompletedKeys] = useState<Record<string, boolean>>({
    'leetcode:two-sum': true,
  });
  const [trackedKeys, setTrackedKeys] = useState<Record<string, boolean>>({
    'leetcode:two-sum': true,
    'leetcode:lru-cache': true,
  });
  const [bookmarkedKeys, setBookmarkedKeys] = useState<Record<string, boolean>>({
    'leetcode:trapping-rain-water': true,
  });
  const [lastSyncedNotice, setLastSyncedNotice] = useState<string>(
    'Two Sum synced across 11 matching sheets'
  );

  const activeSheet = DEMO_SHEETS[activeSheetIdx] ?? DEMO_SHEETS[0];

  const groupedCatalog = useMemo(() => {
    const byGroup = new Map<SheetCategoryGroup, SheetManifestEntry[]>();
    for (const col of CATEGORY_COLUMNS) {
      byGroup.set(
        col.key,
        sheets.filter((s) => s.categoryGroup === col.key)
      );
    }
    return byGroup;
  }, [sheets]);

  const totalEntries = useMemo(
    () => sheets.reduce((acc, s) => acc + s.stats.totalItems, 0),
    [sheets]
  );

  const liveDoneInSheet = activeSheet.problems.reduce(
    (acc, p) => acc + (completedKeys[p.canonicalKey] ? 1 : 0),
    0
  );
  const displayDoneCount = activeSheet.baseCompleted + liveDoneInSheet;

  const toggleDone = (p: DemoProblem) => {
    setCompletedKeys((prev) => {
      const next = !prev[p.canonicalKey];
      setLastSyncedNotice(
        next
          ? `${p.title} checked across all ${p.syncsIn} sheets containing it`
          : `${p.title} updated across ${p.syncsIn} matching sheets`
      );
      return { ...prev, [p.canonicalKey]: next };
    });
  };

  const toggleTrack = (p: DemoProblem) => {
    setTrackedKeys((prev) => {
      const next = !prev[p.canonicalKey];
      setLastSyncedNotice(
        next
          ? `${p.title} scheduled in Daily Revision (+3d)`
          : `${p.title} removed from demo queue`
      );
      return { ...prev, [p.canonicalKey]: next };
    });
  };

  const toggleBookmark = (p: DemoProblem) => {
    setBookmarkedKeys((prev) => {
      const next = !prev[p.canonicalKey];
      setLastSyncedNotice(
        next ? `${p.title} bookmarked across all sheets` : `${p.title} bookmark cleared`
      );
      return { ...prev, [p.canonicalKey]: next };
    });
  };

  const activeRailIdx = hoveredSidebarIdx ?? activeSheet.activeSectionIdx;
  const railCenterPx = 14 + activeRailIdx * 28;

  return (
    <section
      id="dsa-sheets"
      data-sheets-showcase
      style={{
        position: 'relative',
        width: '100%',
        borderTop: '1px solid var(--border)',
        background: 'var(--bg)',
        scrollMarginTop: '60px',
      }}
    >
      <div
        ref={ref}
        style={{
          maxWidth: 'clamp(1280px, 92vw, 1800px)',
          margin: '0 auto',
          padding: '96px 40px 84px',
        }}
        className="sheets-showcase-wrap"
      >
        {/* Top Split Showcase */}
        <div
          className="sheets-showcase-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(340px, 440px) minmax(0, 1fr)',
            gap: '56px',
            alignItems: 'center',
          }}
        >
          {/* Left Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          >
            <div
              style={{
                fontFamily: 'var(--font-geist-mono), monospace',
                fontSize: '10.5px',
                color: '#ff6b00',
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                marginBottom: '16px',
              }}
            >
              Curated DSA Sheets · {sheets.length} Roadmaps
            </div>

            <h2
              style={{
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontWeight: 300,
                fontSize: 'clamp(30px, 3vw, 44px)',
                lineHeight: 1.12,
                letterSpacing: '-0.025em',
                margin: 0,
                marginBottom: '18px',
                color: 'var(--text-primary)',
              }}
            >
              Every famous sheet.
              <span style={{ display: 'block', color: 'var(--hero-muted-text, #71717a)' }}>
                Synced in one workspace.
              </span>
            </h2>

            <p
              style={{
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '14.5px',
                lineHeight: 1.7,
                color: 'var(--text-secondary)',
                margin: 0,
                marginBottom: '24px',
                maxWidth: '430px',
              }}
            >
              Pick Striver&apos;s A2Z, NeetCode 150, Grind 169, LeetCode Top 150, Blind 75, or Love Babbar 450 without scattered spreadsheets. Every shared problem links cleanly by canonical key—with verified YouTube walkthroughs, editorials, and 1-click spaced repetition.
            </p>

            {/* Concise mechanical truths (no decorative icon boxes) */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                paddingTop: '16px',
                borderTop: '1px solid var(--border)',
                marginBottom: '28px',
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '13px',
                color: 'var(--text-secondary)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>Cross-sheet sync</span>
                <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: '12px' }}>
                  {totalEntries.toLocaleString()} indexed entries
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>Walkthroughs &amp; editorials</span>
                <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: '12px' }}>
                  Verified YouTube + articles
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px' }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>Instant guest start</span>
                <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: '12px' }}>
                  Checkmarks &amp; bookmarks, 0 login
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <Link
                href={`/sheets/${activeSheet.slug}`}
                style={{
                  background: 'var(--text-primary)',
                  color: 'var(--bg)',
                  fontSize: '13px',
                  fontWeight: 600,
                  height: '38px',
                  padding: '0 18px',
                  borderRadius: '8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  textDecoration: 'none',
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  transition: 'transform 0.15s ease, opacity 0.15s ease',
                }}
              >
                Open {activeSheet.label} →
              </Link>
              <Link
                href="/sheets"
                style={{
                  color: 'var(--text-secondary)',
                  fontSize: '13px',
                  fontWeight: 500,
                  height: '38px',
                  padding: '0 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  textDecoration: 'none',
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                }}
              >
                View all {sheets.length} sheets
              </Link>
            </div>
          </motion.div>

          {/* Right Column — Live Interactive DSA Sheets Explorer inside Chrome */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 24 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.12 }}
            style={{ minWidth: 0, width: '100%' }}
          >
            <Chrome url={`recallx.tech/sheets/${activeSheet.slug}`}>
              <div
                style={{
                  background: 'var(--demo-bg)',
                  color: 'var(--demo-text)',
                  padding: '16px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                {/* Interactive Sheet Switcher Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                    paddingBottom: '12px',
                    borderBottom: '1px solid var(--demo-border-subtle)',
                  }}
                >
                  {DEMO_SHEETS.map((s, idx) => {
                    const active = idx === activeSheetIdx;
                    return (
                      <button
                        key={s.slug}
                        type="button"
                        onClick={() => {
                          setActiveSheetIdx(idx);
                          setHoveredSidebarIdx(null);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '5px 10px',
                          borderRadius: '6px',
                          border: `1px solid ${active ? 'rgba(247, 152, 30, 0.45)' : 'var(--demo-border)'}`,
                          background: active ? 'rgba(247, 152, 30, 0.12)' : 'var(--demo-surface)',
                          color: active ? 'var(--demo-text)' : 'var(--demo-text-muted)',
                          fontFamily: 'var(--font-geist-sans), sans-serif',
                          fontSize: '12px',
                          fontWeight: active ? 600 : 500,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <SheetCuratorLogo slug={s.slug} era={s.era} sourceUrl={s.sourceUrl} size={13} />
                        <span>{s.label}</span>
                        <span
                          style={{
                            fontFamily: 'var(--font-geist-mono), monospace',
                            fontSize: '10.5px',
                            color: active ? '#F7981E' : 'var(--demo-text-faint)',
                          }}
                        >
                          {s.totalCount}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Inner 2-column Workspace Preview (Accordion Card + HookSidebar) */}
                <div
                  className="sheets-chrome-inner"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) 172px',
                    gap: '18px',
                    alignItems: 'start',
                  }}
                >
                  {/* Problem Card */}
                  <div
                    style={{
                      border: '1px solid var(--demo-border)',
                      borderRadius: '10px',
                      background: 'var(--demo-surface-raised)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 14px',
                        borderBottom: '1px solid var(--demo-border)',
                        background: 'var(--demo-surface)',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--font-geist-sans), sans-serif',
                          fontSize: '13px',
                          fontWeight: 600,
                          color: 'var(--demo-text)',
                        }}
                      >
                        {activeSheet.sectionTitle}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div
                          style={{
                            width: '56px',
                            height: '4px',
                            borderRadius: '999px',
                            background: 'var(--demo-border)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${Math.min(100, Math.round((displayDoneCount / activeSheet.totalCount) * 100) + 12)}%`,
                              background: '#F7981E',
                              transition: 'width 0.3s ease',
                            }}
                          />
                        </div>
                        <span
                          style={{
                            fontFamily: 'var(--font-geist-mono), monospace',
                            fontSize: '11px',
                            color: 'var(--demo-text-muted)',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {displayDoneCount}/{activeSheet.totalCount}
                        </span>
                      </div>
                    </div>

                    <div>
                      {activeSheet.problems.map((p) => (
                        <DemoSheetRow
                          key={`${activeSheet.slug}:${p.canonicalKey}`}
                          problem={p}
                          done={Boolean(completedKeys[p.canonicalKey])}
                          tracked={Boolean(trackedKeys[p.canonicalKey])}
                          bookmarked={Boolean(bookmarkedKeys[p.canonicalKey])}
                          onToggleDone={() => toggleDone(p)}
                          onToggleTrack={() => toggleTrack(p)}
                          onToggleBookmark={() => toggleBookmark(p)}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Mini HookSidebar Preview */}
                  <div
                    className="sheets-chrome-rail"
                    onMouseLeave={() => setHoveredSidebarIdx(null)}
                    style={{ paddingTop: '2px' }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-geist-sans), sans-serif',
                        fontSize: '10.5px',
                        fontWeight: 600,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: 'var(--demo-text-muted)',
                        paddingBottom: '8px',
                        paddingLeft: '2px',
                      }}
                    >
                      Sections
                    </div>
                    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {/* Vertical dashed rail + curve to active/hovered item */}
                      <span
                        aria-hidden
                        style={{
                          position: 'absolute',
                          left: '2px',
                          top: 0,
                          width: '1px',
                          height: `${Math.max(0, railCenterPx - 6)}px`,
                          backgroundImage:
                            'repeating-linear-gradient(to top, transparent 0 2px, #F7981E 2px 4px)',
                          transition: 'height 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      />
                      <svg
                        width="12"
                        height="7"
                        viewBox="0 0 12 7"
                        fill="none"
                        aria-hidden
                        style={{
                          position: 'absolute',
                          left: '2px',
                          top: `${railCenterPx - 6}px`,
                          color: '#F7981E',
                          transition: 'top 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      >
                        <path d="M0.5 0a6 6 0 0 0 6 6H12" stroke="currentColor" strokeDasharray="2 2" />
                      </svg>

                      {activeSheet.sections.map((sec, idx) => {
                        const isCur = idx === activeRailIdx;
                        return (
                          <button
                            key={sec}
                            type="button"
                            onMouseEnter={() => setHoveredSidebarIdx(idx)}
                            style={{
                              height: '26px',
                              paddingLeft: '18px',
                              paddingRight: '4px',
                              border: 'none',
                              background: 'transparent',
                              textAlign: 'left',
                              fontFamily: 'var(--font-geist-sans), sans-serif',
                              fontSize: '11.5px',
                              color: isCur ? 'var(--demo-text)' : 'var(--demo-text-faint)',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              transition: 'color 0.15s ease',
                            }}
                          >
                            {sec}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Live Sync Callout Footer inside Chrome */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                    paddingTop: '10px',
                    borderTop: '1px solid var(--demo-border-subtle)',
                    fontSize: '11.5px',
                    color: 'var(--demo-text-muted)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={12.5} style={{ color: '#F7981E', flexShrink: 0 }} />
                    <span>{lastSyncedNotice}</span>
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-geist-mono), monospace',
                      fontSize: '10.5px',
                      color: 'var(--demo-text-faint)',
                    }}
                  >
                    Try clicking a checkmark or switching sheets
                  </span>
                </div>
              </div>
            </Chrome>
          </motion.div>
        </div>

        {/* Full 15-Sheet Architectural Directory (SSR HTML Internal Links for SEO) */}
        <nav
          aria-label="Curated DSA sheets directory"
          style={{
            marginTop: '72px',
            borderTop: '1px solid var(--border)',
            paddingTop: '48px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
              marginBottom: '28px',
            }}
          >
            <h3
              style={{
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '16px',
                fontWeight: 500,
                color: 'var(--text-primary)',
                margin: 0,
                letterSpacing: '-0.01em',
              }}
            >
              All {sheets.length} sheets indexed &amp; ready to track
            </h3>
            <Link
              href="/sheets"
              style={{
                fontFamily: 'var(--font-geist-mono), monospace',
                fontSize: '11.5px',
                color: 'var(--text-secondary)',
                textDecoration: 'none',
              }}
            >
              Open Sheets Catalog →
            </Link>
          </div>

          <div
            className="sheets-directory-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '1px',
              background: 'var(--border)',
              border: '1px solid var(--border)',
            }}
          >
            {CATEGORY_COLUMNS.map((col) => {
              const items = groupedCatalog.get(col.key) ?? [];
              return (
                <div
                  key={col.key}
                  style={{
                    background: 'var(--surface)',
                    padding: '24px 24px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontSize: '10.5px',
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                      }}
                    >
                      {col.title}
                    </div>
                    <div
                      style={{
                        fontFamily: 'var(--font-geist-sans), sans-serif',
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                        marginTop: '3px',
                      }}
                    >
                      {col.subtitle}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {items.map((sheet) => (
                      <Link
                        key={sheet.slug}
                        href={`/sheets/${sheet.slug}`}
                        className="sheet-directory-row"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '7px 8px',
                          margin: '0 -8px',
                          borderRadius: '6px',
                          textDecoration: 'none',
                          transition: 'background 0.14s ease',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            minWidth: 0,
                          }}
                        >
                          <SheetCuratorLogo
                            slug={sheet.slug}
                            era={sheet.era}
                            sourceUrl={sheet.sourceUrl}
                            size={14}
                          />
                          <span
                            style={{
                              fontFamily: 'var(--font-geist-sans), sans-serif',
                              fontSize: '13px',
                              fontWeight: 500,
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {sheet.title}
                          </span>
                          {sheet.era === 'new' && (
                            <span
                              style={{
                                fontFamily: 'var(--font-geist-mono), monospace',
                                fontSize: '9.5px',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                color: '#F7981E',
                                background: 'rgba(247, 152, 30, 0.1)',
                              }}
                            >
                              2026
                            </span>
                          )}
                          {sheet.era === 'classic' && (
                            <span
                              style={{
                                fontFamily: 'var(--font-geist-mono), monospace',
                                fontSize: '9.5px',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              Old
                            </span>
                          )}
                        </span>

                        <span
                          style={{
                            fontFamily: 'var(--font-geist-mono), monospace',
                            fontSize: '11.5px',
                            color: 'var(--text-secondary)',
                            fontVariantNumeric: 'tabular-nums',
                            flexShrink: 0,
                          }}
                        >
                          {sheet.stats.totalItems} →
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </nav>
      </div>

      <style>{`
        .sheet-directory-row:hover {
          background: var(--demo-surface-raised);
        }
        @media (max-width: 1024px) {
          .sheets-showcase-wrap {
            padding: 64px 24px !important;
          }
          .sheets-showcase-grid {
            grid-template-columns: 1fr !important;
            gap: 36px !important;
          }
          .sheets-directory-grid {
            grid-template-columns: 1fr !important;
          }
        }
        @media (max-width: 640px) {
          .sheets-chrome-inner {
            grid-template-columns: 1fr !important;
          }
          .sheets-chrome-rail {
            display: none !important;
          }
          .demo-resource-icons,
          .demo-num-tag {
            display: none !important;
          }
        }
      `}</style>
    </section>
  );
}
