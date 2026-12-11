'use client';

import { formatDistanceToNow, startOfDay } from 'date-fns';
import { DifficultyPickerCell, TopicPickerCell, TopLevelPortal } from './columns';
import { PlatformLogo } from '@/lib/platforms/logos';
import { shiftDateByDays, isArchiveSentinelDate } from '@/lib/hold';
import { getConfidenceIntervalPreviews, type Confidence } from '@/lib/scheduling';

import { useState, useRef, useEffect } from 'react';
import { CustomCheckbox } from '@/components/ui/custom-checkbox';
import { Bookmark, Pencil, RotateCcw } from 'lucide-react';

// Status dot + label — derives from problem.status and revisions[0].confidence
export function StatusCell({ problem }: { problem: any }) {
  if (problem.status === 'MASTERED') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div data-status-dot style={{ width: 8, height: 8, borderRadius: '50%', background: '#a78bfa', flexShrink: 0 }} />
        <span data-status-label style={{ fontSize: 13, fontWeight: 500, color: '#a78bfa' }}>Mastered</span>
      </div>
    );
  }
  if (problem.status === 'RETIRED') {
    return (
      <div title="Paused from Daily Revision; kept in your table" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div data-status-dot style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--muted-foreground)', flexShrink: 0 }} />
        <span data-status-label style={{ fontSize: 13, fontWeight: 500, color: 'var(--muted-foreground)' }}>Archived</span>
      </div>
    );
  }

  const latestConfidence = problem.revisions?.[0]?.confidence ?? null;

  if (!latestConfidence || problem.revisionCount === 0) {
    return (
      <div title="Active in queue — 1st revision pending" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div data-status-dot style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--text-dim)', flexShrink: 0 }} />
        <span data-status-label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-dim)' }}>Waiting</span>
      </div>
    );
  }

  if (latestConfidence === 'CLEAN') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div data-status-dot style={{ width: 8, height: 8, borderRadius: '50%', background: '#4ade80', flexShrink: 0 }} />
        <span data-status-label style={{ fontSize: 13, fontWeight: 500, color: '#4ade80' }}>Clean</span>
      </div>
    );
  }
  if (latestConfidence === 'SHAKY') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div data-status-dot style={{ width: 8, height: 8, borderRadius: '50%', background: '#fb923c', flexShrink: 0 }} />
        <span data-status-label style={{ fontSize: 13, fontWeight: 500, color: '#fb923c' }}>Shaky</span>
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div data-status-dot style={{ width: 8, height: 8, borderRadius: '50%', background: '#f87171', flexShrink: 0 }} />
      <span data-status-label style={{ fontSize: 13, fontWeight: 500, color: '#f87171' }}>Struggled</span>
    </div>
  );
}

const QUICK_REVISE_OPTIONS: {
  conf: Confidence;
  label: string;
  color: string;
  bg: string;
  border: string;
}[] = [
  { conf: 'CLEAN', label: 'Clean', color: '#34d399', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.35)' },
  { conf: 'SHAKY', label: 'Shaky', color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.35)' },
  { conf: 'STRUGGLED', label: 'Struggled', color: '#f87171', bg: 'rgba(248, 113, 113, 0.12)', border: 'rgba(248, 113, 113, 0.35)' },
];

