'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Bookmark, Check, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { Chrome } from './chrome';
import { SheetCuratorLogo, YouTubeIcon } from '@/components/sheets/sheet-icons';
import { HookSidebar } from '@/components/ui/hook-sidebar';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import {
  TASK_FLICK,
  TASK_NUDGE_TRANSITION,
  TASK_STRIKE_STYLE,
  TASK_STRIKE_TRANSITION,
  TaskCheckbox,
  useTaskCheckStage,
} from '@/components/ui/task-list';
import { PlatformLogo } from '@/lib/platforms/logos';
import type { SheetCategoryGroup, SheetManifestEntry } from '@/lib/sheets/types';

type DemoProblem = {
  canonicalKey: string;
  title: string;
  difficulty: 'Easy' | 'Med' | 'Hard';
  platform: 'LEETCODE' | 'GFG';
};

type DemoSection = {
  title: string;
  doneBase: number;
  totalCount: number;
  problems: DemoProblem[];
};

type DemoSheetConfig = {
  slug: string;
  label: string;
  fullTitle: string;
  era?: string;
  sourceUrl: string;
  totalCount: number;
  baseCompleted: number;
  defaultSectionIdx: number;
  sections: DemoSection[];
};

const DEMO_SHEETS: DemoSheetConfig[] = [
  {
    slug: 'striver-a2z',
    label: "Striver's A2Z",
    fullTitle: "Striver's A2Z DSA Sheet",
    era: 'new',
    sourceUrl: 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet',
    totalCount: 495,
    baseCompleted: 42,
    defaultSectionIdx: 1,
    sections: [
      {
        title: 'Sorting',
        doneBase: 6,
        totalCount: 7,
        problems: [
          { canonicalKey: 'tuf:selection-sort', title: 'Selection Sort', difficulty: 'Easy', platform: 'GFG' },
          { canonicalKey: 'tuf:bubble-sort', title: 'Bubble Sort', difficulty: 'Easy', platform: 'GFG' },
          { canonicalKey: 'tuf:merge-sort', title: 'Merge Sort', difficulty: 'Med', platform: 'GFG' },
          { canonicalKey: 'tuf:quick-sort', title: 'Quick Sort', difficulty: 'Med', platform: 'GFG' },
        ],
      },
      {
        title: 'Arrays',
        doneBase: 14,
        totalCount: 40,
        problems: [
          { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:maximum-subarray', title: "Kadane's Algorithm", difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:merge-intervals', title: 'Merge Overlapping Intervals', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:trapping-rain-water', title: 'Trapping Rain Water', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Binary Search',
        doneBase: 8,
        totalCount: 32,
        problems: [
          { canonicalKey: 'leetcode:binary-search', title: 'Binary Search', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:search-in-rotated-sorted-array', title: 'Search in Rotated Sorted Array', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:koko-eating-bananas', title: 'Koko Eating Bananas', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:median-of-two-sorted-arrays', title: 'Median of Two Sorted Arrays', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Graphs',
        doneBase: 5,
        totalCount: 54,
        problems: [
          { canonicalKey: 'leetcode:number-of-islands', title: 'Number of Islands', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:rotting-oranges', title: 'Rotting Oranges', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:course-schedule', title: 'Course Schedule', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:word-ladder', title: 'Word Ladder', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Dynamic Programming',
        doneBase: 9,
        totalCount: 56,
        problems: [
          { canonicalKey: 'leetcode:climbing-stairs', title: 'Climbing Stairs', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:house-robber', title: 'House Robber', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:coin-change', title: 'Coin Change', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:edit-distance', title: 'Edit Distance', difficulty: 'Med', platform: 'LEETCODE' },
        ],
      },
    ],
  },
  {
    slug: 'neetcode-150',
    label: 'NeetCode 150',
    fullTitle: 'NeetCode 150',
    era: 'official',
    sourceUrl: 'https://neetcode.io/practice?tab=neetcode150',
    totalCount: 150,
    baseCompleted: 31,
    defaultSectionIdx: 1,
    sections: [
      {
        title: 'Arrays & Hashing',
        doneBase: 7,
        totalCount: 9,
        problems: [
          { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:group-anagrams', title: 'Group Anagrams', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:top-k-frequent-elements', title: 'Top K Frequent Elements', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:longest-consecutive-sequence', title: 'Longest Consecutive Sequence', difficulty: 'Med', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Sliding Window',
        doneBase: 4,
        totalCount: 6,
        problems: [
          { canonicalKey: 'leetcode:best-time-to-buy-and-sell-stock', title: 'Best Time to Buy & Sell Stock', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:longest-substring-without-repeating-characters', title: 'Longest Substring Without Repeating', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:minimum-window-substring', title: 'Minimum Window Substring', difficulty: 'Hard', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:sliding-window-maximum', title: 'Sliding Window Maximum', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Stack',
        doneBase: 5,
        totalCount: 7,
        problems: [
          { canonicalKey: 'leetcode:valid-parentheses', title: 'Valid Parentheses', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:min-stack', title: 'Min Stack', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:daily-temperatures', title: 'Daily Temperatures', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:largest-rectangle-in-histogram', title: 'Largest Rectangle in Histogram', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Trees',
        doneBase: 8,
        totalCount: 15,
        problems: [
          { canonicalKey: 'leetcode:invert-binary-tree', title: 'Invert Binary Tree', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:lowest-common-ancestor-of-a-binary-search-tree', title: 'Lowest Common Ancestor of BST', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:binary-tree-level-order-traversal', title: 'Binary Tree Level Order Traversal', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:binary-tree-maximum-path-sum', title: 'Binary Tree Maximum Path Sum', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
    ],
  },
  {
    slug: 'grind-169',
    label: 'Grind 169',
    fullTitle: 'Grind 169',
    era: 'official',
    sourceUrl: 'https://www.techinterviewhandbook.org/grind75?hours=40&weeks=26',
    totalCount: 169,
    baseCompleted: 27,
    defaultSectionIdx: 0,
    sections: [
      {
        title: 'Array & Intervals',
        doneBase: 10,
        totalCount: 24,
        problems: [
          { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:merge-intervals', title: 'Merge Intervals', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:insert-interval', title: 'Insert Interval', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:trapping-rain-water', title: 'Trapping Rain Water', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Linked List & Cache',
        doneBase: 6,
        totalCount: 14,
        problems: [
          { canonicalKey: 'leetcode:reverse-linked-list', title: 'Reverse Linked List', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:lru-cache', title: 'LRU Cache', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:merge-k-sorted-lists', title: 'Merge K Sorted Lists', difficulty: 'Hard', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:copy-list-with-random-pointer', title: 'Copy List with Random Pointer', difficulty: 'Med', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Graph',
        doneBase: 5,
        totalCount: 21,
        problems: [
          { canonicalKey: 'leetcode:clone-graph', title: 'Clone Graph', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:course-schedule', title: 'Course Schedule', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:rotting-oranges', title: 'Rotting Oranges', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:word-ladder', title: 'Word Ladder', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Dynamic Programming',
        doneBase: 6,
        totalCount: 17,
        problems: [
          { canonicalKey: 'leetcode:maximum-subarray', title: 'Maximum Subarray', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:coin-change', title: 'Coin Change', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:word-break', title: 'Word Break', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:longest-increasing-subsequence', title: 'Longest Increasing Subsequence', difficulty: 'Med', platform: 'LEETCODE' },
        ],
      },
    ],
  },
  {
    slug: 'leetcode-top-150',
    label: 'LC Top 150',
    fullTitle: 'LeetCode Top Interview 150',
    era: 'official',
    sourceUrl: 'https://leetcode.com/studyplan/top-interview-150/',
    totalCount: 150,
    baseCompleted: 24,
    defaultSectionIdx: 0,
    sections: [
      {
        title: 'Array / String',
        doneBase: 9,
        totalCount: 24,
        problems: [
          { canonicalKey: 'leetcode:two-sum', title: 'Two Sum', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:jump-game', title: 'Jump Game', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:product-of-array-except-self', title: 'Product of Array Except Self', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:trapping-rain-water', title: 'Trapping Rain Water', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Intervals',
        doneBase: 4,
        totalCount: 4,
        problems: [
          { canonicalKey: 'leetcode:summary-ranges', title: 'Summary Ranges', difficulty: 'Easy', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:merge-intervals', title: 'Merge Intervals', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:insert-interval', title: 'Insert Interval', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:minimum-number-of-arrows-to-burst-balloons', title: 'Min Arrows to Burst Balloons', difficulty: 'Med', platform: 'LEETCODE' },
        ],
      },
      {
        title: 'Kadane & Heap',
        doneBase: 5,
        totalCount: 6,
        problems: [
          { canonicalKey: 'leetcode:maximum-subarray', title: 'Maximum Subarray', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:kth-largest-element-in-an-array', title: 'Kth Largest Element', difficulty: 'Med', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:find-median-from-data-stream', title: 'Find Median from Data Stream', difficulty: 'Hard', platform: 'LEETCODE' },
          { canonicalKey: 'leetcode:ipo', title: 'IPO', difficulty: 'Hard', platform: 'LEETCODE' },
        ],
      },
    ],
  },
];

type DirectoryTab = 'all' | SheetCategoryGroup;

const DIRECTORY_TABS: Array<{ key: DirectoryTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'complete', label: 'Complete Prep' },
  { key: 'interview', label: 'Interview Prep' },
  { key: 'quick', label: 'Quick Revision' },
];

const BULLETS = [
  { title: 'Cross-sheet sync', desc: 'Solve a shared problem once and update every overlapping sheet' },
  { title: 'Built-in walkthroughs', desc: 'YouTube explanations, clean articles, and per-problem notes' },
  { title: 'Zero-login start', desc: 'Check off any roadmap immediately and sync when you sign in' },
];

function diffTextVar(difficulty: DemoProblem['difficulty']): string {
  if (difficulty === 'Easy') return 'var(--easy-text)';
  if (difficulty === 'Hard') return 'var(--hard-text)';
  return 'var(--medium-text)';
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
        background: struck ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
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
              fontSize: '13px',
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
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '10px',
              fontWeight: 500,
              color: diffTextVar(problem.difficulty),
              opacity: 0.88,
              flexShrink: 0,
            }}
          >
            {problem.difficulty}
          </span>
        </motion.div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
        <span
          className="demo-resource-icons"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: 0.78 }}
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
            minWidth: '62px',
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

const leftItemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const, delay: 0.1 + i * 0.08 },
  }),
};

export function SheetsShowcase({ sheets }: { sheets: SheetManifestEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [sectionOverrides, setSectionOverrides] = useState<Record<string, number>>({});
  const [hoveredSecIdx, setHoveredSecIdx] = useState<number | null>(null);
  const [hoverActive, setHoverActive] = useState(false);

  const [completedKeys, setCompletedKeys] = useState<Record<string, boolean>>({
    'leetcode:two-sum': true,
    'tuf:selection-sort': true,
  });
  const [trackedKeys, setTrackedKeys] = useState<Record<string, boolean>>({
    'leetcode:two-sum': true,
    'leetcode:lru-cache': true,
  });
  const [bookmarkedKeys, setBookmarkedKeys] = useState<Record<string, boolean>>({
    'leetcode:trapping-rain-water': true,
  });

  const [directoryTab, setDirectoryTab] = useState<DirectoryTab>('all');

  const activeSheet = DEMO_SHEETS[activeSheetIdx] ?? DEMO_SHEETS[0];
  const activeSectionIdx = sectionOverrides[activeSheet.slug] ?? activeSheet.defaultSectionIdx;

  const setActiveSectionIdx = (idx: number) => {
    setSectionOverrides((prev) => ({ ...prev, [activeSheet.slug]: idx }));
  };

  const liveDoneInSheet = activeSheet.sections.reduce(
    (sum, sec) =>
      sum + sec.problems.reduce((acc, p) => acc + (completedKeys[p.canonicalKey] ? 1 : 0), 0),
    0
  );
  const totalDone = activeSheet.baseCompleted + liveDoneInSheet;
  const pct = Math.min(100, Math.round((totalDone / activeSheet.totalCount) * 100));

  const visibleCatalog = useMemo(() => {
    if (directoryTab === 'all') return sheets;
    return sheets.filter((s) => s.categoryGroup === directoryTab);
  }, [sheets, directoryTab]);

  const toggleDone = (p: DemoProblem) => {
    setCompletedKeys((prev) => ({ ...prev, [p.canonicalKey]: !prev[p.canonicalKey] }));
  };

  const toggleTrack = (p: DemoProblem) => {
    setTrackedKeys((prev) => ({ ...prev, [p.canonicalKey]: !prev[p.canonicalKey] }));
  };

  const toggleBookmark = (p: DemoProblem) => {
    setBookmarkedKeys((prev) => ({ ...prev, [p.canonicalKey]: !prev[p.canonicalKey] }));
  };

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
        className="sheets-showcase-wrap"
        style={{
          maxWidth: 'clamp(1280px, 92vw, 1640px)',
          margin: '0 auto',
          padding: '108px 40px 96px',
        }}
      >
        {/* Top Split Showcase — Matches Hero & RevisionSection editorial grammar */}
        <div
          className="sheets-showcase-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(360px, 430px) minmax(0, 1fr)',
            gap: '56px',
            alignItems: 'center',
          }}
        >
          {/* Left Copy Column */}
          <div>
            <motion.div
              custom={0}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              variants={leftItemVariants}
              style={{ marginBottom: '16px' }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: '11px',
                  color: 'var(--text-secondary)',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                DSA Sheets
              </span>
            </motion.div>

            <motion.div
              custom={1}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              variants={leftItemVariants}
              style={{ marginBottom: '18px' }}
            >
              <h2 style={{ margin: 0, padding: 0 }}>
                <span
                  style={{
                    display: 'block',
                    fontFamily: 'var(--font-geist-sans), sans-serif',
                    fontStyle: 'normal',
                    fontWeight: 300,
                    fontSize: 'clamp(30px, 3vw, 40px)',
                    lineHeight: 1.15,
                    letterSpacing: '-0.025em',
                  }}
                >
                  <span style={{ color: 'var(--text-primary)', display: 'block' }}>
                    {sheets.length} curated roadmaps.
                  </span>
                  <span style={{ color: 'var(--hero-muted-text, #71717a)', display: 'block' }}>
                    Synced in one workspace.
                  </span>
                </span>
              </h2>
            </motion.div>

            <motion.p
              custom={2}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              variants={leftItemVariants}
              style={{
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '14.5px',
                color: 'var(--text-secondary)',
                lineHeight: 1.6,
                letterSpacing: '-0.01em',
                maxWidth: '420px',
                margin: 0,
                marginBottom: '24px',
              }}
            >
              Follow Striver&apos;s A2Z, NeetCode 150, Grind 169, or Blind 75 without messy spreadsheets. Every shared problem stays synced automatically.
            </motion.p>

            <motion.div
              custom={3}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              variants={leftItemVariants}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                marginBottom: '28px',
              }}
            >
              {BULLETS.map((b) => (
                <div key={b.title} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <span
                    style={{
                      width: '5px',
                      height: '5px',
                      borderRadius: '50%',
                      background: 'var(--text-secondary)',
                      marginTop: '8px',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    <strong style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{b.title}:</strong> {b.desc}
                  </span>
                </div>
              ))}
            </motion.div>

            <motion.div
              custom={4}
              initial="hidden"
              animate={isInView ? 'visible' : 'hidden'}
              variants={leftItemVariants}
            >
              <Link
                href="/sheets"
                style={{
                  background: 'var(--text-primary)',
                  color: 'var(--bg)',
                  fontSize: '13px',
                  fontWeight: 600,
                  height: '40px',
                  padding: '0 20px',
                  borderRadius: '8px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  textDecoration: 'none',
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  transition: 'all 0.15s ease',
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '0.9';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '1';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                Explore all {sheets.length} sheets →
              </Link>
            </motion.div>
          </div>

          {/* Right Column — Authentic Recall Sheet Workspace Preview inside Chrome */}
          <motion.div
            initial={{ opacity: 0, x: 24, scale: 0.985 }}
            animate={isInView ? { opacity: 1, x: 0, scale: 1 } : { opacity: 0, x: 24, scale: 0.985 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            style={{ minWidth: 0, width: '100%' }}
          >
            <Chrome url={`recallx.tech/sheets/${activeSheet.slug}`}>
              <div
                style={{
                  background: 'var(--demo-bg)',
                  color: 'var(--demo-text)',
                }}
              >
                {/* Clean Underline Tab Switcher */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '0 16px',
                    borderBottom: '1px solid var(--demo-border-subtle)',
                    overflowX: 'auto',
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
                          setHoveredSecIdx(null);
                          setHoverActive(false);
                        }}
                        style={{
                          position: 'relative',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '7px',
                          padding: '11px 12px',
                          border: 'none',
                          background: 'transparent',
                          color: active ? 'var(--demo-text)' : 'var(--demo-text-muted)',
                          fontFamily: 'var(--font-geist-sans), sans-serif',
                          fontSize: '12px',
                          fontWeight: active ? 500 : 400,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          transition: 'color 0.15s ease',
                        }}
                      >
                        <SheetCuratorLogo slug={s.slug} era={s.era} sourceUrl={s.sourceUrl} size={13} />
                        <span>{s.label}</span>
                        {active && (
                          <motion.span
                            layoutId="landing-sheet-tab-underline"
                            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                            style={{
                              position: 'absolute',
                              left: '10px',
                              right: '10px',
                              bottom: 0,
                              height: '1.5px',
                              background: '#F7981E',
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Authentic Workspace Interior */}
                <div style={{ padding: '20px 22px 22px' }}>
                  {/* Compact Sheet Hero Strip */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px',
                      marginBottom: '16px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <SheetCuratorLogo
                        slug={activeSheet.slug}
                        era={activeSheet.era}
                        sourceUrl={activeSheet.sourceUrl}
                        size={18}
                      />
                      <span
                        style={{
                          fontFamily: 'var(--font-geist-sans), sans-serif',
                          fontSize: '15px',
                          fontWeight: 600,
                          letterSpacing: '-0.015em',
                          color: 'var(--demo-text)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {activeSheet.fullTitle}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                      <div
                        style={{
                          width: '72px',
                          height: '4px',
                          borderRadius: '999px',
                          background: 'var(--demo-border)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.max(8, pct)}%`,
                            background: '#F7981E',
                            transition: 'width 0.3s ease',
                          }}
                        />
                      </div>
                      <span
                        style={{
                          fontFamily: 'var(--font-geist-mono), monospace',
                          fontSize: '11.5px',
                          color: 'var(--demo-text-muted)',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {totalDone}/{activeSheet.totalCount}
                      </span>
                    </div>
                  </div>

                  {/* Accordion Cards + Real RareUI HookSidebar */}
                  <div
                    className="sheets-chrome-inner"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) 168px',
                      gap: '20px',
                      alignItems: 'start',
                    }}
                  >
                    {/* Accordion Stack */}
                    <div
                      onMouseLeave={() => setHoverActive(false)}
                      style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
                    >
                      {activeSheet.sections.map((sec, idx) => {
                        const isOpen = idx === activeSectionIdx;
                        const secDone =
                          sec.doneBase +
                          sec.problems.reduce((acc, p) => acc + (completedKeys[p.canonicalKey] ? 1 : 0), 0);

                        return (
                          <div
                            key={`${activeSheet.slug}-${sec.title}`}
                            onMouseEnter={() => {
                              setHoveredSecIdx(idx);
                              setHoverActive(true);
                            }}
                            style={{
                              border: `1px solid ${isOpen ? 'var(--demo-control-border)' : 'var(--demo-border)'}`,
                              borderRadius: '10px',
                              background: 'var(--demo-surface)',
                              overflow: 'hidden',
                              transition: 'border-color 0.2s ease',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveSectionIdx(idx)}
                              style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                                padding: isOpen ? '10px 14px' : '8px 14px',
                                border: 'none',
                                borderBottom: isOpen ? '1px solid var(--demo-border)' : 'none',
                                background: isOpen ? 'var(--demo-surface-raised)' : 'transparent',
                                cursor: 'pointer',
                                textAlign: 'left',
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: 'var(--font-geist-sans), sans-serif',
                                  fontSize: '13px',
                                  fontWeight: isOpen ? 600 : 500,
                                  color: isOpen ? 'var(--demo-text)' : 'var(--demo-text-muted)',
                                }}
                              >
                                {sec.title}
                              </span>

                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  flexShrink: 0,
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: 'var(--font-geist-mono), monospace',
                                    fontSize: '11px',
                                    color: 'var(--demo-text-faint)',
                                    fontVariantNumeric: 'tabular-nums',
                                  }}
                                >
                                  {secDone}/{sec.totalCount}
                                </span>
                                <ChevronDown
                                  size={13.5}
                                  style={{
                                    color: 'var(--demo-text-faint)',
                                    transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                                    transition: 'transform 0.2s ease',
                                  }}
                                />
                              </span>
                            </button>

                            <AnimatePresence initial={false}>
                              {isOpen && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                                  style={{ overflow: 'hidden' }}
                                >
                                  {sec.problems.map((p) => (
                                    <DemoSheetRow
                                      key={`${activeSheet.slug}:${sec.title}:${p.canonicalKey}`}
                                      problem={p}
                                      done={Boolean(completedKeys[p.canonicalKey])}
                                      tracked={Boolean(trackedKeys[p.canonicalKey])}
                                      bookmarked={Boolean(bookmarkedKeys[p.canonicalKey])}
                                      onToggleDone={() => toggleDone(p)}
                                      onToggleTrack={() => toggleTrack(p)}
                                      onToggleBookmark={() => toggleBookmark(p)}
                                    />
                                  ))}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>

                    {/* Real RareUI HookSidebar */}
                    <div className="sheets-chrome-rail" style={{ paddingTop: '2px' }}>
                      <HookSidebar
                        label="Sections"
                        items={activeSheet.sections.map((s) => s.title)}
                        value={activeSectionIdx}
                        hoverValue={hoveredSecIdx}
                        hoverActive={hoverActive}
                        color="#F7981E"
                        dashed
                        onChange={(idx) => setActiveSectionIdx(idx)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </Chrome>
          </motion.div>
        </div>

        {/* Clean Airy 15-Sheet Catalog Strip (SSR HTML Internal Links for SEO) */}
        <nav
          aria-label="All 15 curated DSA sheets"
          style={{
            marginTop: '88px',
            paddingTop: '48px',
            borderTop: '1px solid var(--border)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
              marginBottom: '24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
              <h3
                style={{
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: '10.5px',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  margin: 0,
                }}
              >
                All {sheets.length} DSA Sheets
              </h3>
              <span
                style={{
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '12.5px',
                  color: 'var(--text-tertiary)',
                }}
              >
                Direct workspace links · Progress syncs automatically
              </span>
            </div>

            <SegmentedControl size="sm">
              {DIRECTORY_TABS.map((t) => (
                <SegmentedControlItem
                  key={t.key}
                  data-checked={directoryTab === t.key ? '' : undefined}
                  onClick={() => setDirectoryTab(t.key)}
                  className="text-xs"
                >
                  {t.label}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>

          <div
            className="sheets-cards-grid"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '12px',
            }}
          >
            {visibleCatalog.map((sheet) => (
              <Link
                key={sheet.slug}
                href={`/sheets/${sheet.slug}`}
                className="landing-sheet-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                  padding: '16px 18px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                  textDecoration: 'none',
                  transition: 'border-color 0.16s ease, background 0.16s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                    <SheetCuratorLogo
                      slug={sheet.slug}
                      era={sheet.era}
                      sourceUrl={sheet.sourceUrl}
                      size={16}
                    />
                    <span
                      style={{
                        fontFamily: 'var(--font-geist-sans), sans-serif',
                        fontSize: '13.5px',
                        fontWeight: 500,
                        color: 'var(--text-primary)',
                        letterSpacing: '-0.01em',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {sheet.title}
                    </span>
                  </div>

                  {sheet.era === 'new' && (
                    <span
                      style={{
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontSize: '10px',
                        color: '#F7981E',
                        background: 'rgba(247, 152, 30, 0.1)',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        flexShrink: 0,
                      }}
                    >
                      2026
                    </span>
                  )}
                  {sheet.era === 'classic' && (
                    <span
                      style={{
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontSize: '10px',
                        color: 'var(--text-secondary)',
                        border: '1px solid var(--border)',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        flexShrink: 0,
                      }}
                    >
                      Old
                    </span>
                  )}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-geist-mono), monospace',
                      fontSize: '11.5px',
                      color: 'var(--text-secondary)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {sheet.stats.totalItems} problems · {sheet.sectionCount} topics
                  </span>

                  <ArrowRight
                    size={13.5}
                    className="landing-sheet-card-arrow"
                    style={{
                      color: 'var(--text-tertiary)',
                      flexShrink: 0,
                      transition: 'transform 0.16s ease, color 0.16s ease',
                    }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </nav>
      </div>

      <style>{`
        .landing-sheet-card:hover {
          border-color: var(--demo-control-border) !important;
          background: var(--demo-surface) !important;
        }
        .landing-sheet-card:hover .landing-sheet-card-arrow {
          transform: translateX(2px);
          color: var(--text-primary) !important;
        }
        @media (max-width: 1024px) {
          .sheets-showcase-wrap {
            padding: 64px 24px !important;
          }
          .sheets-showcase-grid {
            grid-template-columns: 1fr !important;
            gap: 36px !important;
          }
          .sheets-cards-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          }
        }
        @media (max-width: 640px) {
          .sheets-chrome-inner {
            grid-template-columns: 1fr !important;
          }
          .sheets-chrome-rail {
            display: none !important;
          }
          .sheets-cards-grid {
            grid-template-columns: 1fr !important;
          }
          .demo-resource-icons {
            display: none !important;
          }
        }
      `}</style>
    </section>
  );
}
