'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Bookmark, Check, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { SheetCuratorLogo, YouTubeIcon } from '@/components/sheets/sheet-icons';
import { HookSidebar } from '@/components/ui/hook-sidebar';
import {
  TASK_FLICK,
  TASK_NUDGE_TRANSITION,
  TASK_STRIKE_STYLE,
  TASK_STRIKE_TRANSITION,
  TaskCheckbox,
  useTaskCheckStage,
} from '@/components/ui/task-list';
import { PlatformLogo } from '@/lib/platforms/logos';
import { useMediaQuery } from '@/hooks/use-media-query';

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

function diffTextVar(difficulty: DemoProblem['difficulty']): string {
  if (difficulty === 'Easy') return 'var(--easy-text)';
  if (difficulty === 'Hard') return 'var(--hard-text)';
  return 'var(--medium-text)';
}

function StageRow({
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
      className="sheets-stage-row"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        padding: '10px 16px',
        borderBottom: '1px solid var(--demo-border-subtle)',
        background: struck ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
        transition: 'background 0.2s ease',
        minWidth: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '11px', minWidth: 0, flex: 1 }}>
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
          style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}
        >
          <span
            className="sheets-stage-row-title"
            style={{
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '13.5px',
              fontWeight: 500,
              color: struck ? 'var(--demo-text-muted)' : 'var(--demo-text)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              transition: 'color 0.25s ease',
              minWidth: 0,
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
              fontSize: '10.5px',
              fontWeight: 500,
              color: diffTextVar(problem.difficulty),
              opacity: 0.9,
              flexShrink: 0,
            }}
          >
            {problem.difficulty}
          </span>
        </motion.div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
        <span
          className="sheets-stage-resource-icons"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', opacity: 0.78 }}
        >
          <YouTubeIcon size={13.5} />
          <PlatformLogo platform={problem.platform} size={13.5} borderRadius={2} />
          <BookOpen size={13} style={{ color: 'var(--demo-text-muted)' }} />
        </span>

        <button
          type="button"
          className="sheets-stage-bookmark-btn"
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
          <Bookmark size={13} className={bookmarked ? 'fill-current' : undefined} />
        </button>

        <button
          type="button"
          className="sheets-stage-track-btn"
          onClick={onToggleTrack}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 9px',
            borderRadius: '5px',
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontSize: '11.5px',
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