// Next revision formatted date string helper + inline quick-revise / revise-again actions
function NextRevisionCell({
  problem,
  isOnHold = false,
  pausedDays = 0,
  onQuickRevise,
  onReviseAgain,
}: {
  problem: any;
  isOnHold?: boolean;
  pausedDays?: number;
  onQuickRevise?: (id: string, confidence: Confidence) => Promise<void> | void;
  onReviseAgain?: (id: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hoveredOpt, setHoveredOpt] = useState<Confidence | null>(null);
  const [reviseAgainHovered, setReviseAgainHovered] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  if (problem.status === 'MASTERED') {
    if (!onReviseAgain) {
      return <span style={{ fontSize: 13, color: 'var(--text-faint)', fontFamily: 'var(--font-geist-mono), monospace' }}>—</span>;
    }
    return (
      <button
        type="button"
        disabled={submitting}
        onMouseEnter={() => setReviseAgainHovered(true)}
        onMouseLeave={() => setReviseAgainHovered(false)}
        onClick={async (e) => {
          e.stopPropagation();
          setSubmitting(true);
          try {
            await onReviseAgain(problem.id);
          } finally {
            setSubmitting(false);
          }
        }}
        title="Pull back into active revision rotation (due in 3d)"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          background: reviseAgainHovered ? 'var(--secondary)' : 'transparent',
          border: `1px solid ${reviseAgainHovered ? 'var(--border)' : 'transparent'}`,
          borderRadius: 5,
          padding: '2px 7px',
          marginLeft: -7,
          fontSize: 12,
          fontFamily: 'var(--font-geist-mono), monospace',
          color: reviseAgainHovered ? '#a78bfa' : 'var(--text-muted)',
          cursor: submitting ? 'not-allowed' : 'pointer',
          opacity: submitting ? 0.6 : 1,
          transition: 'all 0.15s ease',
        }}
      >
        <RotateCcw size={11} />
        <span>{submitting ? 'Moving...' : 'Revise again'}</span>
      </button>
    );
  }

  if (problem.status !== 'ACTIVE') {
    return <span style={{ fontSize: 13, color: 'var(--text-faint)', fontFamily: 'var(--font-geist-mono), monospace' }}>—</span>;
  }
  const rawDate = new Date(problem.nextRevisionAt);
  if (isArchiveSentinelDate(rawDate)) {
    return <span style={{ fontSize: 13, color: 'var(--text-faint)', fontFamily: 'var(--font-geist-mono), monospace' }}>—</span>;
  }

  const date = isOnHold && pausedDays > 0 ? shiftDateByDays(rawDate, pausedDays) : rawDate;
  const today = startOfDay(new Date());
  const revDay = startOfDay(date);
  const diffDays = Math.round((revDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  let text = '';
  let color = 'var(--text-dim)';
  if (diffDays < 0) {
    text = `${Math.abs(diffDays)}d overdue`;
    color = '#f87171';
  } else if (diffDays === 0) {
    text = 'Today';
    color = '#facc15';
  } else if (diffDays === 1) {
    text = 'Tomorrow';
    color = '#a1a1aa';
  } else {
    text = `in ${diffDays}d`;
    color = 'var(--text-dim)';
  }

  if (isOnHold) {
    return (
      <span
        title={`Frozen on hold (${text})`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 13,
          color: 'var(--text-muted)',
          fontFamily: 'var(--font-geist-mono), monospace',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#fb923c', opacity: 0.75, flexShrink: 0 }} />
        <span>{text}</span>
      </span>
    );
  }

  const isDueNow = diffDays <= 0;
  if (!isDueNow || !onQuickRevise) {
    return <span style={{ fontSize: 13, color, fontFamily: 'var(--font-geist-mono), monospace', fontVariantNumeric: 'tabular-nums' }}>{text}</span>;
  }

  const previews = getConfidenceIntervalPreviews(problem.currentStep ?? 0);

  return (
    <div style={{ display: 'inline-block' }}>
      <button
        ref={btnRef}
        type="button"
        disabled={submitting}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        title="Click to log revision directly"
        style={{
          background: open ? 'var(--secondary)' : 'transparent',
          border: 'none',
          borderBottom: '1px dashed currentColor',
          borderRadius: 3,
          padding: '1px 2px',
          fontSize: 13,
          color,
          fontFamily: 'var(--font-geist-mono), monospace',
          fontVariantNumeric: 'tabular-nums',
          cursor: submitting ? 'not-allowed' : 'pointer',
          opacity: submitting ? 0.6 : 1,
          transition: 'background 0.12s ease, opacity 0.12s ease',
        }}
      >
        {text}
      </button>

      {open && (
        <TopLevelPortal anchorRef={btnRef} onClose={() => setOpen(false)} width={215}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div style={{ padding: '4px 8px 3px', fontSize: 10.5, color: 'var(--text-subtle)', lineHeight: 1.35 }}>
              Re-solved on site? Log recall:
            </div>
            {QUICK_REVISE_OPTIONS.map((opt) => {
              const isHov = hoveredOpt === opt.conf;
              const preview = previews[opt.conf];
              return (
                <button
                  key={opt.conf}
                  type="button"
                  disabled={submitting}
                  onMouseEnter={() => setHoveredOpt(opt.conf)}
                  onMouseLeave={() => setHoveredOpt(null)}
                  onClick={async (e) => {
                    e.stopPropagation();
                    setOpen(false);
                    setSubmitting(true);
                    try {
                      await onQuickRevise(problem.id, opt.conf);
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  title={preview.description}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    padding: '6px 8px',
                    borderRadius: 5,
                    border: `1px solid ${isHov ? opt.border : 'transparent'}`,
                    background: isHov ? opt.bg : 'transparent',
                    color: isHov ? opt.color : 'var(--text-normal)',
                    fontSize: 12.5,
                    fontWeight: 500,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.12s ease',
                  }}
                >
                  <span>{opt.label}</span>
                  <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 11, color: isHov ? opt.color : 'var(--text-subtle)' }}>
                    {preview.short}
                  </span>
                </button>
              );
            })}
          </div>
        </TopLevelPortal>
      )}
    </div>
  );
}

// Star toggle — Lucide Star icon with golden glow & hover effect
function StarCell({ problem, onToggle }: { problem: any; onToggle: () => void }) {
  const [hovered, setHovered] = useState(false);
  const isFav = !!problem.isFavorite;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          background: hovered ? 'var(--star-btn-hover-bg)' : 'none',
          border: 'none',
          cursor: 'pointer',
          width: 28,
          height: 28,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 6,
          transition: 'all 0.15s ease',
          outline: 'none',
        }}
        title={isFav ? 'Remove from favorites' : 'Add to favorites'}
      >
        <Bookmark
          size={15}
          fill={isFav ? 'var(--foreground)' : 'none'}
          color={isFav ? 'var(--foreground)' : hovered ? 'var(--star-icon-hover)' : 'var(--star-icon-color)'}
          style={{
            transition: 'transform 0.15s ease, color 0.15s ease, fill 0.15s ease',
            transform: hovered ? 'scale(1.15)' : 'scale(1)',
          }}
        />
      </button>
    </div>
  );
}

