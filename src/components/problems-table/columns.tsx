import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { DifficultyChip, TopicChips } from '@/components/ui/pill';
import { MAX_TOPIC_PILLS, splitUniqueTopics, toggleTopic } from '@/lib/topic-colors';

export function getDifficultyStyle(difficulty: string): { bg: string; text: string; border: string } {
  switch (difficulty.trim().toUpperCase()) {
    case 'EASY':   return { bg: 'var(--easy-bg, #1c3a1c)', text: 'var(--easy-text, #4ade80)', border: 'var(--easy-border, #2d5a2d)' };
    case 'MEDIUM': return { bg: 'var(--medium-bg, #3a2a0d)', text: 'var(--medium-text, #fb923c)', border: 'var(--medium-border, #5a3d10)' };
    case 'HARD':   return { bg: 'var(--hard-bg, #3a0f0f)', text: 'var(--hard-text, #f87171)', border: 'var(--hard-border, #5a1a1a)' };
    default:       return { bg: 'var(--secondary, #1a1a1a)', text: 'var(--text-dim, #888)', border: 'var(--border, #2a2a2a)' };
  }
}

// TopLevelPortal — renders any table pop up at root document.body level (zIndex: 99999)
// so it overflows table barriers and is never clipped by table overflow/headers.
export function TopLevelPortal({
  anchorRef,
  onClose,
  children,
  width = 160,
  minHeight = 120,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  children: React.ReactNode;
  width?: number;
  minHeight?: number;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const updatePosition = () => {
      if (!anchorRef.current) return;
      const rect = anchorRef.current.getBoundingClientRect();
      const popupH = popoverRef.current?.offsetHeight ?? minHeight;
      const popupW = popoverRef.current?.offsetWidth ?? width;

      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < popupH && rect.top > popupH;

      let top = openUpward ? rect.top - popupH - 4 : rect.bottom + 4;
      let left = rect.left;

      if (top < 8) top = 8;
      if (top + popupH > window.innerHeight - 8) top = window.innerHeight - popupH - 8;
      if (left + popupW > window.innerWidth - 12) left = window.innerWidth - popupW - 12;
      if (left < 8) left = 8;

      setPos({ top, left });
    };

    updatePosition();
    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        anchorRef.current &&
        !anchorRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    const timer = setTimeout(() => document.addEventListener('mousedown', handleClickOutside), 10);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [anchorRef, onClose, width, minHeight]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popoverRef}
      data-portal="true"
      style={{
        position: 'fixed',
        top: pos?.top ?? -9999,
        left: pos?.left ?? -9999,
        zIndex: 99999,
        background: 'var(--popover)',
        border: '1px solid var(--input-border)',
        borderRadius: 8,
        padding: 6,
        boxShadow: 'var(--shadow-modal)',
        visibility: pos ? 'visible' : 'hidden',
        animation: pos ? 'popoverIn 0.14s cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
      }}
    >
      {children}
    </div>,
    document.body
  );
}

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;

export function DifficultyPickerCell({
  difficulty,
  onSave,
}: {
  difficulty: string;
  onSave: (val: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hoveredOpt, setHoveredOpt] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const handleSelect = async (newDiff: string) => {
    setOpen(false);
    if (newDiff === difficulty) return;
    setSaving(true);
    try {
      await onSave(newDiff);
    } catch {
      // Revert handled by parent/SWR
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'inline-block' }}>
      <button
        data-difficulty-pill
        ref={buttonRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        title="Change difficulty"
        style={{
          background: 'none',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          outline: 'none',
          opacity: saving ? 0.6 : 1,
          transition: 'opacity 0.15s ease',
          display: 'inline-flex',
        }}
      >
        <DifficultyChip difficulty={difficulty} fallbackLabel="Select" />
      </button>

      {open && (
        <TopLevelPortal anchorRef={buttonRef} onClose={() => setOpen(false)} width={132}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {DIFFICULTIES.map((d) => {
              const isSelected = d === difficulty;
              const isHovered = hoveredOpt === d;
              return (
                <button
                  key={d}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelect(d);
                  }}
                  onMouseEnter={() => setHoveredOpt(d)}
                  onMouseLeave={() => setHoveredOpt(null)}
                  style={{
                    background: isHovered ? 'var(--dropdown-item-hover-bg, rgba(255, 255, 255, 0.08))' : 'none',
                    border: 'none',
                    borderRadius: 4,
                    padding: '6px 10px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    textAlign: 'left',
                    outline: 'none',
                    transition: 'background 0.15s ease',
                  }}
                >
                  <DifficultyChip difficulty={d} />
                  {isSelected && <span style={{ color: 'var(--foreground)', fontSize: 12, marginLeft: 8 }}>✓</span>}
                </button>
              );
            })}
          </div>
        </TopLevelPortal>
      )}
    </div>
  );
}

const DEFAULT_TOPICS = [
  'Array',
  'String',
  'Hash Table',
  'Two Pointers',
  'Sliding Window',
  'Binary Search',
  'Linked List',
  'Stack',
  'Queue',
  'Tree',
  'Binary Tree',
  'Binary Search Tree',
  'Graph',
  'Heap / Priority Queue',
  'Dynamic Programming',
  'Greedy',
  'Backtracking',
  'Trie',
  'Bit Manipulation',
  'Union Find',
  'Matrix',
  'Math',
  'Recursion',
  'Sorting',
];

