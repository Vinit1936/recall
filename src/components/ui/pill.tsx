'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { MORE_ACCENT, topicAccent } from '@/lib/topic-colors';

type PillProps = {
  bg: string;
  text: string;
  border?: string;
  maxWidth?: number | string;
  children: ReactNode;
};

/** Legacy inline-colored pill wrapper used by static landing demos. */
export function Pill({ bg, text, border, maxWidth = 185, children }: PillProps) {
  return (
    <span
      data-pill
      style={{
        background: bg,
        color: text,
        border: border ? `1px solid ${border}` : undefined,
        borderRadius: 6,
        padding: '2px 8px',
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        maxWidth,
        display: 'inline-block',
        verticalAlign: 'middle',
      }}
    >
      {children}
    </span>
  );
}

export function DifficultyChip({
  difficulty,
  fallbackLabel = '—',
  uppercase = false,
}: {
  difficulty: string;
  fallbackLabel?: string;
  uppercase?: boolean;
}) {
  const norm = difficulty.trim().toLowerCase();
  if (norm === 'easy' || norm === 'medium' || norm === 'hard') {
    const label = uppercase ? norm.toUpperCase() : norm.charAt(0).toUpperCase() + norm.slice(1);
    return <span className={`chip chip-diff chip-${norm}`}>{label}</span>;
  }

  return (
    <span
      className="chip chip-topic chip-more"
      style={{ '--accent': MORE_ACCENT } as CSSProperties}
    >
      {fallbackLabel}
    </span>
  );
}

const CHIP_AVG_CHAR_PX = 8.0;
const CHIP_BASE_PX = 22;
const CHIP_GAP_PX = 6;
const DEFAULT_CELL_BUDGET_PX = 290;

function estimateTwoChipWidth(first: string, second: string): number {
  return (
    first.length * CHIP_AVG_CHAR_PX +
    CHIP_BASE_PX +
    CHIP_GAP_PX +
    second.length * CHIP_AVG_CHAR_PX +
    CHIP_BASE_PX
  );
}

function getConstrainingWidth(el: HTMLElement): number {
  const cell = el.closest('td, [data-topic-cell]') as HTMLElement | null;
  if (!cell) return el.clientWidth;
  const style = window.getComputedStyle(cell);
  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  return Math.max(0, cell.clientWidth - padLeft - padRight);
}

export function TopicChips({
  value,
  fallbackLabel = '—',
  allowOverflowFallback = false,
}: {
  value: string;
  fallbackLabel?: string;
  allowOverflowFallback?: boolean;
}) {
  const topics = Array.from(
    new Set(
      (value || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );

  const initialCount =
    topics.length <= 1
      ? topics.length
      : topics.length === 2
        ? allowOverflowFallback || estimateTwoChipWidth(topics[0], topics[1]) <= DEFAULT_CELL_BUDGET_PX
          ? 2
          : 1
        : 1; // 3+ topics -> show 1 topic + "+N" so max 2 pills render per row

  const [collapsedSignature, setCollapsedSignature] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const twoChipWidthRef = useRef<number | null>(null);
  const topicSignature = topics.join('\u0000');
  const collapsedForWidth = collapsedSignature === topicSignature;

  useEffect(() => {
    if (allowOverflowFallback || topics.length !== 2 || typeof ResizeObserver === 'undefined') {
      return;
    }

    const containerEl = containerRef.current;
    if (!containerEl) return;

    const targetEl = (containerEl.closest('td, [data-topic-cell]') as HTMLElement | null) ?? containerEl;

    const checkFit = () => {
      const rowEl = rowRef.current;
      if (!rowEl || !containerRef.current) return;
      const available = getConstrainingWidth(containerRef.current);
      if (available <= 0) return;

      if (!collapsedForWidth && initialCount === 2) {
        const needed = rowEl.scrollWidth;
        twoChipWidthRef.current = needed;
        if (needed > available + 1) {
          setCollapsedSignature(topicSignature);
        }
      } else if (collapsedForWidth && twoChipWidthRef.current !== null) {
        if (available >= twoChipWidthRef.current + 1) {
          setCollapsedSignature(null);
        }
      }
    };

    const observer = new ResizeObserver(checkFit);
    observer.observe(targetEl);
    return () => observer.disconnect();
  }, [allowOverflowFallback, topics.length, topicSignature, collapsedForWidth, initialCount]);

  if (topics.length === 0) {
    return (
      <span
        className="chip chip-topic chip-more"
        style={{ '--accent': MORE_ACCENT } as CSSProperties}
      >
        {fallbackLabel}
      </span>
    );
  }

  const visibleLimit = topics.length === 2 && collapsedForWidth ? 1 : initialCount;
  const visible = topics.slice(0, visibleLimit);
  const hidden = topics.slice(visibleLimit);

  return (
    <div
      ref={containerRef}
      style={{ maxWidth: '100%', minWidth: 0, overflow: allowOverflowFallback ? 'visible' : 'hidden' }}
    >
      <div
        ref={rowRef}
        className="chip-row"
        style={{
          width: allowOverflowFallback ? 'auto' : 'max-content',
          flexWrap: allowOverflowFallback ? 'wrap' : 'nowrap',
        }}
      >
        {visible.map((t) => (
          <span
            key={t}
            className="chip chip-topic"
            style={{ '--accent': topicAccent(t) } as CSSProperties}
          >
            {t}
          </span>
        ))}

        {hidden.length > 0 && (
          <Tooltip>
            <TooltipTrigger
              delay={120}
              render={
                <span
                  className="chip chip-topic chip-more"
                  style={{ '--accent': MORE_ACCENT } as CSSProperties}
                  aria-label={`${hidden.length} more topics: ${hidden.join(', ')}`}
                >
                  +{hidden.length}
                </span>
              }
            />
            <TooltipContent
              side="top"
              sideOffset={6}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 2,
                padding: '6px 10px',
              }}
            >
              {hidden.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
