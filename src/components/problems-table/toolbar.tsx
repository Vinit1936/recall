'use client';

import { useState, useRef, useEffect } from 'react';
import { ArrowUpDown, Check, X } from 'lucide-react';
import { CustomCheckbox } from '@/components/ui/custom-checkbox';
import { PlatformLogo } from '@/lib/platforms/logos';

export type SortOrder = 'asc' | 'desc';

type ToolbarProps = {
  search: string;
  onSearchChange: (v: string) => void;
  difficultyFilter: string[];
  onDifficultyChange: (v: string[]) => void;
  statusFilter: string[];
  onStatusChange: (v: string[]) => void;
  platformFilter: string[];
  onPlatformChange: (v: string[]) => void;
  sort: string;
  onSortChange: (v: string) => void;
  sortOrder: SortOrder;
  onSortOrderToggle: () => void;
};

const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];
const STATUSES = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'MASTERED', label: 'Mastered' },
  { value: 'RETIRED', label: 'Archived' },
];
const PLATFORMS = [
  { value: 'LEETCODE', label: 'LeetCode' },
  { value: 'CODEFORCES', label: 'Codeforces' },
  { value: 'CODECHEF', label: 'CodeChef' },
  { value: 'GFG', label: 'GeeksForGeeks' },
  { value: 'HACKERRANK', label: 'HackerRank' },
  { value: 'TUF', label: 'takeUforward' },
  { value: 'CODINGNINJAS', label: 'Code360 / CN' },
  { value: 'OTHER', label: 'Other' },
];
const SORT_OPTIONS = [
  { value: 'dateAdded', label: 'Date Added' },
  { value: 'nextRevision', label: 'Next Revision' },
  { value: 'problemNumber', label: 'Problem Number' },
  { value: 'difficulty', label: 'Difficulty' },
  { value: 'status', label: 'Status' },
  { value: 'topic', label: 'Topic' },
];

function DropdownMenu({
  label,
  minWidth = 185,
  width,
  padding = '6px',
  children,
}: {
  label: string;
  minWidth?: number;
  width?: string;
  padding?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function keyHandler(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', keyHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', keyHandler);
    };
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        className="tactile-btn"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          background: open ? 'var(--dropdown-item-hover-bg)' : 'var(--input-bg)',
          border: `1px solid ${open || hovered ? 'var(--input-focus-border)' : 'var(--input-border)'}`,
          borderRadius: 6,
          color: open || hovered ? 'var(--text-strong)' : 'var(--text-normal)',
          cursor: 'pointer',
          fontSize: 13,
          padding: '6px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease',
        }}
      >
        {label}
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          fill="none"
          style={{
            transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          }}
        >
          <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {open && (
        <div
          data-dropdown-popover="true"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            marginTop: 4,
            background: 'var(--popover)',
            border: '1px solid var(--popover-border)',
            borderRadius: 8,
            padding,
            zIndex: 50,
            minWidth,
            width,
            boxShadow: 'var(--shadow-popover)',
            animation: 'popoverIn 0.14s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function CheckItem({
  label,
  checked,
  onChange,
  icon,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  icon?: React.ReactNode;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      onClick={onChange}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '5px 8px',
        cursor: 'pointer',
        borderRadius: 5,
        fontSize: 12.5,
        color: checked ? 'var(--text-strong)' : hovered ? 'var(--text-strong)' : 'var(--text-normal)',
        background: hovered ? 'var(--dropdown-item-hover-bg)' : 'transparent',
        transition: 'background 0.15s, color 0.15s',
        userSelect: 'none',
        minWidth: 0,
      }}
    >
      <CustomCheckbox checked={checked} onChange={onChange} size={14} />
      {icon && <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
    </div>
  );
}