export function TopicPickerCell({
  topic,
  onSave,
}: {
  topic: string;
  onSave: (val: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [hoveredOpt, setHoveredOpt] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSearch('');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const selectedTopics = splitUniqueTopics(topic);
  const selectedKeys = new Set(selectedTopics.map((t) => t.toLowerCase()));
  const atLimit = selectedTopics.length >= MAX_TOPIC_PILLS;

  // Keep selected custom topics in the list so they can be removed too.
  const availableTopics = Array.from(
    new Map(
      [...selectedTopics, ...DEFAULT_TOPICS].map((t) => [t.toLowerCase(), t])
    ).values()
  );

  const handleToggle = async (newTopic: string) => {
    const current = splitUniqueTopics(topic).join(', ');
    const next = toggleTopic(topic, newTopic);
    if (next === current) return;

    setSaving(true);
    try {
      await onSave(next);
    } catch {
      // Revert handled by parent/SWR
    } finally {
      setSaving(false);
    }
  };

  // Filter topics
  const query = search.trim().toLowerCase();
  const filtered = availableTopics.filter((t) => t.toLowerCase().includes(query));
  const hasExactMatch = availableTopics.some((t) => t.toLowerCase() === query);
  const showCreateOption = query.length > 0 && !hasExactMatch && !atLimit;

  return (
    <div style={{ display: 'inline-flex', maxWidth: '100%', minWidth: 0 }}>
      <button
        data-topic-pill
        ref={buttonRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        title="Change topic"
        style={{
          background: 'none',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          outline: 'none',
          opacity: saving ? 0.6 : 1,
          transition: 'opacity 0.15s ease',
          display: 'inline-flex',
          maxWidth: '100%',
          minWidth: 0,
        }}
      >
        <TopicChips value={topic || ''} fallbackLabel="—" />
      </button>

      {open && (
        <TopLevelPortal anchorRef={buttonRef} onClose={() => setOpen(false)} width={260} minHeight={200}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: 244 }}>
            {/* Search / Create Input */}
            <input
              ref={inputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  e.preventDefault();
                  void handleToggle(search.trim());
                } else if (e.key === 'Escape') {
                  setOpen(false);
                }
              }}
              placeholder="Search or add topic..."
              style={{
                background: 'var(--input-bg)',
                border: '1px solid var(--input-border)',
                borderRadius: 4,
                color: 'var(--foreground)',
                fontSize: 12,
                padding: '5px 8px',
                width: '100%',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />

            <div style={{ padding: '0 2px', fontSize: 11, lineHeight: 1.4, color: 'var(--text-muted)' }}>
              {selectedTopics.length === 0
                ? `Select up to ${MAX_TOPIC_PILLS} topics`
                : selectedTopics.length > MAX_TOPIC_PILLS
                  ? `${selectedTopics.length} selected — remove until ${MAX_TOPIC_PILLS} remain`
                  : `${selectedTopics.length} of ${MAX_TOPIC_PILLS} selected · click a checked topic to remove`}
            </div>

            {/* List options */}
            <div style={{ maxHeight: 200, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {showCreateOption && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleToggle(search.trim());
                  }}
                  onMouseEnter={() => setHoveredOpt('__create__')}
                  onMouseLeave={() => setHoveredOpt(null)}
                  style={{
                     background: hoveredOpt === '__create__' ? 'var(--success-bg)' : 'none',
                     border: '1px dashed var(--success-border)',
                    borderRadius: 4,
                    padding: '6px 8px',
                    cursor: 'pointer',
                    color: 'var(--success)',
                    fontSize: 12,
                    textAlign: 'left',
                    outline: 'none',
                    fontWeight: 500,
                  }}
                >
                  Create &quot;{search.trim()}&quot;
                </button>
              )}

              {filtered.map((t) => {
                const isSelected = selectedKeys.has(t.toLowerCase());
                const isHovered = hoveredOpt === t;
                const blockedByLimit = !isSelected && atLimit;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={isSelected}
                    aria-disabled={blockedByLimit || saving}
                    title={
                      isSelected
                        ? `Remove ${t}`
                        : blockedByLimit
                          ? `Remove a topic first (max ${MAX_TOPIC_PILLS})`
                          : `Add ${t}`
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (saving || blockedByLimit) return;
                      void handleToggle(t);
                    }}
                    onMouseEnter={() => setHoveredOpt(t)}
                    onMouseLeave={() => setHoveredOpt(null)}
                    style={{
                      background: isHovered ? 'var(--dropdown-item-hover-bg, rgba(255, 255, 255, 0.08))' : 'none',
                      border: 'none',
                      borderRadius: 4,
                      padding: '5px 8px',
                      cursor: saving || blockedByLimit ? 'not-allowed' : 'pointer',
                      opacity: blockedByLimit ? 0.45 : saving ? 0.6 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      width: '100%',
                      textAlign: 'left',
                      outline: 'none',
                      transition: 'background 0.15s ease, opacity 0.15s ease',
                    }}
                  >
                    <TopicChips value={t} allowOverflowFallback />
                    {isSelected ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          flexShrink: 0,
                          color: 'var(--text-muted)',
                          fontSize: 10.5,
                          fontWeight: 500,
                        }}
                      >
                        <span style={{ color: 'var(--foreground)', fontSize: 12 }}>✓</span>
                        Remove
                      </span>
                    ) : !blockedByLimit ? (
                      <span style={{ flexShrink: 0, color: 'var(--text-subtle)', fontSize: 14, lineHeight: 1 }}>+</span>
                    ) : null}
                  </button>
                );
              })}

              {filtered.length === 0 && !showCreateOption && (
                <div style={{ padding: 8, fontSize: 12, color: 'var(--text-subtle)', textAlign: 'center' }}>
                  No matching topics
                </div>
              )}
            </div>
          </div>
        </TopLevelPortal>
      )}
    </div>
  );
}
