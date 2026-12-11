'use client';

import { useState, useRef, useEffect, KeyboardEvent } from 'react';
import { TopLevelPortal, DifficultyPickerCell, TopicPickerCell, getDifficultyStyle } from './columns';
import { PlatformLogo } from '@/lib/platforms/logos';
import { Pill } from '@/components/ui/pill';
import { Pencil, Search, X, Loader2 } from 'lucide-react';

type NewRowProps = {
  onSave: (data: {
    platform: string;
    problemNumber: number;
    title: string;
    difficulty: string;
    topic: string;
    url: string;
    code?: string;
    notes?: string;
    customFields?: Record<string, string>;
    dateSolved: string;
  }) => Promise<void>;
  onCancel: () => void;
  columns: any[];
};

type AutoFillData = {
  title: string;
  difficulty: string;
  topic: string;
  url: string;
  problemNumber?: number;
  code?: string;
} | null;

const PLATFORMS = [
  { value: 'LEETCODE',   label: 'LeetCode' },
  { value: 'CODEFORCES', label: 'Codeforces' },
  { value: 'GFG',        label: 'GeeksForGeeks' },
  { value: 'HACKERRANK', label: 'HackerRank' },
  { value: 'CODECHEF',   label: 'CodeChef' },
];

function getSavedDefaultPlatform(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem('recall_default_platform');
    if (saved && PLATFORMS.some((p) => p.value === saved)) {
      return saved;
    }
  } catch {}
  return null;
}