export function Toolbar({
  search, onSearchChange,
  difficultyFilter, onDifficultyChange,
  statusFilter, onStatusChange,
  platformFilter, onPlatformChange,
  sort, onSortChange,
  sortOrder, onSortOrderToggle,
}: ToolbarProps) {
  const toggleDifficulty = (d: string) => {
    onDifficultyChange(difficultyFilter.includes(d)
      ? difficultyFilter.filter((x) => x !== d)
      : [...difficultyFilter, d]);
  };
  const toggleStatus = (s: string) => {
    onStatusChange(statusFilter.includes(s)
      ? statusFilter.filter((x) => x !== s)
      : [...statusFilter, s]);
  };
  const togglePlatform = (p: string) => {
    onPlatformChange(platformFilter.includes(p)
      ? platformFilter.filter((x) => x !== p)
      : [...platformFilter, p]);
  };

  const [searchVal, setSearchVal] = useState(search);
  const [searchFocused, setSearchFocused] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearch = (v: string) => {
    setSearchVal(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => onSearchChange(v), 150);
  };

  const clearSearch = () => {
    setSearchVal('');
    if (debounceRef.current) clearTimeout(debounceRef.current);
    onSearchChange('');
    searchInputRef.current?.focus();
  };

  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      const isSlash = e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA';
      if (isCmdK || isSlash) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const activeFilters = [
    ...difficultyFilter.map((d) => ({ label: d.charAt(0) + d.slice(1).toLowerCase(), remove: () => toggleDifficulty(d) })),
    ...statusFilter.map((s) => ({
      label: STATUSES.find((item) => item.value === s)?.label ?? (s.charAt(0) + s.slice(1).toLowerCase()),
      remove: () => toggleStatus(s),
    })),
    ...platformFilter.map((p) => ({
      label: PLATFORMS.find((item) => item.value === p)?.label ?? p,
      remove: () => togglePlatform(p),
    })),
  ];

  const totalFilterCount = difficultyFilter.length + statusFilter.length + platformFilter.length;

  const currentSortLabel = SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Sort';

  return (
    <div data-toolbar>
      <div data-table-toolbar style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* Search */}
        <div data-search-container style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: searchFocused ? 'var(--text-normal)' : 'var(--text-subtle)',
              pointerEvents: 'none',
              transition: 'color 0.15s ease',
            }}
          >
            <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.3"/>
            <path d="M10 10l2.5 2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
          </svg>
          <input
            data-search-input
            className="tactile-input"
            ref={searchInputRef}
            value={searchVal}
            onChange={(e) => handleSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (searchVal) {
                  clearSearch();
                } else {
                  searchInputRef.current?.blur();
                }
              }
            }}
            placeholder="Search problems..."
            style={{
              background: 'var(--input-bg)',
              border: `1px solid ${searchFocused ? 'var(--input-focus-border)' : 'var(--input-border)'}`,
              borderRadius: 6,
              color: 'var(--foreground)',
              fontSize: 13,
              padding: '6px 28px 6px 32px',
              outline: 'none',
              width: 220,
              transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
              boxShadow: searchFocused ? '0 0 0 2px rgba(255, 255, 255, 0.04)' : 'none',
            }}
          />
          {searchVal ? (
            <button
              type="button"
              onClick={clearSearch}
              title="Clear search"
              style={{
                position: 'absolute',
                right: 7,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--text-subtle)',
                cursor: 'pointer',
                padding: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                transition: 'color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--foreground)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-subtle)')}
            >
              <X size={13} />
            </button>
          ) : (
            <kbd data-search-shortcut-hint style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'var(--kbd-bg)',
              border: '1px solid var(--kbd-border)',
              borderRadius: 4,
              padding: '1px 5px',
              fontSize: 10,
              color: 'var(--kbd-color)',
              fontFamily: 'var(--font-geist-mono), monospace',
              pointerEvents: 'none',
              lineHeight: 1.2,
              opacity: searchFocused ? 0.45 : 1,
              transition: 'opacity 0.15s ease',
            }}>
              /
            </kbd>
          )}
        </div>

        {/* Filter & Sort consolidated row container */}
        <div data-filter-sort-row style={{ display: 'contents' }}>
          {/* Filter dropdown (compact multi-column layout) */}
          <DropdownMenu
            label={totalFilterCount > 0 ? `Filters (${totalFilterCount})` : 'Filter'}
            width="min(316px, calc(100vw - 24px))"
            minWidth={280}
            padding="10px"
          >
            {/* Difficulty & Status inline compact chips */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                  <span style={{ fontSize: 10, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    Difficulty
                  </span>
                  {totalFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDifficultyChange([]);
                        onStatusChange([]);
                        onPlatformChange([]);
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      Clear all
                    </button>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                  {DIFFICULTIES.map((d) => {
                    const active = difficultyFilter.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleDifficulty(d)}
                        style={{
                          padding: '5px 8px',
                          borderRadius: 5,
                          border: `1px solid ${active ? 'var(--text-faint)' : 'var(--input-border)'}`,
                          background: active ? 'var(--dropdown-item-hover-bg)' : 'transparent',
                          color: active ? 'var(--text-strong)' : 'var(--text-normal)',
                          fontSize: 12,
                          fontWeight: active ? 500 : 400,
                          cursor: 'pointer',
                          transition: 'all 0.14s ease',
                        }}
                      >
                        {d.charAt(0) + d.slice(1).toLowerCase()}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div style={{ marginBottom: 5, fontSize: 10, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Status
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                  {STATUSES.map((s) => {
                    const active = statusFilter.includes(s.value);
                    return (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() => toggleStatus(s.value)}
                        style={{
                          padding: '5px 8px',
                          borderRadius: 5,
                          border: `1px solid ${active ? 'var(--text-faint)' : 'var(--input-border)'}`,
                          background: active ? 'var(--dropdown-item-hover-bg)' : 'transparent',
                          color: active ? 'var(--text-strong)' : 'var(--text-normal)',
                          fontSize: 12,
                          fontWeight: active ? 500 : 400,
                          cursor: 'pointer',
                          transition: 'all 0.14s ease',
                        }}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--input-border)' }} />

              <div>
                <div style={{ marginBottom: 4, fontSize: 10, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Platform
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                  {PLATFORMS.map((p) => (
                    <CheckItem
                      key={p.value}
                      label={p.label}
                      icon={<PlatformLogo platform={p.value} size={13} padding={0} />}
                      checked={platformFilter.includes(p.value)}
                      onChange={() => togglePlatform(p.value)}
                    />
                  ))}
                </div>
              </div>
            </div>
          </DropdownMenu>

          {/* Sort dropdown */}
          <DropdownMenu label={`Sort: ${currentSortLabel}`}>
            {SORT_OPTIONS.map((opt) => {
              const isSelected = sort === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => onSortChange(opt.value)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    width: '100%',
                    background: isSelected ? 'var(--dropdown-item-hover-bg)' : 'none',
                    border: 'none',
                    borderRadius: 5,
                    color: isSelected ? 'var(--text-strong)' : 'var(--text-normal)',
                    cursor: 'pointer',
                    fontSize: 13,
                    padding: '6px 8px',
                    textAlign: 'left',
                    transition: 'background 0.15s ease, color 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'var(--dropdown-item-hover-bg)';
                    e.currentTarget.style.color = 'var(--text-strong)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = 'transparent';
                    if (!isSelected) e.currentTarget.style.color = 'var(--text-normal)';
                  }}
                >
                  <span>{opt.label}</span>
                  {isSelected && <Check size={13} style={{ color: 'var(--foreground)', flexShrink: 0 }} />}
                </button>
              );
            })}
          </DropdownMenu>
        </div>

        {/* Arrow Flip Toggle Icon Button */}
        <button
          data-redundant-sort-icon-button
          className="tactile-btn"
          onClick={onSortOrderToggle}
          title={sortOrder === 'asc' ? 'Ascending Order (click for Descending)' : 'Descending Order (click for Ascending)'}
          style={{
            background: 'var(--input-bg)',
            border: '1px solid var(--input-border)',
            borderRadius: 6,
            color: 'var(--text-normal)',
            cursor: 'pointer',
            width: 30,
            height: 30,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s ease, border-color 0.15s ease, color 0.15s ease',
            padding: 0,
            flexShrink: 0,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--input-focus-border)';
            e.currentTarget.style.color = 'var(--text-strong)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--input-border)';
            e.currentTarget.style.color = 'var(--text-normal)';
            e.currentTarget.style.transform = 'scale(1)';
          }}
          onMouseDown={(e) => {
            e.currentTarget.style.transform = 'scale(0.95)';
          }}
          onMouseUp={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          <ArrowUpDown
            size={14}
            style={{
              transition: 'transform 0.2s ease',
              transform: sortOrder === 'desc' ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
          />
        </button>
      </div>

      {/* Active filter pills */}
      {activeFilters.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {activeFilters.map((f, i) => (
            <span key={i} style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              background: 'var(--filter-chip-bg)', border: '1px solid var(--filter-chip-border)',
              borderRadius: 4, fontSize: 12, color: 'var(--text-normal)',
              padding: '2px 6px',
            }}>
              {f.label}
              <button
                onClick={f.remove}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0, fontSize: 12, lineHeight: 1, display: 'flex', alignItems: 'center' }}
              >×</button>
            </span>
          ))}
          <button
            onClick={() => { onDifficultyChange([]); onStatusChange([]); onPlatformChange([]); }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-subtle)', fontSize: 12, padding: 0 }}
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
