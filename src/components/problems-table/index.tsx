'use client';

import useSWR, { useSWRConfig } from 'swr';
import Link from 'next/link';
import { useState, useCallback, useRef, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Skeleton } from '@/components/ui/skeleton';
import { GuestLoginBar } from '@/components/app/guest-login-bar';
import { getGuestPreviewProblems } from '@/lib/guest-preview';
import { TabBar, type TabKey } from './tab-bar';
import { Toolbar, type SortOrder } from './toolbar';
import { ProblemRow } from './row';
import { NewRow } from './new-row';
import { CustomCheckbox } from '@/components/ui/custom-checkbox';
import { Star, MoreVertical, Trash2, Download, Bookmark, Upload, Pause, Play, Loader2, ArrowRight, HelpCircle, X, CalendarClock } from 'lucide-react';
import { ImportModal } from '@/components/import-modal';
import { HowRecallWorksModal } from '@/components/app/how-recall-works-modal';
import { computeTopicColumnWidth, getTopicColor, type TopicColor } from '@/lib/topic-colors';
import { TopicChips } from '@/components/ui/pill';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useRevisionHold } from '@/hooks/use-revision-hold';
import { shiftDateByDays, isArchiveSentinelDate } from '@/lib/hold';
import { type Confidence } from '@/lib/scheduling';
import { reviseProblemWithToast, reactivateProblemWithToast } from '@/lib/problem-actions';
import { toast } from '@/components/ui/toast';

import { fetcher } from '@/lib/fetcher';

function ColumnHeaderMenu({ col, onDelete }: { col: any; onDelete: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div
      ref={ref}
      style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span style={{ textTransform: 'uppercase', letterSpacing: '0.08em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {col.name}
      </span>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        style={{
          background: open ? 'var(--accent)' : 'none',
          border: 'none',
          color: open ? 'var(--foreground)' : hovered ? 'var(--muted-foreground)' : 'transparent',
          cursor: 'pointer',
          padding: '2px 4px',
          borderRadius: 4,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'color 0.15s ease, background 0.15s ease',
          outline: 'none',
        }}
        title="Column settings"
      >
        <MoreVertical size={13} />
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            marginTop: 4,
            background: 'var(--popover)',
            border: '1px solid var(--border)',
            borderRadius: 6,
            padding: 4,
            zIndex: 100,
            width: 140,
            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          }}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onDelete(col.id);
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--error)',
              cursor: 'pointer',
              fontSize: 12,
              padding: '6px 10px',
              width: '100%',
              textAlign: 'left',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              borderRadius: 4,
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--error-bg)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
          >
            <Trash2 size={13} />
            Delete column
          </button>
        </div>
      )}
    </div>
  );
}

function sortProblems(problems: any[], sort: string, sortOrder: SortOrder = 'asc') {
  const arr = [...problems];
  const mult = sortOrder === 'asc' ? 1 : -1;

  return arr.sort((a, b) => {
    let cmp = 0;
    switch (sort) {
      case 'dateAdded': {
        const timeA = new Date(a.dateSolved || a.createdAt).getTime();
        const timeB = new Date(b.dateSolved || b.createdAt).getTime();
        cmp = timeA - timeB;
        break;
      }
      case 'problemNumber': {
        const valA = typeof a.problemNumber === 'number' && a.problemNumber > 0 ? a.problemNumber : (a.code || a.title || '');
        const valB = typeof b.problemNumber === 'number' && b.problemNumber > 0 ? b.problemNumber : (b.code || b.title || '');
        if (typeof valA === 'number' && typeof valB === 'number') {
          cmp = valA - valB;
        } else {
          cmp = String(valA).localeCompare(String(valB), undefined, { numeric: true });
        }
        break;
      }
      case 'difficulty': {
        const order = { EASY: 1, MEDIUM: 2, HARD: 3 };
        const diffA = order[a.difficulty as keyof typeof order] ?? 0;
        const diffB = order[b.difficulty as keyof typeof order] ?? 0;
        cmp = diffA - diffB;
        break;
      }
      case 'status': {
        const order = { ACTIVE: 1, MASTERED: 2, RETIRED: 3 };
        const statA = order[a.status as keyof typeof order] ?? 0;
        const statB = order[b.status as keyof typeof order] ?? 0;
        cmp = statA - statB;
        break;
      }
      case 'topic': {
        const topA = (a.topic || '').toLowerCase();
        const topB = (b.topic || '').toLowerCase();
        cmp = topA.localeCompare(topB);
        break;
      }
      case 'nextRevision':
      default: {
        const timeA = a.nextRevisionAt ? new Date(a.nextRevisionAt).getTime() : Infinity;
        const timeB = b.nextRevisionAt ? new Date(b.nextRevisionAt).getTime() : Infinity;
        cmp = timeA - timeB;
        break;
      }
    }
    return cmp * mult;
  });
}

function SkeletonRow({ columns, topicWidth = 116 }: { columns: number; topicWidth?: number }) {
  return (
    <tr style={{ borderBottom: '1px solid var(--border)', height: 44 }}>
      <td style={{ width: 36, padding: '0 4px', textAlign: 'center' }}><Skeleton className="h-4 w-4 mx-auto rounded" /></td>
      <td style={{ width: 40, padding: '0 4px', textAlign: 'center' }}><Skeleton className="h-6 w-6 mx-auto rounded" /></td>
      <td style={{ width: 320, padding: '0 12px' }}><Skeleton className="h-4 w-48 rounded" /></td>
      <td style={{ width: 115, padding: '0 8px' }}><Skeleton className="h-5 w-16 rounded" /></td>
      <td style={{ width: topicWidth, padding: '0 8px' }}><Skeleton className="h-5 w-20 rounded" /></td>
      <td style={{ width: 120, padding: '0 8px' }}><Skeleton className="h-4 w-20 rounded" /></td>
      <td style={{ width: 44, textAlign: 'center' }}><Skeleton className="h-4 w-4 mx-auto rounded" /></td>
      <td style={{ width: 130, padding: '0 8px' }}><Skeleton className="h-4 w-16 rounded" /></td>
      <td style={{ width: 180, padding: '0 12px' }}><Skeleton className="h-4 w-24 rounded" /></td>
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} style={{ width: 140, padding: '0 8px' }}><Skeleton className="h-4 w-20 rounded" /></td>
      ))}
      <td style={{ width: 100 }} />
    </tr>
  );
}