// ---------------------------------------------------------------------------
// Floating notes / text cell
// ---------------------------------------------------------------------------
function NewRowFloatingCell({
  value,
  placeholder,
  maxWidth = 180,
  autoOpen = false,
  onChange,
  onSaveRow,
  onCancelRow,
}: {
  value: string;
  placeholder: string;
  maxWidth?: number;
  autoOpen?: boolean;
  onChange: (val: string) => void;
  onSaveRow: () => void;
  onCancelRow: () => void;
}) {
  const [editing, setEditing] = useState(autoOpen);
  const [hovered, setHovered] = useState(false);
  const [localVal, setLocalVal] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setLocalVal(value); }, [value]);
  useEffect(() => { if (autoOpen) setEditing(true); }, [autoOpen]);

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
        onChange(localVal);
        setEditing(false);
      }
    };
    const timer = setTimeout(() => document.addEventListener('mousedown', handleClickOutside), 10);
    return () => { clearTimeout(timer); document.removeEventListener('mousedown', handleClickOutside); };
  }, [editing, localVal, onChange]);

  const handleInput = () => {
    if (textareaRef.current) {
      const el = textareaRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); onChange(localVal); setEditing(false); onSaveRow();
    } else if (e.key === 'Escape') {
      e.preventDefault(); setEditing(false);
    }
  };

  const displayText = localVal.trim();
  const truncated = displayText.length > 40 ? displayText.slice(0, 40) + '…' : displayText;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <div
        onClick={() => setEditing(true)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        title={displayText || undefined}
        style={{
          fontSize: 13, color: displayText ? 'var(--text-muted)' : 'var(--text-faint)', cursor: 'text',
          minHeight: 26, padding: '3px 6px', borderRadius: 4,
          background: hovered ? 'var(--table-inline-edit-hover)' : 'transparent',
          transition: 'background 0.15s ease',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          width: '100%', boxSizing: 'border-box',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, maxWidth: maxWidth - 24 }}>
          {truncated || placeholder}
        </span>
        {hovered && <Pencil size={12} style={{ color: 'var(--text-faint)', flexShrink: 0, marginLeft: 4 }} />}
      </div>
      {editing && (
        <div
          ref={containerRef}
          style={{
            position: 'absolute', top: -4, left: -4,
            width: 'max(100% + 8px, 240px)', zIndex: 100,
            background: 'var(--popover)', border: '1px solid var(--popover-border)',
            borderRadius: 6, padding: '8px 10px',
            boxShadow: 'var(--shadow-modal)',
          }}
        >
          <textarea
            ref={textareaRef}
            value={localVal}
            onChange={(e) => { setLocalVal(e.target.value); onChange(e.target.value); handleInput(); }}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder={placeholder}
            style={{
              width: '100%', background: 'transparent', border: 'none', outline: 'none',
              color: 'var(--text-strong)', fontSize: 13, fontFamily: 'inherit', lineHeight: '1.4',
              resize: 'none', overflow: 'hidden', padding: 0, margin: 0,
              display: 'block', boxSizing: 'border-box', caretColor: 'var(--text-strong)',
            }}
          />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main NewRow component
// ---------------------------------------------------------------------------
export function NewRow({ onSave, onCancel, columns }: NewRowProps) {
  const [platform, setPlatform] = useState<string | null>(() => getSavedDefaultPlatform());
  const [platformOpen, setPlatformOpen] = useState<boolean>(() => !getSavedDefaultPlatform());

  // Shared autofill / pickers state
  const [autoFill, setAutoFill] = useState<AutoFillData>(null);
  const [difficulty, setDifficulty] = useState('');
  const [topic, setTopic] = useState('');
  const [notes, setNotes] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [flash, setFlash] = useState(false);
  const [openNotesFloating, setOpenNotesFloating] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // LeetCode-specific
  const [problemNumber, setProblemNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [lcUrl, setLcUrl] = useState('');
  const [lcSuggestions, setLcSuggestions] = useState<NonNullable<AutoFillData>[]>([]);
  const [lcActiveIdx, setLcActiveIdx] = useState(0);

  // Other platforms: simple URL + Title inputs
  const [otherUrl, setOtherUrl] = useState('');
  const [otherTitle, setOtherTitle] = useState('');

  const numRef = useRef<HTMLInputElement>(null);
  const lcInputWrapRef = useRef<HTMLDivElement>(null);
  const lcUrlRef = useRef<HTMLInputElement>(null);
  const otherUrlRef = useRef<HTMLInputElement>(null);
  const otherTitleRef = useRef<HTMLInputElement>(null);
  const platformBtnRef = useRef<HTMLButtonElement>(null);

  const isLeetCode = platform === 'LEETCODE';
  const isCodeforces = platform === 'CODEFORCES';
  const isCodeChef = platform === 'CODECHEF';
  const isGFG = platform === 'GFG';
  const isHackerRank = platform === 'HACKERRANK';
  const isAutoSupported = isLeetCode || isCodeforces || isCodeChef || isGFG || isHackerRank;
  const isOther = platform && !isAutoSupported;

  // For other platforms, difficulty/topic pickers are always visible once platform is picked
  const otherReady = !!isOther;

  useEffect(() => {
    if (!platform) return;
    if (isAutoSupported) setTimeout(() => numRef.current?.focus(), 20);
    else setTimeout(() => otherUrlRef.current?.focus(), 20);
  }, [platform, isAutoSupported]);

  // Global Escape key listener (captures Esc from anywhere)
  useEffect(() => {
    const handleGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    document.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [onCancel]);

  // Global Click Outside listener (cancels draft if clicking anywhere outside NewRow or its portals)
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const elements = document.querySelectorAll('[data-new-row="true"], [data-portal="true"]');
      let isInside = false;
      elements.forEach((el) => {
        if (el.contains(e.target as Node)) isInside = true;
      });
      if (!isInside) {
        onCancel();
      }
    };
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 100);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onCancel]);

  // Live LeetCode title/# suggestions
  useEffect(() => {
    const q = problemNumber.trim();
    if (!isLeetCode || autoFill || q.length < 2 || q.startsWith('http') || q.includes('leetcode.com')) {
      setLcSuggestions([]);
      setLcActiveIdx(0);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/resolve/leetcode?q=${encodeURIComponent(q)}`);
        if (!res.ok || cancelled) return;
        const json = await res.json();
        if (!cancelled && Array.isArray(json.results)) {
          setLcSuggestions(json.results);
          setLcActiveIdx(0);
        }
      } catch {}
    }, 140);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [problemNumber, isLeetCode, autoFill]);

  const executeAutoSave = async (autoData: AutoFillData, queryCode: string) => {
    if (!autoData || !platform) return;
    setSaving(true);
    setError('');
    try {
      await onSave({
        platform,
        problemNumber: autoData.problemNumber ?? (isLeetCode ? (parseInt(queryCode, 10) || 0) : 0),
        code: autoData.code ?? (isCodeforces || isCodeChef || isGFG || isHackerRank ? queryCode.trim().toUpperCase() : undefined),
        title: autoData.title,
        difficulty: (autoData.difficulty || 'EASY').toUpperCase(),
        topic: autoData.topic === 'General' ? '' : autoData.topic,
        url: autoData.url,
        notes: undefined,
        customFields: {},
        dateSolved: new Date().toISOString(),
      });
    } catch (e: any) {
      setError(e.message ?? 'Failed to save problem');
      setSaving(false);
    }
  };

  const selectAndSaveResolved = async (resolved: NonNullable<AutoFillData>, queryCode: string) => {
    setAutoFill(resolved);
    setDifficulty(resolved.difficulty);
    setTopic(resolved.topic === 'General' ? '' : resolved.topic);
    setNotFound(false);
    setLcSuggestions([]);
    await executeAutoSave(resolved, queryCode);
  };

  // ── Auto-supported platforms: number/code/title/URL → resolve & save ─────
  const triggerResolve = async () => {
    if (loading || saving) return;
    const query = problemNumber.trim();
    if (!query) return;

    // Direct LeetCode URL paste in the main input
    if (isLeetCode && (query.includes('leetcode.com/problems/') || query.startsWith('http'))) {
      setLoading(true); setNotFound(false); setAutoFill(null); setError('');
      try {
        await handleLcUrl(query);
      } finally {
        setLoading(false);
      }
      return;
    }

    // LeetCode title search (non-numeric)
    if (isLeetCode && !/^\d+$/.test(query)) {
      if (lcSuggestions.length > 0) {
        const picked = lcSuggestions[Math.min(lcActiveIdx, lcSuggestions.length - 1)];
        await selectAndSaveResolved(picked, String(picked.problemNumber || query));
        return;
      }
      setLoading(true); setNotFound(false); setAutoFill(null); setError('');
      try {
        const res = await fetch(`/api/resolve/leetcode?q=${encodeURIComponent(query)}`);
        const json = await res.json();
        if (Array.isArray(json.results) && json.results.length > 0) {
          const first = json.results[0];
          await selectAndSaveResolved(first, String(first.problemNumber || query));
        } else {
          setNotFound(true);
          setTimeout(() => lcUrlRef.current?.focus(), 20);
        }
      } catch {
        setNotFound(true);
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true); setNotFound(false); setAutoFill(null); setError('');
    try {
      const endpoint = isLeetCode
        ? `/api/resolve/leetcode?id=${encodeURIComponent(query)}`
        : isCodeforces
          ? `/api/resolve/codeforces?id=${encodeURIComponent(query)}`
          : isCodeChef
            ? `/api/resolve/codechef?id=${encodeURIComponent(query)}`
            : isGFG
              ? `/api/resolve/gfg?id=${encodeURIComponent(query)}`
              : `/api/resolve/hackerrank?id=${encodeURIComponent(query)}`;
      const res = await fetch(endpoint);
      const json = await res.json();
      if (json.found) {
        await selectAndSaveResolved(json.data, query);
      } else {
        // For LeetCode, if not found in indexed dataset, try live lookup before showing URL fallback
        if (isLeetCode && /^\d+$/.test(query)) {
          try {
            const liveRes = await fetch('/api/leetcode/lookup', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query }),
            });
            const liveJson = await liveRes.json();
            if (!liveJson.error && liveJson.title) {
              await selectAndSaveResolved(liveJson, String(liveJson.problemNumber || query));
              return;
            }
          } catch {}
        }
        setNotFound(true);
        setTimeout(() => lcUrlRef.current?.focus(), 20);
      }
    } catch { setNotFound(true); }
    finally { setLoading(false); }
  };

  const handleNumberKey = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { onCancel(); return; }
    if (lcSuggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setLcActiveIdx((i) => (i + 1) % lcSuggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setLcActiveIdx((i) => (i - 1 + lcSuggestions.length) % lcSuggestions.length);
        return;
      }
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      await triggerResolve();
    }
  };

  // ── LeetCode / Codeforces URL fallback ────────────────────────────────
  const handleLcUrl = async (url: string) => {
    setLcUrl(url);
    if (saving) return;
    if (isLeetCode) {
      const match = url.match(/leetcode\.com\/problems\/([^/?#]+)/);
      if (!match) return;
      try {
        const res = await fetch('/api/leetcode/lookup', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ titleSlug: match[1] }),
        });
        const json = await res.json();
        if (!json.error) {
          await selectAndSaveResolved(json, json.problemNumber ? String(json.problemNumber) : match[1]);
        }
      } catch {}
    } else if (isCodeforces) {
      const match = url.match(/(?:problemset\/problem|contest)\/(\d+)\/(?:problem\/)?([A-Za-z0-9]+)/);
      if (!match) return;
      const cfCode = `${match[1]}${match[2]}`;
      try {
        const res = await fetch(`/api/resolve/codeforces?id=${encodeURIComponent(cfCode)}`);
        const json = await res.json();
        if (json.found) {
          await selectAndSaveResolved(json.data, cfCode);
        }
      } catch {}
    } else if (isCodeChef) {
      const match = url.match(/codechef\.com\/(?:[^/]+\/)?problems\/([A-Za-z0-9]+)/);
      if (!match) return;
      const ccCode = match[1];
      try {
        const res = await fetch(`/api/resolve/codechef?id=${encodeURIComponent(ccCode)}`);
        const json = await res.json();
        if (json.found) {
          await selectAndSaveResolved(json.data, ccCode);
        }
      } catch {}
    } else if (isGFG) {
      try {
        const res = await fetch(`/api/resolve/gfg?id=${encodeURIComponent(url)}`);
        const json = await res.json();
        if (json.found) {
          await selectAndSaveResolved(json.data, url);
        }
      } catch {}
    } else if (isHackerRank) {
      try {
        const res = await fetch(`/api/resolve/hackerrank?id=${encodeURIComponent(url)}`);
        const json = await res.json();
        if (json.found) {
          await selectAndSaveResolved(json.data, url);
        }
      } catch {}
    }
  };

  // ── Save ────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!platform) return;
    if (isAutoSupported && !autoFill) return;
    if (isOther && (!otherTitle || !otherUrl)) {
      setError('Title and URL are required.');
      return;
    }
    if (isOther && !difficulty) {
      setError('Please select a difficulty.');
      return;
    }
    setSaving(true); setError('');
    try {
      if (isAutoSupported && autoFill) {
        await onSave({
          platform,
          problemNumber: autoFill.problemNumber ?? (isLeetCode ? (parseInt(problemNumber, 10) || 0) : 0),
          code: autoFill.code ?? (isCodeforces || isCodeChef || isGFG || isHackerRank ? problemNumber.trim().toUpperCase() : undefined),
          title: autoFill.title,
          difficulty: difficulty || autoFill.difficulty,
          topic: topic || (autoFill.topic === 'General' ? '' : autoFill.topic),
          url: autoFill.url,
          notes: notes || undefined,
          customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
          dateSolved: new Date().toISOString(),
        });
      } else if (isOther) {
        await onSave({
          platform,
          problemNumber: 0,
          title: otherTitle,
          difficulty,
          topic,
          url: otherUrl,
          notes: notes || undefined,
          customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
          dateSolved: new Date().toISOString(),
        });
      }
    } catch (e: any) {
      setError(e.message ?? 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const cellBg = flash ? 'rgba(74, 222, 128, 0.05)' : 'transparent';
  const resetState = () => {
    setPlatform(null); setPlatformOpen(true);
    setAutoFill(null); setNotFound(false);
    setLcUrl(''); setProblemNumber(''); setLcSuggestions([]);
    setOtherUrl(''); setOtherTitle('');
    setDifficulty(''); setTopic('');
    setError('');
  };

  return (
    <>
      <tr data-new-row="true" style={{
        background: 'var(--new-row-bg)',
        borderBottom: 'none',
        borderLeft: '1px solid var(--new-row-border-left)',
        height: 44,
        outline: 'none',
      }}>
        {/* Checkbox */}
        <td data-cell="checkbox" style={{ width: 36, textAlign: 'center', padding: '0 4px' }} />

        {/* Platform logo / selector */}
        <td data-cell="platform" style={{ width: 40, textAlign: 'center', padding: '0 4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {platform ? (
              <button
                type="button"
                onClick={resetState}
                data-platform-btn
                title="Change platform"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <PlatformLogo platform={platform} />
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <button
                  ref={platformBtnRef}
                  type="button"
                  onClick={() => setPlatformOpen((o) => !o)}
                  data-platform-select-btn
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 22,
                    height: 22,
                    background: 'var(--platform-btn-bg)',
                    borderRadius: 4,
                    border: '1px solid var(--platform-btn-border)',
                    cursor: 'pointer',
                    color: 'var(--text-dim)',
                    fontSize: 14,
                    lineHeight: 1,
                    padding: 0,
                    transition: 'border-color 0.15s ease, color 0.15s ease, background 0.15s ease, transform 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--muted-foreground)';
                    e.currentTarget.style.color = 'var(--foreground)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--platform-btn-border)';
                    e.currentTarget.style.color = 'var(--text-dim)';
                  }}
                  title="Select platform"
                >
                  +
                </button>
                {platformOpen && (
                  <TopLevelPortal anchorRef={platformBtnRef} onClose={() => setPlatformOpen(false)} width={165}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {PLATFORMS.map((p) => (
                        <button
                          key={p.value}
                          onClick={() => { setPlatform(p.value); setPlatformOpen(false); }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            width: '100%',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '6px 8px',
                            borderRadius: 4,
                            color: 'var(--text-normal)',
                            fontSize: 13,
                            textAlign: 'left',
                            transition: 'background 0.12s ease, color 0.12s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--dropdown-item-hover-bg)';
                            e.currentTarget.style.color = 'var(--text-strong)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.color = 'var(--text-normal)';
                          }}
                        >
                          <PlatformLogo platform={p.value} size={20} />
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </TopLevelPortal>
                )}
              </div>
            )}
          </div>
        </td>

        {/* Title / number area */}
        <td data-cell="problem" style={{ width: 340, padding: '0 16px', transition: 'background 0.4s', background: cellBg }}>
          {!platform ? (
            <span style={{ fontSize: 13, color: 'var(--text-faint)' }}>← Select a platform</span>
          ) : isAutoSupported ? (
            !autoFill ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                <div
                  ref={lcInputWrapRef}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    flex: 1,
                    background: 'var(--input-bg)',
                    border: '1px solid var(--new-row-input-border)',
                    borderRadius: 6,
                    padding: '0 8px',
                    height: 30,
                    transition: 'border-color 0.15s',
                  }}
                >
                  <input
                    ref={numRef}
                    value={problemNumber}
                    onChange={(e) => setProblemNumber(e.target.value)}
                    onKeyDown={handleNumberKey}
                    placeholder={
                      isLeetCode
                        ? 'Problem # or title (e.g. 1, Two Sum)...'
                        : isCodeforces
                          ? 'Problem code (e.g. 4A)...'
                          : isCodeChef
                            ? 'Problem code (e.g. FLOW001)...'
                            : isGFG
                              ? 'Paste GFG problem URL...'
                              : 'Paste HackerRank URL...'
                    }
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-strong)',
                      fontFamily: 'var(--font-geist-mono), monospace',
                      fontSize: 13,
                      outline: 'none',
                      width: '100%',
                      padding: 0,
                      caretColor: 'var(--text-strong)',
                    }}
                  />
                  {isLeetCode && lcSuggestions.length > 0 && (
                    <TopLevelPortal
                      anchorRef={lcInputWrapRef}
                      onClose={() => setLcSuggestions([])}
                      width={340}
                      minHeight={60}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {lcSuggestions.map((item, idx) => {
                          const diffStyle = getDifficultyStyle(item.difficulty);
                          const isActive = idx === lcActiveIdx;
                          return (
                            <button
                              key={`${item.problemNumber}-${item.title}`}
                              type="button"
                              onMouseEnter={() => setLcActiveIdx(idx)}
                              onClick={() => selectAndSaveResolved(item, String(item.problemNumber || problemNumber))}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                width: '100%',
                                padding: '6px 8px',
                                borderRadius: 5,
                                border: 'none',
                                background: isActive ? 'var(--dropdown-item-hover-bg)' : 'transparent',
                                color: 'var(--text-strong)',
                                cursor: 'pointer',
                                textAlign: 'left',
                                fontSize: 12.5,
                              }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                                <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 11.5, color: 'var(--text-muted)', flexShrink: 0 }}>
                                  #{item.problemNumber}
                                </span>
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {item.title}
                                </span>
                              </span>
                              <span style={{ flexShrink: 0, fontSize: 10 }}>
                                <Pill bg={diffStyle.bg} text={diffStyle.text} border={diffStyle.border}>
                                  {item.difficulty.charAt(0) + item.difficulty.slice(1).toLowerCase()}
                                </Pill>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </TopLevelPortal>
                  )}
                  {loading ? (
                    <span style={{ color: 'var(--text-dim)', display: 'inline-flex', alignItems: 'center', marginLeft: 4 }}>
                      <Loader2 size={13} className="animate-spin" />
                    </span>
                  ) : problemNumber.trim() ? (
                    <button
                      type="button"
                      onClick={triggerResolve}
                      data-new-row-submit
                      title="Search & Add Problem"
                      style={{
                        background: 'var(--new-row-submit-bg)',
                        border: '1px solid var(--new-row-submit-border)',
                        borderRadius: 4,
                        color: 'var(--success)',
                        cursor: 'pointer',
                        padding: '3px 6px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginLeft: 4,
                        flexShrink: 0,
                        transition: 'background 0.15s',
                      }}
                    >
                      <Search size={12} strokeWidth={2.5} />
                    </button>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={onCancel}
                  data-new-row-cancel
                  title="Cancel"
                  style={{
                    background: 'var(--new-row-cancel-bg)',
                    border: '1px solid var(--new-row-cancel-border)',
                    borderRadius: 6,
                    color: 'var(--new-row-cancel-color)',
                    cursor: 'pointer',
                    width: 30,
                    height: 30,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    transition: 'color 0.15s, background 0.15s',
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
                {(() => {
                  const isLeetCodeOrCF = platform === 'LEETCODE' || platform === 'CODEFORCES';
                  const isUrl = problemNumber.startsWith('http') || problemNumber.startsWith('www.');
                  const codeDisplay = isLeetCodeOrCF
                    ? (autoFill.code || (typeof autoFill.problemNumber === 'number' && autoFill.problemNumber > 0 ? String(autoFill.problemNumber) : (!isUrl ? problemNumber : null)))
                    : null;
                  return codeDisplay ? (
                    <span style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 13, color: 'var(--text-muted)', flexShrink: 0 }}>
                      {codeDisplay}
                    </span>
                  ) : null;
                })()}
                <a
                  href={autoFill.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 14, color: 'var(--text-strong)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'none' }}
                  onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                  onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
                >
                  {autoFill.title}
                </a>
              </div>
            )
          ) : (
            // Other platforms — title shown as hyperlink if URL is set
            otherTitle && otherUrl ? (
              <a
                href={otherUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 14, color: 'var(--text-strong)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'none', display: 'block' }}
                onMouseEnter={(e) => (e.currentTarget.style.textDecoration = 'underline')}
                onMouseLeave={(e) => (e.currentTarget.style.textDecoration = 'none')}
              >
                {otherTitle}
              </a>
            ) : (
              <span style={{ fontSize: 13, color: 'var(--text-faint)' }}>Fill in URL and title below...</span>
            )
          )}
        </td>

        {/* Difficulty */}
        <td data-cell="difficulty" style={{ width: 115, padding: '0 12px', transition: 'background 0.4s', background: cellBg, position: 'relative' }}>
          {(autoFill || otherReady) && (
            <DifficultyPickerCell
              difficulty={difficulty || (autoFill?.difficulty ?? '')}
              onSave={(d) => setDifficulty(d)}
            />
          )}
        </td>

        {/* Topic */}
        <td data-cell="topic" style={{ width: 185, padding: '0 12px', transition: 'background 0.4s', background: cellBg, position: 'relative' }}>
          {(autoFill || otherReady) && (
            <TopicPickerCell
              topic={topic || (autoFill?.topic === 'General' ? '' : (autoFill?.topic ?? ''))}
              onSave={(t) => setTopic(t)}
            />
          )}
        </td>

        {/* Status */}
        <td style={{ width: 140, padding: '0 12px', color: 'var(--text-subtle)', fontSize: 13, fontFamily: 'var(--font-geist-mono), monospace' }}>—</td>
        {/* Star */}
        <td data-col="star" style={{ width: 44, textAlign: 'center' }} />
        {/* Next Revision */}
        <td data-col="next-revision" style={{ width: 140, padding: '0 12px', color: 'var(--text-subtle)', fontSize: 13, fontFamily: 'var(--font-geist-mono), monospace' }}>—</td>

        {/* Notes */}
        <td data-col="notes" style={{ width: 190, padding: '0 12px', position: 'relative' }}>
          {(autoFill || otherReady) && (
            <NewRowFloatingCell
              value={notes}
              placeholder="Notes (optional)"
              maxWidth={190}
              autoOpen={openNotesFloating}
              onChange={(val) => setNotes(val)}
              onSaveRow={handleSave}
              onCancelRow={onCancel}
            />
          )}
        </td>

        {/* Custom columns */}
        {columns.map((col) => (
          <td key={col.id} data-col="custom" style={{ width: 140, padding: '0 8px', position: 'relative' }}>
            {(autoFill || otherReady) && (
              <NewRowFloatingCell
                value={customFields[col.name] ?? ''}
                placeholder={col.name}
                maxWidth={140}
                onChange={(val) => setCustomFields((prev) => ({ ...prev, [col.name]: val }))}
                onSaveRow={handleSave}
                onCancelRow={onCancel}
              />
            )}
          </td>
        ))}

        <td data-col="custom" style={{ width: 100 }} />
      </tr>

      {/* ── LeetCode / Codeforces: number/code not found → URL fallback ── */}
      {isAutoSupported && notFound && (
        <tr data-new-row="true" style={{ background: 'var(--new-row-bg)', borderBottom: '1px solid var(--table-border)', borderLeft: '1px solid var(--new-row-border-left)' }}>
          <td colSpan={9 + columns.length} style={{ padding: '8px 68px' }}>
            <div style={{ marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                Problem &quot;{problemNumber}&quot; not found in dataset. Paste the URL to continue, or press Esc to cancel.
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                ref={lcUrlRef}
                value={lcUrl}
                onChange={(e) => handleLcUrl(e.target.value)}
                placeholder={
                  isLeetCode
                    ? 'https://leetcode.com/problems/...'
                    : isCodeforces
                      ? 'https://codeforces.com/problemset/problem/...'
                      : isCodeChef
                        ? 'https://www.codechef.com/problems/...'
                        : isGFG
                          ? 'https://www.geeksforgeeks.org/problems/...'
                          : 'https://www.hackerrank.com/challenges/...'
                }
                onKeyDown={(e) => e.key === 'Escape' && onCancel()}
                style={{
                  background: 'none', border: 'none', color: 'var(--text-strong)',
                  fontFamily: 'var(--font-geist-mono), monospace',
                  fontSize: 12, padding: 0, outline: 'none', width: 380, caretColor: 'var(--text-strong)',
                }}
              />
              {lcUrl.trim() && (
                <button
                  type="button"
                  onClick={() => handleLcUrl(lcUrl)}
                  style={{
                    background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 4,
                    color: 'var(--success)', cursor: 'pointer', padding: '2px 8px',
                    display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600,
                  }}
                >
                  <Search size={12} />
                  <span>Fetch</span>
                </button>
              )}
            </div>
          </td>
        </tr>
      )}

      {/* ── Other platforms: URL + Title inputs ── */}
      {isOther && (
        <tr data-new-row="true" style={{ background: 'var(--new-row-bg)', borderBottom: '1px solid var(--table-border)', borderLeft: '1px solid var(--new-row-border-left)' }}>
          <td colSpan={9 + columns.length} style={{ padding: '8px 68px' }}>
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 10, color: 'var(--text-subtle)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>URL</span>
                <input
                  ref={otherUrlRef}
                  value={otherUrl}
                  onChange={(e) => setOtherUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') { onCancel(); return; }
                    if (e.key === 'Tab') { e.preventDefault(); otherTitleRef.current?.focus(); }
                    if (e.key === 'Enter') { otherTitleRef.current?.focus(); }
                  }}
                  placeholder={`${PLATFORMS.find(p => p.value === platform)?.label} problem URL...`}
                  style={{
                    background: 'none', border: 'none', color: 'var(--text-strong)',
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: 12, padding: 0, outline: 'none', width: 300, caretColor: 'var(--text-strong)',
                  }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 10, color: 'var(--text-subtle)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>Title</span>
                <input
                  ref={otherTitleRef}
                  value={otherTitle}
                  onChange={(e) => setOtherTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') { onCancel(); return; }
                    if (e.key === 'Enter') handleSave();
                  }}
                  placeholder="Problem title..."
                  style={{
                    background: 'none', border: 'none', color: 'var(--text-strong)',
                    fontFamily: 'inherit', fontSize: 13, padding: 0,
                    outline: 'none', width: 220, caretColor: 'var(--text-strong)',
                  }}
                />
              </div>
              <button
                type="button"
                onClick={handleSave}
                style={{
                  background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 4,
                  color: 'var(--success)', cursor: 'pointer', padding: '4px 10px',
                  display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 500,
                  alignSelf: 'flex-end', marginBottom: 2,
                }}
              >
                Save
              </button>
            </div>
            {error && <div style={{ fontSize: 12, color: 'var(--error)', marginTop: 6 }}>{error}</div>}
          </td>
        </tr>
      )}

      {/* ── Save / cancel hint ── */}
      {(autoFill || (isOther && (otherTitle || otherUrl))) && (
        <tr data-new-row="true" style={{ background: 'var(--new-row-bg)', borderBottom: '1px solid var(--table-border)', borderLeft: '1px solid var(--new-row-border-left)' }}>
          <td colSpan={9 + columns.length} style={{ padding: '4px 68px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 11, color: 'var(--text-faint)' }}>
                <span className="hidden md:inline">Press <kbd style={{ background: 'var(--kbd-bg)', border: '1px solid var(--kbd-border)', borderRadius: 3, padding: '1px 5px', fontSize: 10, color: 'var(--kbd-color)' }}>Enter</kbd> to save &nbsp;
                <kbd style={{ background: 'var(--kbd-bg)', border: '1px solid var(--kbd-border)', borderRadius: 3, padding: '1px 5px', fontSize: 10, color: 'var(--kbd-color)' }}>Esc</kbd> to cancel</span>
                {saving && <span style={{ color: 'var(--text-strong)', marginLeft: 8 }}>saving...</span>}
                {error && !isOther && <span style={{ color: 'var(--error)', marginLeft: 8 }}>{error}</span>}
              </span>
              <div className="inline-flex md:hidden items-center gap-6">
                <button
                  type="button"
                  onClick={handleSave}
                  style={{
                    background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 4,
                    color: 'var(--success)', cursor: 'pointer', padding: '2px 8px',
                    fontSize: 11, fontWeight: 600,
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  style={{
                    background: 'none', border: 'none', color: 'var(--text-dim)',
                    cursor: 'pointer', padding: '2px 6px', fontSize: 11,
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