// Notion-style inline editable cell for Notes and Custom Fields using a floating popover editor
function InlineEditCell({
  initialValue = '',
  maxWidth = 180,
  placeholder = 'Add note...',
  onSave,
}: {
  initialValue?: string;
  maxWidth?: number;
  placeholder?: string;
  onSave: (val: string) => Promise<void> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [value, setValue] = useState(initialValue ?? '');
  const [hovered, setHovered] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isCommittingRef = useRef(false);

  useEffect(() => {
    if (!editing && !saving) {
      setValue(initialValue ?? '');
    }
  }, [initialValue, editing, saving]);

  useEffect(() => {
    if (editing && textareaRef.current) {
      const el = textareaRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [editing]);

  useEffect(() => {
    if (!editing) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        handleCommit(value);
      }
    };
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 10);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [editing, value]);

  const handleInput = () => {
    if (textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  };

  const handleCommit = async (valToSave: string) => {
    if (isCommittingRef.current) return;
    isCommittingRef.current = true;
    const trimmed = valToSave.trim();
    const original = (initialValue ?? '').trim();

    setEditing(false);

    if (trimmed !== original) {
      setSaving(true);
      try {
        await onSave(trimmed);
      } catch {
        setValue(initialValue ?? '');
      } finally {
        setSaving(false);
        isCommittingRef.current = false;
      }
    } else {
      isCommittingRef.current = false;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleCommit(value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      isCommittingRef.current = true;
      setValue(initialValue ?? '');
      setEditing(false);
      setTimeout(() => {
        isCommittingRef.current = false;
      }, 50);
    }
  };

  const displayText = (value ?? '').trim();
  const truncated = displayText.length > 40 ? displayText.slice(0, 40) + '…' : displayText;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {/* Display mode cell */}
      <div
        onClick={() => setEditing(true)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        title={displayText ? displayText : undefined}
        style={{
          fontSize: 13,
          color: 'var(--text-muted)',
          cursor: 'text',
          minHeight: 26,
          padding: '3px 6px',
          borderRadius: 4,
          background: hovered ? 'var(--table-inline-edit-hover)' : 'transparent',
          opacity: saving ? 0.6 : 1,
          transition: 'background 0.15s ease, opacity 0.15s ease',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            flex: 1,
            maxWidth: maxWidth - 24,
            color: truncated ? 'var(--text-muted)' : 'var(--text-faint)',
          }}
        >
          {truncated || (hovered ? placeholder : '')}
        </span>
        {hovered && (
          <Pencil
            size={12}
            style={{ color: 'var(--text-faint)', flexShrink: 0, marginLeft: 4 }}
          />
        )}
      </div>

      {/* Floating notion-style popover editor */}
      {editing && (
        <div
          ref={containerRef}
          style={{
            position: 'absolute',
            top: -4,
            left: -4,
            width: 'max(100% + 8px, 240px)',
            zIndex: 100,
            background: 'var(--popover)',
            border: '1px solid var(--input-border)',
            borderRadius: 6,
            padding: '8px 10px',
            boxShadow: 'var(--shadow-popover)',
            opacity: saving ? 0.6 : 1,
            transition: 'opacity 0.15s ease',
          }}
        >
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              handleInput();
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--foreground)',
              fontSize: 13,
              fontFamily: 'inherit',
              lineHeight: '1.4',
              resize: 'none',
              overflow: 'hidden',
              padding: 0,
              margin: 0,
              display: 'block',
              boxSizing: 'border-box',
              caretColor: 'var(--foreground)',
            }}
          />
        </div>
      )}
    </div>
  );
}