function CollapsibleGroup({ title, count, topicColor, children }: {
  title: string;
  count: number;
  topicColor?: TopicColor;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <tr
        onClick={() => setOpen((o) => !o)}
        style={{ borderBottom: '1px solid var(--table-border)', height: 36, cursor: 'pointer', background: 'var(--table-group-bg)' }}
      >
        <td colSpan={100} style={{ padding: '0 12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              color: 'var(--text-subtle)',
              fontSize: 11,
              transition: 'transform 0.15s',
              display: 'inline-block',
              transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
            }}>▶</span>
            {topicColor ? (
              <TopicChips value={title} allowOverflowFallback />
            ) : (
              <span style={{ fontSize: 12, color: 'var(--text-dim)', fontWeight: 500, textTransform: 'uppercase', fontFamily: 'var(--font-geist-mono), monospace', letterSpacing: '0.06em' }}>{title}</span>
            )}
            <span style={{ fontSize: 12, color: 'var(--text-subtle)', fontFamily: 'var(--font-geist-mono), monospace' }}>{count}</span>
          </div>
        </td>
      </tr>
      {open && children}
    </>
  );
}

function AddColumnPopover({ onSave, columns }: { onSave: (name: string) => void; columns: any[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const submit = () => {
    if (!name.trim()) return;
    onSave(name.trim());
    setName('');
    setOpen(false);
  };

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{ background: 'none', border: 'none', color: 'var(--text-faint)', cursor: 'pointer', fontSize: 11, padding: '0 8px', display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font-geist-mono), monospace', textTransform: 'uppercase', letterSpacing: '0.06em' }}
      >
        + Add column
      </button>
      {open && (
        <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: 6, background: 'var(--popover)', border: '1px solid var(--input-border)', borderRadius: 8, padding: 12, zIndex: 50, width: 200, boxShadow: 'var(--shadow-popover)' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>Column name</div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') setOpen(false); }}
            autoFocus
            style={{ background: 'var(--input-bg)', border: '1px solid var(--input-border)', borderRadius: 4, color: 'var(--foreground)', fontSize: 13, padding: '5px 8px', width: '100%', outline: 'none', marginBottom: 8 }}
            placeholder="e.g. Company"
          />
          <button
            onClick={submit}
            style={{ background: 'var(--secondary)', border: '1px solid var(--border)', borderRadius: 4, color: 'var(--foreground)', cursor: 'pointer', fontSize: 12, padding: '4px 12px', width: '100%' }}
          >
            Save
          </button>
        </div>
      )}
    </div>
  );
}

function EmptyState({ onImportClick }: { onImportClick?: () => void }) {
  return (
    <div
      data-empty-state="true"
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '64px 16px',
        gap: 12,
        animation: 'emptyStateFadeIn 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none" style={{ color: 'var(--border)' }}>
        <rect x="4" y="4" width="40" height="40" rx="4" stroke="currentColor" strokeWidth="2"/>
        <line x1="4" y1="16" x2="44" y2="16" stroke="currentColor" strokeWidth="2"/>
        <line x1="4" y1="28" x2="44" y2="28" stroke="currentColor" strokeWidth="2"/>
        <line x1="16" y1="4" x2="16" y2="44" stroke="currentColor" strokeWidth="2"/>
      </svg>
      <div style={{ fontSize: 16, color: 'var(--foreground)', fontWeight: 500, letterSpacing: '-0.01em' }}>No problems yet</div>
      <div style={{ fontSize: 13, color: 'var(--muted-foreground)', lineHeight: 1.6, textAlign: 'center', maxWidth: 330 }}>
        Add your first problem using the <span style={{ color: 'var(--text-normal)', fontWeight: 500 }}>+ New Problem</span> button above,<br />
        or click <span style={{ color: 'var(--text-normal)', fontWeight: 500 }}>+ New row</span> at the top of the table.
      </div>
      {onImportClick && (
        <button
          onClick={onImportClick}
          style={{
            marginTop: 6,
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 6,
            color: 'var(--muted-foreground)',
            fontSize: 12.5,
            padding: '7px 16px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            transition: 'color 0.15s ease, border-color 0.15s ease, background 0.15s ease, transform 0.1s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = 'var(--foreground)';
            e.currentTarget.style.borderColor = 'var(--muted-foreground)';
            e.currentTarget.style.background = 'var(--secondary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = 'var(--muted-foreground)';
            e.currentTarget.style.borderColor = 'var(--border)';
            e.currentTarget.style.background = 'var(--card)';
            e.currentTarget.style.transform = 'scale(1)';
          }}
          onMouseDown={(e) => {
            e.currentTarget.style.transform = 'scale(0.98)';
          }}
          onMouseUp={(e) => {
            e.currentTarget.style.transform = 'scale(1)';
          }}
        >
          <Upload size={13} />
          Import from CSV / Excel
        </button>
      )}
    </div>
  );
}

const DUE_BANNER_DISMISS_STORAGE_KEY = 'recall_due_banner_dismissed_until';
const DUE_BANNER_DISMISS_MS = 24 * 60 * 60 * 1000;

export function ProblemsTable() {
  const { data: session, status: sessionStatus } = useSession();
  const isAuthenticated = Boolean(session?.user);
  const isGuest = sessionStatus === 'unauthenticated' || (sessionStatus !== 'loading' && !session?.user);

  const { data: allProblems, isLoading, mutate } = useSWR<any[]>(isAuthenticated ? '/api/problems' : null, fetcher);
  const { mutate: globalMutate } = useSWRConfig();
  const [showImportModal, setShowImportModal] = useState(false);
  const { data: rawColumns, mutate: mutateColumns } = useSWR(isAuthenticated ? '/api/columns' : null, fetcher);
  const rawColumnsList: any[] = Array.isArray(rawColumns) ? rawColumns : [];

  const [mounted, setMounted] = useState(false);
  const isMobile = useMediaQuery('(max-width: 768px)');
  const columns: any[] = mounted ? rawColumnsList : [];
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [platformFilter, setPlatformFilter] = useState<string[]>([]);
  const [sort, setSort] = useState('dateAdded');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [showNewRow, setShowNewRow] = useState(false);
  const [newRowHovered, setNewRowHovered] = useState(false);
  const [tableHovered, setTableHovered] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(true);
  const [dueBannerHidden, setDueBannerHidden] = useState(true);
  const [dueBannerReappearAt, setDueBannerReappearAt] = useState<number | null>(null);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const { activeHold, isOnHold, pausedDays, mutating: holdMutating, resumeHold } = useRevisionHold();

  const openNewRow = useCallback(() => {
    if (isGuest) {
      toast.info('Login to continue', {
        id: 'dashboard-guest-login',
        description: 'Sign in to add problems and schedule revisions.',
        action: {
          label: 'Login →',
          onClick: () => {
            window.location.href = '/auth/login?callbackUrl=%2Fdashboard';
          },
        },
      });
      return;
    }
    if (tableContainerRef.current && tableContainerRef.current.scrollLeft > 0) {
      tableContainerRef.current.scrollLeft = 0;
    }
    setShowNewRow(true);
  }, [isGuest]);

  const promptDashboardLogin = useCallback(() => {
    toast.info('Login to continue', {
      id: 'dashboard-guest-login',
      description: 'Sign in to edit problems, save notes, and track revisions.',
      action: {
        label: 'Login →',
        onClick: () => {
          window.location.href = '/auth/login?callbackUrl=%2Fdashboard';
        },
      },
    });
  }, []);

  // Set mounted on client to prevent SSR hydration mismatch with SWR client cache
  useEffect(() => {
    setMounted(true);
    try {
      setOnboardingDismissed(localStorage.getItem('recall_onboarding_dismissed') === 'true');
    } catch {
      setOnboardingDismissed(false);
    }
    try {
      const rawUntil = localStorage.getItem(DUE_BANNER_DISMISS_STORAGE_KEY);
      const until = rawUntil ? Number(rawUntil) : 0;
      if (Number.isFinite(until) && until > Date.now()) {
        setDueBannerHidden(true);
        setDueBannerReappearAt(until);
      } else {
        setDueBannerHidden(false);
        if (rawUntil) localStorage.removeItem(DUE_BANNER_DISMISS_STORAGE_KEY);
      }
    } catch {
      setDueBannerHidden(false);
    }
  }, []);

  useEffect(() => {
    if (!dueBannerReappearAt) return;
    const delay = Math.max(0, Math.min(dueBannerReappearAt - Date.now(), 2_147_483_647));
    const timer = setTimeout(() => {
      setDueBannerHidden(false);
      setDueBannerReappearAt(null);
      try {
        localStorage.removeItem(DUE_BANNER_DISMISS_STORAGE_KEY);
      } catch {}
    }, delay);
    return () => clearTimeout(timer);
  }, [dueBannerReappearAt]);

  const dismissOnboarding = () => {
    setOnboardingDismissed(true);
    try {
      localStorage.setItem('recall_onboarding_dismissed', 'true');
    } catch {}
  };

  const dismissDueBanner = () => {
    const until = Date.now() + DUE_BANNER_DISMISS_MS;
    setDueBannerHidden(true);
    setDueBannerReappearAt(until);
    try {
      localStorage.setItem(DUE_BANNER_DISMISS_STORAGE_KEY, String(until));
    } catch {}
  };

  const showSkeleton = isGuest ? !mounted : !mounted || (isLoading && !allProblems);

  // Restore user sort preferences and active tab from URL on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('recall_sort_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.sortBy) setSort(parsed.sortBy);
        if (parsed.sortOrder) setSortOrder(parsed.sortOrder);
      }
    } catch {}

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (tabParam === 'bookmarked') {
        setActiveTab('bookmarked');
      }
    }
  }, []);

  const saveSortPreference = (newSort: string, newOrder: SortOrder) => {
    try {
      localStorage.setItem('recall_sort_config', JSON.stringify({ sortBy: newSort, sortOrder: newOrder }));
    } catch {}
  };

  const handleSortChange = (newSort: string) => {
    setSort(newSort);
    saveSortPreference(newSort, sortOrder);
  };

  const handleSortOrderToggle = () => {
    const nextOrder = sortOrder === 'asc' ? 'desc' : 'asc';
    setSortOrder(nextOrder);
    saveSortPreference(sort, nextOrder);
  };

  const guestPreviewList = isGuest && mounted
    ? getGuestPreviewProblems(new Date().setHours(0, 0, 0, 0))
    : [];
  const effectiveProblems = isGuest ? guestPreviewList : (Array.isArray(allProblems) ? allProblems : []);

  // Filter + sort
  const filtered = effectiveProblems.filter((p) => {
    const q = search.toLowerCase();
    if (q && !p.title.toLowerCase().includes(q) && !String(p.problemNumber).includes(q)) return false;
    if (difficultyFilter.length && !difficultyFilter.includes(p.difficulty)) return false;
    if (statusFilter.length && !statusFilter.includes(p.status)) return false;
    if (platformFilter.length && !platformFilter.includes(p.platform)) return false;
    if (activeTab === 'bookmarked') {
      if (!p.isFavorite) return false;
    }
    if (activeTab === 'due') {
      if (!p.nextRevisionAt) return false;
      if (p.status !== 'ACTIVE') return false;
      const rawRevDate = new Date(p.nextRevisionAt);
      const revDate = isOnHold && pausedDays > 0 ? shiftDateByDays(rawRevDate, pausedDays) : rawRevDate;
      const now = new Date();
      const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      if (revDate > endOfToday) return false;
    }
    return true;
  });
  const sorted = sortProblems(filtered, sort, sortOrder);
  // SWR restores a localStorage cache synchronously on the client, so only
  // measure topics after mount; the server and first client render must agree.
  const topicColWidth = computeTopicColumnWidth(
    mounted ? sorted.map((p) => p.topic ?? '') : [],
    { minWidth: 116, maxWidth: 280, cellPaddingPx: 30 }
  );

  // Smooth scroll to bottom when new row is opened on a populated table
  useEffect(() => {
    if (showNewRow && sorted.length > 0) {
      setTimeout(() => {
        window.scrollTo({
          top: document.body.scrollHeight,
          behavior: 'smooth',
        });
      }, 50);
    }
  }, [showNewRow, sorted.length]);

  const isAllSelected = sorted.length > 0 && sorted.every((p) => selectedIds.includes(p.id));

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sorted.map((p) => p.id));
    }
  }, [isAllSelected, sorted]);

  const handleBulkDelete = useCallback(async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    const idsToDelete = [...selectedIds];

    setShowDeleteModal(false);

    // Optimistic update — remove rows immediately
    mutate(
      (prev: any[] | undefined) => prev?.filter((p) => !idsToDelete.includes(p.id)) ?? [],
      { revalidate: false }
    );
    setSelectedIds([]);

    try {
      const res = await fetch('/api/problems', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: idsToDelete }),
      });
      if (!res.ok) throw new Error('Failed to delete problems');
      toast.info(`Deleted ${count} ${count === 1 ? 'problem' : 'problems'}`, { sound: 'destructive' });
      // No refetch needed — optimistic data is correct
    } catch (e: any) {
      mutate(); // revert by refetching from server
      toast.error(e.message ?? 'Failed to delete problems');
    }
  }, [selectedIds, mutate]);

  const handleDeleteClick = useCallback(() => {
    if (selectedIds.length === 0) return;
    if (selectedIds.length > 5) {
      setShowDeleteModal(true);
    } else {
      handleBulkDelete();
    }
  }, [selectedIds.length, handleBulkDelete]);

  // Keyboard shortcut listener: Delete or Backspace key triggers delete flow
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isEditable =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable;

      if (isEditable) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        if (selectedIds.length > 5) {
          setShowDeleteModal(true);
        } else {
          handleBulkDelete();
        }
      } else if (showDeleteModal) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowDeleteModal(false);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleBulkDelete();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [selectedIds.length, showDeleteModal, handleBulkDelete]);

  // Star toggle with optimistic update
  const handleStarToggle = useCallback(async (id: string, current: boolean) => {
    // Optimistic — flip immediately in the cache
    mutate(
      (prev: any[] | undefined) => prev?.map((p) => p.id === id ? { ...p, isFavorite: !current } : p) ?? [],
      { revalidate: false }
    );
    try {
      const res = await fetch(`/api/problems/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isFavorite: !current }),
      });
      if (!res.ok) throw new Error('Failed to update favorite');
      // No refetch — optimistic data is correct
    } catch {
      mutate(); // revert by refetching from server
      toast.error('Failed to update favorite');
    }
  }, [mutate]);

  // Custom field save with optimistic update
  const handleCustomFieldSave = useCallback(async (id: string, columnName: string, value: string) => {
    // Optimistic — merge the new custom field value immediately
    mutate(
      (prev: any[] | undefined) => prev?.map((p) => {
        if (p.id !== id) return p;
        const fields = (p.customFields as Record<string, string>) ?? {};
        return { ...p, customFields: { ...fields, [columnName]: value } };
      }) ?? [],
      { revalidate: false }
    );
    try {
      const res = await fetch(`/api/problems/${id}/custom-fields`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: columnName, value }),
      });
      if (!res.ok) throw new Error('Failed to save field');
    } catch (e: any) {
      mutate(); // revert by refetching from server
      toast.error(e.message ?? 'Failed to save field');
      throw e;
    }
  }, [mutate]);

  // Notes save with optimistic update
  const handleNotesSave = useCallback(async (id: string, notes: string) => {
    // Optimistic — update the note value immediately in the cache
    mutate(
      (prev: any[] | undefined) => prev?.map((p) => p.id === id ? { ...p, notes } : p) ?? [],
      { revalidate: false }
    );
    try {
      const res = await fetch(`/api/problems/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) throw new Error('Failed to save notes');
    } catch (e: any) {
      mutate(); // revert by refetching from server
      toast.error(e.message ?? 'Failed to save notes');
      throw e;
    }
  }, [mutate]);

  // New problem save with optimistic cache insert, auto-scroll, and highlight flash
  const handleNewProblemSave = useCallback(async (data: any) => {
    const payload = {
      ...data,
      dateSolved: data.dateSolved ?? new Date().toISOString(),
    };
    const res = await fetch('/api/problems', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? 'Failed to create problem');

    // Optimistically add newly created problem to SWR cache immediately (0ms)
      mutate(
        (prev: any[] | undefined) => [json, ...(prev?.filter((p) => p.id !== json.id) ?? [])],
        { revalidate: false }
      );
      setShowNewRow(false);
      toast.success(json.title || 'Problem added', { description: 'First revision in 3 days' });

    // Auto-scroll to newly created row and flash green highlight
    if (json?.id) {
      setHighlightId(json.id);
      setTimeout(() => {
        const el = document.getElementById(`problem-row-${json.id}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 50);

      setTimeout(() => {
        setHighlightId(null);
      }, 2200);
    }
  }, [mutate]);

  // Add column with optimistic update
  const handleAddColumn = useCallback(async (name: string) => {
    const order = rawColumnsList.length;
    const tempId = `temp-${Date.now()}`;
    const newCol = { id: tempId, name, order };

    // Optimistically add column to UI
    mutateColumns((prev: any[] | undefined) => [...(prev ?? []), newCol], { revalidate: false });

    try {
      const res = await fetch('/api/columns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, order }),
      });
      if (!res.ok) throw new Error('Failed to create column');
      const savedCol = await res.json();
      // Replace temp column with real server response
      mutateColumns((prev: any[] | undefined) => prev?.map((c) => c.id === tempId ? savedCol : c) ?? [], { revalidate: false });
    } catch {
      mutateColumns(); // revert on error
      toast.error('Failed to create column');
    }
  }, [rawColumnsList.length, mutateColumns]);

  // Delete custom column with optimistic update
  const handleDeleteColumn = useCallback(async (id: string) => {
    // Optimistically remove column from UI
    mutateColumns((prev: any[] | undefined) => prev?.filter((c) => c.id !== id) ?? [], { revalidate: false });
    try {
      const res = await fetch(`/api/columns?id=${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete column');
    } catch {
      mutateColumns(); // revert on error
      toast.error('Failed to delete column');
    }
  }, [mutateColumns]);

  const COLUMN_COUNT = columns.length;

  // Table header
  const renderTableHead = () => (
    <thead>
      <tr style={{ borderBottom: '1px solid var(--border)', height: 36, background: 'var(--secondary)' }}>
        <th data-cell="checkbox" style={{ width: 36, padding: '0 4px', textAlign: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CustomCheckbox
              checked={isAllSelected}
              onChange={handleToggleSelectAll}
              title={isAllSelected ? "Deselect all" : "Select all"}
              opacity={selectedIds.length > 0 ? 1 : 0.4}
            />
          </div>
        </th>
        <th data-cell="platform" style={{ width: 40, padding: '0 4px' }} />
        {[
          { label: 'PROBLEM', width: 340, padding: '0 16px', dataCol: 'problem' },
          { label: 'DIFFICULTY', width: 115, padding: '0 12px', dataCol: 'difficulty' },
          { label: 'TOPIC', width: topicColWidth, padding: '0 12px', dataCol: 'topic' },
          { label: 'STATUS', width: 140, padding: '0 12px', dataCol: 'status', title: 'Waiting → Clean / Shaky / Struggled → Mastered (after 4 Clean reviews)' },
          { label: 'STAR', icon: <Bookmark size={13} strokeWidth={2} style={{ color: 'var(--muted-foreground)' }} />, width: 44, center: true, padding: '0', dataCol: 'star' },
          { label: 'NEXT REVISION', width: 140, padding: '0 12px', dataCol: 'next-revision', title: 'Click Today or overdue items to log a revision inline' },
          { label: 'NOTES', width: 190, padding: '0 12px', dataCol: 'notes' },
        ].map(({ label, icon, width, center, padding, dataCol, title }: { label: string; icon?: React.ReactNode; width: number; center?: boolean; padding?: string; dataCol: string; title?: string }) => (
          <th key={label} data-col={dataCol} data-cell={dataCol} title={title} style={{
            width,
            padding: padding ?? (center ? '0' : '0 8px'),
            textAlign: center ? 'center' : 'left',
            fontSize: 11,
            fontFamily: 'var(--font-geist-mono), monospace',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: 'var(--muted-foreground)',
            fontWeight: 500,
            whiteSpace: 'nowrap',
            cursor: title ? 'help' : 'default',
          }}>
            {icon ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {icon}
              </div>
            ) : (
              label
            )}
          </th>
        ))}
        {columns.map((col) => (
          <th key={col.id} data-col="custom" data-cell="custom" style={{ width: 140, padding: '0 8px', fontSize: 11, fontFamily: 'var(--font-geist-mono), monospace', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted-foreground)', fontWeight: 500, whiteSpace: 'nowrap' }}>
            <ColumnHeaderMenu col={col} onDelete={handleDeleteColumn} />
          </th>
        ))}
        <th data-col="custom" data-cell="custom" style={{ width: 100, padding: '0 8px' }}>
          <AddColumnPopover onSave={isGuest ? async () => { promptDashboardLogin(); } : handleAddColumn} columns={columns} />
        </th>
      </tr>
    </thead>
  );

  // Difficulty save with optimistic update
  const handleDifficultySave = useCallback(async (id: string, difficulty: string) => {
    // Optimistic — update difficulty immediately
    mutate(
      (prev: any[] | undefined) => prev?.map((p) => p.id === id ? { ...p, difficulty } : p) ?? [],
      { revalidate: false }
    );
    try {
      const res = await fetch(`/api/problems/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ difficulty }),
      });
      if (!res.ok) throw new Error('Failed to update difficulty');
    } catch (e: any) {
      mutate(); // revert by refetching from server
      toast.error(e.message ?? 'Failed to update difficulty');
      throw e;
    }
  }, [mutate]);

  // Topic save with optimistic update
  const handleTopicSave = useCallback(async (id: string, topic: string) => {
    // Optimistic — update topic immediately
    mutate(
      (prev: any[] | undefined) => prev?.map((p) => p.id === id ? { ...p, topic } : p) ?? [],
      { revalidate: false }
    );
    try {
      const res = await fetch(`/api/problems/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic }),
      });
      if (!res.ok) throw new Error('Failed to update topic');
    } catch (e: any) {
      mutate(); // revert by refetching from server
      toast.error(e.message ?? 'Failed to update topic');
    }
  }, [mutate]);

  // Inline quick-revise from Problems table
  const handleQuickRevise = useCallback(async (id: string, confidence: Confidence) => {
    const existing = (Array.isArray(allProblems) ? allProblems : []).find((p) => p.id === id);
    try {
      await reviseProblemWithToast(
        { id, title: existing?.title, currentStep: existing?.currentStep ?? 0 },
        confidence,
        { fallbackMutate: globalMutate }
      );
    } catch {
      // Error toast handled by reviseProblemWithToast
    }
  }, [allProblems, globalMutate]);

  // Pull MASTERED problem back into active rotation
  const handleReviseAgain = useCallback(async (id: string) => {
    try {
      await reactivateProblemWithToast(id, {
        fallbackMutate: globalMutate,
        onSuccess: (json) => {
          mutate(
            (prev: any[] | undefined) => prev?.map((p) => (p.id === id ? { ...p, ...json } : p)) ?? [],
            { revalidate: true }
          );
        },
      });
    } catch {
      // Error toast handled by reactivateProblemWithToast
    }
  }, [mutate, globalMutate]);

  const renderRows = (problems: any[]) =>
    problems.map((p) => (
      <ProblemRow
        key={p.id}
        problem={p}
        columns={columns}
        isSelected={selectedIds.includes(p.id)}
        isHighlighted={highlightId === p.id}
        isOnHold={isOnHold}
        pausedDays={pausedDays}
        topicWidth={topicColWidth}
        onToggleSelect={isGuest ? promptDashboardLogin : handleToggleSelect}
        onStarToggle={isGuest ? promptDashboardLogin : handleStarToggle}
        onDifficultySave={isGuest ? async () => { promptDashboardLogin(); } : handleDifficultySave}
        onTopicSave={isGuest ? async () => { promptDashboardLogin(); } : handleTopicSave}
        onNotesSave={isGuest ? async () => { promptDashboardLogin(); } : handleNotesSave}
        onCustomFieldSave={isGuest ? async () => { promptDashboardLogin(); } : handleCustomFieldSave}
        onQuickRevise={isGuest ? async () => { promptDashboardLogin(); } : handleQuickRevise}
        onReviseAgain={isGuest ? async () => { promptDashboardLogin(); } : handleReviseAgain}
      />
    ));

  const renderByStatus = () => {
    const groups = { ACTIVE: [] as any[], MASTERED: [] as any[], RETIRED: [] as any[] };
    sorted.forEach((p) => { if (p.status in groups) groups[p.status as keyof typeof groups].push(p); });
    return (
      <>
        <CollapsibleGroup title="Active" count={groups.ACTIVE.length}>{renderRows(groups.ACTIVE)}</CollapsibleGroup>
        <CollapsibleGroup title="Mastered" count={groups.MASTERED.length}>{renderRows(groups.MASTERED)}</CollapsibleGroup>
        <CollapsibleGroup title="Archived" count={groups.RETIRED.length}>{renderRows(groups.RETIRED)}</CollapsibleGroup>
      </>
    );
  };

  const renderByTopic = () => {
    const map = new Map<string, any[]>();
    sorted.forEach((p) => {
      const key = p.topic || 'General';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    });
    return Array.from(map.entries()).map(([topicName, problems]) => {
      const color = getTopicColor(topicName);
      return (
        <CollapsibleGroup key={topicName} title={topicName} count={problems.length} topicColor={color}>
          {renderRows(problems)}
        </CollapsibleGroup>
      );
    });
  };

  // Bulk status update with optimistic update
  const handleBulkStatusChange = useCallback(async (newStatus: string) => {
    const idsToUpdate = [...selectedIds];
    // Optimistic — update all selected rows immediately
    mutate(
      (prev: any[] | undefined) => prev?.map((p) =>
        idsToUpdate.includes(p.id) ? { ...p, status: newStatus } : p
      ) ?? [],
      { revalidate: false }
    );
    const statusDisplay = newStatus === 'RETIRED' ? 'archived' : newStatus.toLowerCase();
    toast.success(`Updated ${idsToUpdate.length} ${idsToUpdate.length === 1 ? 'problem' : 'problems'}`, {
      description: `Marked as ${statusDisplay}`,
    });
    setSelectedIds([]);
    try {
      await Promise.all(
        idsToUpdate.map((id) =>
          fetch(`/api/problems/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus }),
          })
        )
      );
    } catch {
      mutate(); // revert by refetching from server
      toast.error('Failed to update status');
    }
  }, [selectedIds, mutate]);

  const handleImportComplete = useCallback(
    (result: { imported: number; skipped: number; total: number; customColumnsCreated?: string[] }) => {
      mutate();
      mutateColumns();
      globalMutate('/api/columns');
      globalMutate((key: any) => typeof key === 'string' && key.startsWith('/api/problems'));
      const colMsg =
        result.customColumnsCreated && result.customColumnsCreated.length > 0
          ? ` (+${result.customColumnsCreated.length} custom columns)`
          : '';
      toast.success(
        `Imported ${result.imported} problems`,
        result.skipped > 0 || colMsg
          ? { description: `${colMsg.trim()}${result.skipped > 0 ? ` ${result.skipped} skipped` : ''}`.trim() }
          : undefined
      );
    },
    [mutate, mutateColumns, globalMutate]
  );

  // CSV Export
  const handleExportCSV = useCallback(() => {
    if (!allProblems || allProblems.length === 0) {
      toast.warning('No problems to export');
      return;
    }
    const headers = ['Title', 'Platform', 'Problem Code', 'Difficulty', 'Topic', 'Status', 'URL', 'Notes', 'Date Solved'];
    const rows = allProblems.map((p) => [
      `"${(p.title || '').replace(/"/g, '""')}"`,
      `"${p.platform || ''}"`,
      `"${p.code || p.problemNumber || ''}"`,
      `"${p.difficulty || ''}"`,
      `"${(p.topic || '').replace(/"/g, '""')}"`,
      `"${p.status || ''}"`,
      `"${p.url || ''}"`,
      `"${(p.notes || '').replace(/"/g, '""')}"`,
      `"${p.dateSolved || ''}"`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `recall-problems-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Exported recall-problems.csv');
  }, [allProblems]);

  return (
    <div data-dashboard-container style={{ padding: '24px 32px' }}>

      {/* Floating action bar when rows selected */}
      {selectedIds.length > 0 && (
        <div
          data-selection-bar
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 900,
            background: 'var(--popover)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          }}
        >
          <span data-selection-count style={{ fontSize: 13, color: 'var(--foreground)', fontFamily: 'var(--font-geist-mono), monospace' }}>
            <span className="hidden md:inline">{selectedIds.length} selected</span>
            <span className="inline md:hidden">{selectedIds.length} sel</span>
          </span>
          <div data-selection-divider style={{ width: 1, height: 16, background: 'var(--border)', flexShrink: 0 }} />

          <div data-selection-actions style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              data-selection-btn="mastered"
              onClick={() => handleBulkStatusChange('MASTERED')}
              style={{
                background: 'var(--success-bg)', border: '1px solid var(--success-border)',
                borderRadius: 4, color: 'var(--success)', cursor: 'pointer',
                fontSize: 12, padding: '4px 8px', fontWeight: 500,
              }}
            >
              <span className="hidden md:inline">Mark Mastered</span>
              <span className="inline md:hidden">Mastered</span>
            </button>
            <button
              data-selection-btn="active"
              onClick={() => handleBulkStatusChange('ACTIVE')}
              style={{
                background: 'var(--secondary)', border: '1px solid var(--border)',
                borderRadius: 4, color: 'var(--foreground)', cursor: 'pointer',
                fontSize: 12, padding: '4px 8px', fontWeight: 500,
              }}
            >
              <span className="hidden md:inline">Mark Active</span>
              <span className="inline md:hidden">Active</span>
            </button>
            <button
              data-selection-btn="retired"
              onClick={() => handleBulkStatusChange('RETIRED')}
              style={{
                background: '#2a251a', border: '1px solid #4a3d1a',
                borderRadius: 4, color: '#fb923c', cursor: 'pointer',
                fontSize: 12, padding: '4px 8px', fontWeight: 500,
              }}
            >
              <span className="hidden md:inline">Archive</span>
              <span className="inline md:hidden">Archive</span>
            </button>
          </div>

          <div data-selection-divider style={{ width: 1, height: 16, background: 'var(--border)', flexShrink: 0 }} />

          <button
            data-selection-delete
            onClick={handleDeleteClick}
            style={{
              background: 'var(--error-bg)',
              border: '1px solid var(--error-border)',
              borderRadius: 4,
              color: 'var(--error)',
              cursor: 'pointer',
              fontSize: 13,
              padding: '4px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'background 0.15s',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--error-border)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--error-bg)')}
          >
            <Trash2 size={13} />
            <span className="hidden md:inline">Delete</span>
          </button>
          <button
            data-selection-close
            onClick={() => setSelectedIds([])}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--muted-foreground)',
              cursor: 'pointer',
              fontSize: 13,
              padding: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1,
              flexShrink: 0,
            }}
            title="Clear selection"
          >
            ✕
          </button>
        </div>
      )}

      {/* Page header */}
      <div data-page-header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div data-breadcrumb style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 14, display: 'flex', alignItems: 'center' }}>
          <span style={{ color: 'var(--text-subtle)' }}>recall</span>
          <span style={{ color: 'var(--text-faint)', margin: '0 8px' }}>/</span>
          <span style={{ color: 'var(--foreground)', fontWeight: 500 }}>All Problems</span>
          {isGuest && (
            <span
              style={{
                marginLeft: 10,
                fontSize: 10.5,
                fontWeight: 600,
                color: '#F7981E',
                background: 'rgba(247, 152, 30, 0.1)',
                border: '1px solid rgba(247, 152, 30, 0.25)',
                borderRadius: 4,
                padding: '1px 6px',
                letterSpacing: '0.02em',
              }}
            >
              Sample Data
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            data-import-button
            className="tactile-btn"
            onClick={() => (isGuest ? promptDashboardLogin() : setShowImportModal(true))}
            title="Import problems from CSV / Excel"
            style={{
              background: 'var(--icon-btn-bg)',
              border: '1px solid var(--icon-btn-border)',
              borderRadius: 6,
              color: 'var(--icon-btn-color)',
              cursor: 'pointer',
              fontSize: 13,
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'color 0.15s ease, border-color 0.15s ease, background 0.15s ease, transform 0.1s ease',
              padding: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--icon-btn-hover-border)';
              e.currentTarget.style.color = 'var(--icon-btn-hover-color)';
              e.currentTarget.style.background = 'var(--secondary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--icon-btn-border)';
              e.currentTarget.style.color = 'var(--icon-btn-color)';
              e.currentTarget.style.background = 'var(--icon-btn-bg)';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.95)'; }}
            onMouseUp={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <Upload size={14} />
          </button>

          <button
            data-download-button
            className="tactile-btn"
            onClick={() => (isGuest ? promptDashboardLogin() : handleExportCSV())}
            title="Export problems to CSV"
            style={{
              background: 'var(--icon-btn-bg)',
              border: '1px solid var(--icon-btn-border)',
              borderRadius: 6,
              color: 'var(--icon-btn-color)',
              cursor: 'pointer',
              fontSize: 13,
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'color 0.15s ease, border-color 0.15s ease, background 0.15s ease, transform 0.1s ease',
              padding: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--icon-btn-hover-border)';
              e.currentTarget.style.color = 'var(--icon-btn-hover-color)';
              e.currentTarget.style.background = 'var(--secondary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--icon-btn-border)';
              e.currentTarget.style.color = 'var(--icon-btn-color)';
              e.currentTarget.style.background = 'var(--icon-btn-bg)';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.95)'; }}
            onMouseUp={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <Download size={14} />
          </button>

          <button
            data-new-problem-button
            className="tactile-primary-btn"
            id="new-problem-btn"
            onClick={openNewRow}
            style={{
              background: 'var(--new-problem-btn-bg)',
              border: '1px solid var(--new-problem-btn-border)',
              borderRadius: 6,
              color: 'var(--new-problem-btn-color)',
              cursor: 'pointer',
              fontSize: 13,
              padding: '6px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 500,
              transition: 'border-color 0.15s ease, background 0.15s ease, opacity 0.15s ease, transform 0.1s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '0.88';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            onMouseDown={(e) => { e.currentTarget.style.transform = 'scale(0.98)'; }}
            onMouseUp={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <span style={{ fontSize: 16, lineHeight: 1 }}>+</span> New Problem
          </button>
        </div>
      </div>

      {/* Guest Login Bar */}
      {isGuest && (
        <GuestLoginBar
          title="Showing demo problems"
          message="These sample rows aren't saved. Sign in to track your own problems."
          callbackUrl="/dashboard"
        />
      )}

      {/* Tab bar */}
      <TabBar activeTab={activeTab} onChange={setActiveTab} />

      {/* Toolbar */}
      <div style={{ margin: '16px 0' }}>
        <Toolbar
          search={search} onSearchChange={setSearch}
          difficultyFilter={difficultyFilter} onDifficultyChange={setDifficultyFilter}
          statusFilter={statusFilter} onStatusChange={setStatusFilter}
          platformFilter={platformFilter} onPlatformChange={setPlatformFilter}
          sort={sort} onSortChange={handleSortChange}
          sortOrder={sortOrder} onSortOrderToggle={handleSortOrderToggle}
        />
      </div>

      {/* Day-1 Onboarding Banner (shown until dismissed or >= 3 problems added) */}
      {mounted && !isGuest && !showSkeleton && !onboardingDismissed && (Array.isArray(allProblems) ? allProblems.length : 0) < 3 && (
        <div
          data-onboarding-banner
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            padding: '12px 14px',
            marginBottom: 14,
            borderRadius: 8,
            background: 'var(--daily-card-bg)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--foreground)' }}>
              New here?
            </span>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Log solved problems → review after 3 days → rate recall
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setHowItWorksOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                background: 'var(--secondary)',
                border: '1px solid var(--border)',
                borderRadius: 6,
                color: 'var(--text-normal)',
                fontSize: 12,
                fontWeight: 500,
                padding: '4px 9px',
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={12} />
              <span>How it works</span>
            </button>
            <button
              type="button"
              onClick={dismissOnboarding}
              title="Dismiss quick start"
              aria-label="Dismiss quick start"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: 4,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Due Today Banner */}
      {(() => {
        if (!mounted || isOnHold || dueBannerHidden || !Array.isArray(allProblems)) return null;
        const now = new Date();
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        let dueTodayTotal = 0;
        let overdueTotal = 0;
        for (const p of allProblems) {
          if (p.status !== 'ACTIVE' || !p.nextRevisionAt) continue;
          const d = new Date(p.nextRevisionAt);
          if (isArchiveSentinelDate(d)) continue;
          if (d <= endOfToday) {
            dueTodayTotal++;
            if (d < todayMidnight) overdueTotal++;
          }
        }
        if (dueTodayTotal === 0) return null;
        return (
          <div
            data-due-banner
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              padding: '9px 14px',
              marginBottom: 14,
              borderRadius: 8,
              background: 'var(--card)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <CalendarClock
                size={15}
                strokeWidth={1.65}
                aria-hidden="true"
                style={{
                  color: overdueTotal > 0 ? '#f59e0b' : 'var(--text-dim)',
                  flexShrink: 0,
                }}
              />
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--foreground)', letterSpacing: '-0.01em' }}>
                {dueTodayTotal} {dueTodayTotal === 1 ? 'problem' : 'problems'} due for revision
              </span>
              {overdueTotal > 0 && (
                <span
                  style={{
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: 11,
                    fontVariantNumeric: 'tabular-nums',
                    color: 'var(--text-muted)',
                    background: 'var(--secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: 5,
                    padding: '2px 7px',
                    lineHeight: 1.2,
                  }}
                >
                  {overdueTotal} overdue
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <Link
                href="/daily"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--settings-action-btn-bg)',
                  border: '1px solid var(--settings-action-btn-border)',
                  borderRadius: 6,
                  color: 'var(--settings-action-btn-color)',
                  fontSize: 12.5,
                  fontWeight: 500,
                  padding: '5px 11px',
                  textDecoration: 'none',
                  flexShrink: 0,
                  transition: 'background 0.15s ease, border-color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--settings-action-btn-hover-bg)';
                  e.currentTarget.style.borderColor = 'var(--settings-action-btn-hover-border)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--settings-action-btn-bg)';
                  e.currentTarget.style.borderColor = 'var(--settings-action-btn-border)';
                }}
              >
                <span>Start revision</span>
                <ArrowRight size={12} />
              </Link>
              <button
                type="button"
                onClick={dismissDueBanner}
                title="Hide for 24 hours"
                aria-label="Dismiss due revision banner for 24 hours"
                style={{
                  background: 'transparent',
                  border: 'none',
                  borderRadius: 5,
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'color 0.12s ease, background 0.12s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--foreground)';
                  e.currentTarget.style.background = 'var(--secondary)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--text-muted)';
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <X size={13.5} />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Active Revision Hold Banner */}
      {mounted && activeHold && (
        <div
          data-hold-banner
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            padding: '10px 14px',
            marginBottom: 14,
            borderRadius: 8,
            background: 'var(--daily-card-bg)',
            border: '1px solid rgba(251, 146, 60, 0.28)',
            animation: 'emptyStateFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                background: 'rgba(251, 146, 60, 0.12)',
                color: '#fb923c',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Pause size={12} />
            </span>
            <div style={{ fontSize: 13, color: 'var(--text-normal)', lineHeight: 1.4 }}>
              <span style={{ color: 'var(--foreground)', fontWeight: 500 }}>Revisions on hold</span>
              <span style={{ color: 'var(--text-muted)' }}>
                {' · '}
                {pausedDays === 0 ? 'Started today' : `${pausedDays}d paused`}
                {' — due dates & streak are frozen'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={holdMutating}
            onClick={async () => {
              try {
                const res = await resumeHold();
                toast.success(
                  res.daysShifted > 0
                    ? `Resumed — shifted ${res.problemsUpdated} ${res.problemsUpdated === 1 ? 'problem' : 'problems'} by ${res.daysShifted}d`
                    : 'Revisions resumed'
                );
              } catch (e: any) {
                toast.error(e.message ?? 'Failed to resume revisions');
              }
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'var(--new-problem-btn-bg)',
              border: '1px solid var(--new-problem-btn-border)',
              borderRadius: 6,
              color: 'var(--new-problem-btn-color)',
              fontSize: 12.5,
              fontWeight: 500,
              padding: '5px 12px',
              cursor: holdMutating ? 'not-allowed' : 'pointer',
              opacity: holdMutating ? 0.7 : 1,
              flexShrink: 0,
              transition: 'opacity 0.15s ease',
            }}
          >
            {holdMutating ? <Loader2 size={12} className="animate-spin" /> : <Play size={11} fill="currentColor" />}
            {holdMutating ? 'Resuming...' : 'Resume'}
          </button>
        </div>
      )}

      {/* Table — Notion-style horizontal scroll container */}
      <div
        ref={tableContainerRef}
        data-table-container
        data-table-scroll-container
        style={{
          overflowX: 'auto',
          maxWidth: '100%',
          borderRadius: 8,
          border: '1px solid var(--table-border)',
          background: 'var(--card)',
        }}
        onMouseEnter={() => setTableHovered(true)}
        onMouseLeave={() => setTableHovered(false)}
      >
        <table data-problems-table style={{ width: '100%', minWidth: 1040 + topicColWidth + COLUMN_COUNT * 140, borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          {renderTableHead()}
          <tbody>
            {showSkeleton ? (
              Array.from({ length: 5 }).map((_, i) => (
                <SkeletonRow key={i} columns={COLUMN_COUNT} topicWidth={topicColWidth} />
              ))
            ) : sorted.length === 0 && !showNewRow ? null : activeTab === 'status' ? (
              renderByStatus()
            ) : activeTab === 'topic' ? (
              renderByTopic()
            ) : (
              renderRows(sorted)
            )}
            {showNewRow && (
              <NewRow
                onSave={handleNewProblemSave}
                onCancel={() => setShowNewRow(false)}
                columns={columns}
                topicWidth={topicColWidth}
              />
            )}
          </tbody>
        </table>

        {/* Notion style + New row bar — right below header when empty, or below last row */}
        {!showNewRow && (
          <div
            onClick={openNewRow}
            onMouseEnter={() => setNewRowHovered(true)}
            onMouseLeave={() => setNewRowHovered(false)}
            style={{
              position: 'sticky',
              left: 0,
              height: 44,
              padding: '0 12px',
              borderTop: !showSkeleton && sorted.length === 0 ? 'none' : '1px solid var(--table-border)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              color: newRowHovered ? 'var(--bottom-bar-hover-color)' : 'var(--bottom-bar-color)',
              transition: 'background 0.15s ease, color 0.15s ease',
              background: newRowHovered ? 'var(--bottom-bar-hover-bg)' : 'var(--bottom-bar-bg)',
              userSelect: 'none',
            }}
          >
            <span
              style={{
                fontSize: 16,
                lineHeight: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 16,
                transition: 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s ease',
                transform: newRowHovered ? 'scale(1.12)' : 'scale(1)',
                color: newRowHovered ? 'var(--foreground)' : 'inherit',
              }}
            >
              +
            </span>
            <span>New row</span>
          </div>
        )}
      </div>

      {/* Empty state outside the table container so it has no table border and centers cleanly */}
      {!showSkeleton && sorted.length === 0 && !showNewRow && (
        <EmptyState onImportClick={() => setShowImportModal(true)} />
      )}

      {/* CSV / Excel Import modal */}
      {showImportModal && (
        <ImportModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImportComplete={handleImportComplete}
        />
      )}

      {/* How Recall works modal */}
      <HowRecallWorksModal
        isOpen={howItWorksOpen}
        onClose={() => setHowItWorksOpen(false)}
      />

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 400,
              background: 'var(--popover)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: 20,
              boxShadow: '0 20px 40px rgba(0,0,0,0.8)',
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--foreground)', marginBottom: 8 }}>
              Delete {selectedIds.length} {selectedIds.length === 1 ? 'problem' : 'problems'}?
            </div>
            <div style={{ fontSize: 13, color: 'var(--muted-foreground)', lineHeight: 1.5, marginBottom: 20 }}>
              Are you sure you want to delete {selectedIds.length === 1 ? 'this problem' : `these ${selectedIds.length} selected problems`}? This action cannot be undone.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                onClick={() => setShowDeleteModal(false)}
                style={{
                  background: 'var(--secondary)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: '6px 14px',
                  color: 'var(--foreground)',
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleBulkDelete}
                style={{
                  background: '#ef4444',
                  border: 'none',
                  borderRadius: 6,
                  padding: '6px 14px',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Delete {selectedIds.length}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