export function SheetsSection({ sheetsCount = 15 }: { sheetsCount?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });
  const isCompact = useMediaQuery('(max-width: 820px)');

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

  return (
    <section
      id="dsa-sheets"
      data-sheets-stage
      className="sheets-stage-section"
      style={{
        position: 'relative',
        width: '100%',
        padding: isCompact ? '48px 20px 56px' : '72px 40px 80px',
        scrollMarginTop: '60px',
      }}
    >
      <div
        ref={ref}
        style={{
          maxWidth: '1120px',
          margin: '0 auto',
        }}
      >
        {/* Concise Header Strip */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="sheets-stage-header"
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '24px',
            flexWrap: 'wrap',
            marginBottom: '28px',
          }}
        >
          <div>
            <div
              style={{
                fontFamily: 'var(--font-geist-mono), monospace',
                fontSize: '11px',
                color: 'var(--text-secondary)',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                marginBottom: '10px',
              }}
            >
              DSA Sheets · {sheetsCount} curated roadmaps
            </div>
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontWeight: 300,
                fontSize: 'clamp(28px, 2.8vw, 38px)',
                lineHeight: 1.15,
                letterSpacing: '-0.025em',
                color: 'var(--text-primary)',
              }}
            >
              Follow famous sheets.{' '}
              <span style={{ color: 'var(--hero-muted-text, #71717a)' }}>
                Track &amp; schedule in one place.
              </span>
            </h2>
          </div>

          <Link
            href="/sheets"
            className="sheets-stage-browse-btn"
            style={{
              background: 'var(--surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border)',
              fontSize: '13px',
              fontWeight: 500,
              height: '38px',
              padding: '0 16px',
              borderRadius: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              textDecoration: 'none',
              fontFamily: 'var(--font-geist-sans), sans-serif',
              transition: 'border-color 0.15s ease, transform 0.15s ease',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--text-secondary)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            Browse all {sheetsCount} sheets →
          </Link>
        </motion.div>

        {/* Sleek Dark / Adaptive Sheets Workspace Window */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.99 }}
          animate={isInView ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 20, scale: 0.99 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          style={{ position: 'relative' }}
        >
          {/* Ambient spotlight */}
          <div
            aria-hidden
            style={{
              position: 'absolute',
              top: '-36px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '72%',
              height: '140px',
              background:
                'radial-gradient(ellipse 65% 60% at 50% 45%, rgba(247, 152, 30, 0.09), transparent 72%)',
              pointerEvents: 'none',
              filter: 'blur(24px)',
              zIndex: 0,
            }}
          />

          <div
            style={{
              position: 'relative',
              zIndex: 1,
              borderRadius: '14px',
              border: '1px solid var(--border)',
              background: 'var(--demo-bg)',
              color: 'var(--demo-text)',
              boxShadow: 'var(--chrome-shadow)',
              overflow: 'hidden',
            }}
          >
            {/* Workspace Top Bar */}
            <div
              className="sheets-stage-topbar"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '10px 18px',
                borderBottom: '1px solid var(--demo-border)',
                background: 'var(--demo-surface)',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: '13px',
                  fontWeight: 500,
                  color: 'var(--demo-text)',
                  letterSpacing: '-0.01em',
                }}
              >
                recall<span style={{ color: '#ff6b00' }}>.</span>
              </span>

              <span
                style={{
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: '11px',
                  color: 'var(--demo-text-faint)',
                  whiteSpace: 'nowrap',
                }}
              >
                {sheetsCount} sheets · canonical sync
              </span>
            </div>

            {/* Underline Sheet Tabs */}
            <div
              className="sheets-stage-tabs"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '0 18px',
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
                    className="sheets-stage-tab"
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
                      fontSize: '12.5px',
                      fontWeight: active ? 500 : 400,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                      transition: 'color 0.15s ease',
                    }}
                  >
                    <SheetCuratorLogo slug={s.slug} era={s.era} sourceUrl={s.sourceUrl} size={13.5} />
                    <span>{s.label}</span>
                    {active && (
                      <motion.span
                        layoutId="landing-sheets-section-tab"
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

            {/* Workspace Interior */}
            <div
              className="sheets-stage-interior"
              style={{ padding: isCompact ? '16px' : '22px 26px 26px' }}
            >
              <div
                className="sheets-stage-sheet-bar"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  marginBottom: '16px',
                  minWidth: 0,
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
                    className="sheets-stage-sheet-title"
                    style={{
                      fontFamily: 'var(--font-geist-sans), sans-serif',
                      fontSize: '15.5px',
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
                    className="sheets-stage-progress-track"
                    style={{
                      width: '84px',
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
                      fontSize: '12px',
                      color: 'var(--demo-text-muted)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {totalDone}/{activeSheet.totalCount}
                  </span>
                </div>
              </div>

              <div
                className="sheets-stage-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: isCompact ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 188px',
                  gap: '24px',
                  alignItems: 'start',
                }}
              >
                {/* Accordion Cards */}
                <div
                  onMouseLeave={() => setHoverActive(false)}
                  style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}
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
                          minWidth: 0,
                        }}
                      >
                        <button
                          type="button"
                          className="sheets-stage-accordion-btn"
                          onClick={() => setActiveSectionIdx(idx)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                            padding: isOpen ? '10px 16px' : '9px 16px',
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
                              fontSize: '13.5px',
                              fontWeight: isOpen ? 600 : 500,
                              color: isOpen ? 'var(--demo-text)' : 'var(--demo-text-muted)',
                            }}
                          >
                            {sec.title}
                          </span>

                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                            <span
                              style={{
                                fontFamily: 'var(--font-geist-mono), monospace',
                                fontSize: '11.5px',
                                color: 'var(--demo-text-faint)',
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {secDone}/{sec.totalCount}
                            </span>
                            <ChevronDown
                              size={14}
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
                                <StageRow
                                  key={`${activeSheet.slug}:${sec.title}:${p.canonicalKey}`}
                                  problem={p}
                                  done={Boolean(completedKeys[p.canonicalKey])}
                                  tracked={Boolean(trackedKeys[p.canonicalKey])}
                                  bookmarked={Boolean(bookmarkedKeys[p.canonicalKey])}
                                  onToggleDone={() =>
                                    setCompletedKeys((prev) => ({
                                      ...prev,
                                      [p.canonicalKey]: !prev[p.canonicalKey],
                                    }))
                                  }
                                  onToggleTrack={() =>
                                    setTrackedKeys((prev) => ({
                                      ...prev,
                                      [p.canonicalKey]: !prev[p.canonicalKey],
                                    }))
                                  }
                                  onToggleBookmark={() =>
                                    setBookmarkedKeys((prev) => ({
                                      ...prev,
                                      [p.canonicalKey]: !prev[p.canonicalKey],
                                    }))
                                  }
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
                {!isCompact && (
                  <div className="sheets-stage-sidebar" style={{ paddingTop: '2px' }}>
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
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      <style>{`
        @media (max-width: 820px) {
          .sheets-stage-grid {
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 0 !important;
          }
          .sheets-stage-sidebar {
            display: none !important;
          }
          .sheets-stage-interior {
            padding: 16px !important;
          }
          .sheets-stage-section {
            padding: 48px 20px 56px !important;
          }
        }
        @media (max-width: 640px) {
          .sheets-stage-resource-icons {
            display: none !important;
          }
        }
      `}</style>
    </section>
  );
}