type ProblemRowProps = {
  problem: any;
  columns: any[];
  isSelected: boolean;
  isHighlighted?: boolean;
  isOnHold?: boolean;
  pausedDays?: number;
  topicWidth?: number;
  onToggleSelect: (id: string) => void;
  onStarToggle: (id: string, current: boolean) => void;
  onDifficultySave: (id: string, difficulty: string) => Promise<void> | void;
  onTopicSave: (id: string, topic: string) => Promise<void> | void;
  onNotesSave: (id: string, notes: string) => Promise<void> | void;
  onCustomFieldSave: (id: string, columnName: string, value: string) => Promise<void> | void;
  onQuickRevise?: (id: string, confidence: Confidence) => Promise<void> | void;
  onReviseAgain?: (id: string) => Promise<void> | void;
};

export function ProblemRow({ problem, columns, isSelected, isHighlighted, isOnHold = false, pausedDays = 0, topicWidth = 185, onToggleSelect, onStarToggle, onDifficultySave, onTopicSave, onNotesSave, onCustomFieldSave, onQuickRevise, onReviseAgain }: ProblemRowProps) {
  const [hovered, setHovered] = useState(false);
  return (
    <tr
      id={`problem-row-${problem.id}`}
      className={isHighlighted ? 'animate-row-highlight' : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: isSelected ? 'var(--table-row-selected)' : hovered ? 'var(--table-row-hover)' : 'transparent',
        borderBottom: '1px solid var(--table-border)',
        height: 44,
        transition: 'background 0.1s',
      }}
    >
      {/* Checkbox cell */}
      <td data-cell="checkbox" style={{ width: 36, textAlign: 'center', padding: '0 4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CustomCheckbox
            checked={isSelected}
            onChange={() => onToggleSelect(problem.id)}
            title="Select row"
            opacity={hovered || isSelected ? 1 : 0}
          />
        </div>
      </td>

      {/* Platform logo cell */}
      <td data-cell="platform" style={{ width: 40, textAlign: 'center', padding: '0 4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <PlatformLogo platform={problem.platform} />
        </div>
      </td>

      {/* Problem cell: number + title */}
      <td data-cell="problem" style={{ width: 340, padding: '0 16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
          {(problem.platform === 'LEETCODE' || problem.platform === 'CODEFORCES') && problem.problemNumber > 0 && (
            <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 13, color: 'var(--text-muted)', fontWeight: 400, flexShrink: 0 }}>
              {problem.problemNumber}
            </span>
          )}
          {problem.url ? (
            <a
              data-problem-title
              href={problem.url}
              target="_blank"
              rel="noopener noreferrer"
              title={problem.title}
              style={{
                fontSize: 14,
                color: 'var(--text-strong)',
                fontWeight: 500,
                textDecoration: hovered ? 'underline' : 'none',
                cursor: 'pointer',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {problem.title}
            </a>
          ) : (
            <span style={{ fontSize: 14, color: 'var(--text-strong)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={problem.title}>
              {problem.title}
              <span style={{ color: 'var(--text-faint)', fontSize: 12, textDecoration: 'line-through', flexShrink: 0 }}>🔗</span>
            </span>
          )}
        </div>
      </td>

      {/* Difficulty */}
      <td data-cell="difficulty" style={{ width: 115, padding: '0 12px', position: 'relative' }}>
        <DifficultyPickerCell
          difficulty={problem.difficulty}
          onSave={(newDiff) => onDifficultySave(problem.id, newDiff)}
        />
      </td>

      {/* Topic */}
      <td data-cell="topic" style={{ width: topicWidth, padding: '0 12px', position: 'relative', overflow: 'hidden' }}>
        <TopicPickerCell
          topic={problem.topic}
          onSave={(newTopic) => onTopicSave(problem.id, newTopic)}
        />
      </td>

      {/* Status */}
      <td data-cell="status" style={{ width: 140, padding: '0 12px' }}>
        <StatusCell problem={problem} />
      </td>

      {/* Star */}
      <td data-cell="star" data-col="star" style={{ width: 44, textAlign: 'center', padding: 0 }}>
        <StarCell problem={problem} onToggle={() => onStarToggle(problem.id, problem.isFavorite)} />
      </td>

      {/* Next Revision */}
      <td data-cell="next-revision" data-col="next-revision" style={{ width: 140, padding: '0 12px' }}>
        <NextRevisionCell
          problem={problem}
          isOnHold={isOnHold}
          pausedDays={pausedDays}
          onQuickRevise={onQuickRevise}
          onReviseAgain={onReviseAgain}
        />
      </td>

      {/* Notes — Notion-style in-place editable */}
      <td data-cell="notes" data-col="notes" style={{ width: 190, padding: '0 12px' }}>
        <InlineEditCell
          initialValue={problem.notes ?? ''}
          maxWidth={190}
          placeholder="Add note..."
          onSave={(val) => onNotesSave(problem.id, val)}
        />
      </td>

      {/* Custom columns — Notion-style in-place editable */}
      {columns.map((col) => {
        const fields = (problem.customFields as Record<string, string>) ?? {};
        return (
          <td key={col.id} data-cell="custom" data-col="custom" style={{ width: 140, padding: '0 8px' }}>
            <InlineEditCell
              initialValue={fields[col.name] ?? ''}
              maxWidth={140}
              placeholder="Add value..."
              onSave={(val) => onCustomFieldSave(problem.id, col.name, val)}
            />
          </td>
        );
      })}

      {/* Trailing cell for Add Column column alignment */}
      <td data-cell="custom" data-col="custom" style={{ width: 100 }} />
    </tr>
  );
}
