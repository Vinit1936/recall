'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import useSWR from 'swr';
import { signOut, useSession } from 'next-auth/react';
import { format } from 'date-fns';
import {
  Check,
  ChevronDown,
  Download,
  Loader2,
  LogOut,
  Moon,
  Pause,
  Play,
  Shield,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PlatformLogo } from '@/lib/platforms/logos';
import { useTheme } from '@/components/theme-provider';
import { useRevisionHold } from '@/hooks/use-revision-hold';
import { isAdminEmail } from '@/lib/admin';
import { setSoundMuted, useSoundMuted } from '@/lib/sound';
import { fetcher } from '@/lib/fetcher';
import { toast } from '@/components/ui/toast';
import '@/components/settings/settings.css';

const ImportModal = dynamic(
  () => import('@/components/import-modal').then((m) => ({ default: m.ImportModal })),
  { ssr: false }
);

const PLATFORMS = [
  { id: 'LEETCODE', label: 'LeetCode' },
  { id: 'CODEFORCES', label: 'Codeforces' },
  { id: 'GFG', label: 'GeeksforGeeks' },
  { id: 'HACKERRANK', label: 'HackerRank' },
  { id: 'CODECHEF', label: 'CodeChef' },
] as const;

const emptySubscribe = () => () => {};

function subscribeStorage(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener('recall:pref-change', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('recall:pref-change', callback);
  };
}

function readLocalPref(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

type SettingsResponse = {
  user?: {
    id: string;
    name: string | null;
    email: string | null;
  };
  isAdmin?: boolean;
};

export default function SettingsPage() {
  const { data: session, status: sessionStatus, update: updateSession } = useSession();
  const isAuthenticated = Boolean(session?.user);
  const isGuest = sessionStatus === 'unauthenticated' || (sessionStatus !== 'loading' && !session?.user);
  const { resolvedTheme, setTheme } = useTheme();
  const soundMuted = useSoundMuted();
  const { activeHold, pausedDays, mutating: holdMutating, startHold, resumeHold } = useRevisionHold();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const { data: settingsData, mutate: mutateSettings } = useSWR<SettingsResponse>(
    isAuthenticated ? '/api/settings' : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30_000 }
  );

  const resolvedName = settingsData?.user?.name ?? session?.user?.name ?? '';
  const email = settingsData?.user?.email ?? session?.user?.email ?? '';

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const defaultPlatform = useSyncExternalStore(
    subscribeStorage,
    () => (mounted ? readLocalPref('recall_default_platform', 'LEETCODE') : 'LEETCODE'),
    () => 'LEETCODE'
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentName = nameDraft ?? resolvedName;
  const isNameDirty = nameDraft !== null && nameDraft.trim() !== resolvedName.trim();

  useEffect(() => {
    if (!dropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [dropdownOpen]);

  const handleSaveName = async () => {
    const trimmed = currentName.trim();
    if (!trimmed || !isNameDirty) return;
    setSavingName(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) throw new Error('Failed to update profile');
      const json = await res.json();
      setNameDraft(null);
      await mutateSettings(
        (curr) => ({
          ...curr,
          user: json.user ?? { ...(curr?.user ?? { id: '', email }), name: trimmed },
        }),
        { revalidate: false }
      );
      await updateSession();
      toast.success('Profile updated');
    } catch {
      toast.error('Could not save display name');
    } finally {
      setSavingName(false);
    }
  };

  const handlePlatformSelect = (id: string) => {
    try {
      localStorage.setItem('recall_default_platform', id);
      window.dispatchEvent(new Event('recall:pref-change'));
    } catch {}
    setDropdownOpen(false);
  };

  const promptSettingsLogin = () => {
    toast.info('Login to continue', {
      id: 'settings-guest-login',
      description: 'Sign in to manage revision holds and import or export data.',
      action: {
        label: 'Login →',
        onClick: () => {
          window.location.href = '/auth/login?callbackUrl=%2Fsettings';
        },
      },
    });
  };

  const handleToggleHold = async () => {
    if (isGuest) {
      promptSettingsLogin();
      return;
    }
    try {
      if (activeHold) {
        const res = await resumeHold();
        toast.success(
          res.daysShifted > 0
            ? `Resumed — shifted ${res.problemsUpdated} ${res.problemsUpdated === 1 ? 'problem' : 'problems'} by ${res.daysShifted}d`
            : 'Revisions resumed'
        );
      } else {
        await startHold();
        toast.info('Revisions on hold', { description: 'Due dates and streak are frozen' });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update revision hold');
    }
  };

  const selectedPlatform = PLATFORMS.find((p) => p.id === defaultPlatform) ?? PLATFORMS[0];
  const initial = (resolvedName || email || 'U').charAt(0).toUpperCase();
  const isDark = mounted ? resolvedTheme === 'dark' : true;
  const isAdmin =
    Boolean(settingsData?.isAdmin) || isAdminEmail(email) || isAdminEmail(session?.user?.email);

  return (
    <div data-settings-container className="settings-page">
      <div data-settings-header className="settings-header">
        <div>
          <h1 className="settings-title">Settings</h1>
          <p className="settings-subtitle">Profile, preferences, and data.</p>
        </div>

        {isAdmin && (
          <Link href="/admin" data-admin-nav-btn className="settings-action-btn tactile-btn">
            <Shield size={13} strokeWidth={1.7} />
            <span>Admin</span>
          </Link>
        )}
      </div>

      <div data-settings-cards className="settings-sections">
        {/* Account */}
        <section>
          <h2 className="settings-section-label">Account</h2>
          <div data-settings-card className="settings-card">
            {isGuest ? (
              <div className="settings-row">
                <div className="settings-row-info">
                  <div className="settings-row-title">Not signed in</div>
                  <div className="settings-row-desc">
                    Login to save your profile, manage revision holds, and export your problem history.
                  </div>
                </div>
                <div className="settings-row-control">
                  <Link
                    href="/auth/login?callbackUrl=%2Fsettings"
                    className="settings-action-btn tactile-primary-btn"
                    style={{
                      background: 'var(--new-problem-btn-bg)',
                      borderColor: 'var(--new-problem-btn-border)',
                      color: 'var(--new-problem-btn-color)',
                      fontWeight: 600,
                    }}
                  >
                    Login to continue →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="settings-row">
                <div className="settings-profile-head">
                  <div data-settings-avatar className="settings-avatar">
                    {initial}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="settings-row-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {resolvedName || 'Your account'}
                    </div>
                    <div className="settings-row-desc" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {email || 'Loading email...'}
                    </div>
                  </div>
                </div>

                <div data-display-name-row className="settings-row-control">
                  <input
                    type="text"
                    value={currentName}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveName();
                    }}
                    placeholder="Display name"
                    aria-label="Display name"
                    className="settings-name-input tactile-input"
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    disabled={savingName || !isNameDirty || !currentName.trim()}
                    className="settings-action-btn tactile-btn"
                  >
                    {savingName ? <Loader2 size={13} className="animate-spin" /> : 'Save'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Preferences */}
        <section>
          <h2 className="settings-section-label">Preferences</h2>
          <div data-settings-card className="settings-card">
            <div className="settings-row">
              <div className="settings-row-info">
                <div className="settings-row-title">Default platform</div>
                <div className="settings-row-desc">Pre-selected when adding a new problem.</div>
              </div>
              <div className="settings-row-control">
                <div ref={dropdownRef} className="settings-dropdown-wrap">
                  <button
                    data-platform-trigger
                    type="button"
                    onClick={() => setDropdownOpen((o) => !o)}
                    className="settings-dropdown-trigger tactile-btn"
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <PlatformLogo platform={selectedPlatform.id} size={16} padding={1} />
                      <span>{selectedPlatform.label}</span>
                    </span>
                    <ChevronDown
                      size={14}
                      style={{
                        color: 'var(--text-muted)',
                        transform: dropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.15s ease',
                      }}
                    />
                  </button>

                  {dropdownOpen && (
                    <div data-dropdown-popover="true" className="settings-dropdown-menu">
                      {PLATFORMS.map((plat) => {
                        const isSelected = plat.id === defaultPlatform;
                        return (
                          <button
                            key={plat.id}
                            type="button"
                            data-selected={isSelected ? 'true' : 'false'}
                            onClick={() => handlePlatformSelect(plat.id)}
                            className="settings-dropdown-item"
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                              <PlatformLogo platform={plat.id} size={16} padding={1} />
                              <span>{plat.label}</span>
                            </span>
                            {isSelected && <Check size={13} style={{ color: 'var(--text-strong)' }} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-row-info">
                <div className="settings-row-title">Theme</div>
                <div className="settings-row-desc">Choose light or dark appearance.</div>
              </div>
              <div className="settings-row-control">
                <div data-theme-segmented className="settings-seg-group">
                  <button
                    type="button"
                    data-active={!isDark ? 'true' : 'false'}
                    onClick={() => setTheme('light')}
                    className="settings-seg-btn"
                  >
                    <Sun size={13} strokeWidth={1.7} />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    data-active={isDark ? 'true' : 'false'}
                    onClick={() => setTheme('dark')}
                    className="settings-seg-btn"
                  >
                    <Moon size={13} strokeWidth={1.7} />
                    <span>Dark</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-row-info">
                <div className="settings-row-title">Sounds</div>
                <div className="settings-row-desc">Audio cues for actions and toasts.</div>
              </div>
              <div className="settings-row-control">
                <div className="settings-seg-group">
                  <button
                    type="button"
                    data-active={!soundMuted ? 'true' : 'false'}
                    onClick={() => setSoundMuted(false)}
                    className="settings-seg-btn"
                  >
                    <Volume2 size={13} strokeWidth={1.7} />
                    <span>On</span>
                  </button>
                  <button
                    type="button"
                    data-active={soundMuted ? 'true' : 'false'}
                    onClick={() => setSoundMuted(true)}
                    className="settings-seg-btn"
                  >
                    <VolumeX size={13} strokeWidth={1.7} />
                    <span>Mute</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="settings-row">
              <div className="settings-row-info">
                <div className="settings-row-title">
                  <span>Revision hold</span>
                  {activeHold && (
                    <span
                      style={{
                        fontFamily: 'var(--font-geist-mono), monospace',
                        fontSize: 10.5,
                        color: '#fb923c',
                        background: 'rgba(251, 146, 60, 0.14)',
                        border: '1px solid rgba(251, 146, 60, 0.28)',
                        borderRadius: 5,
                        padding: '1px 6px',
                      }}
                    >
                      Paused
                    </span>
                  )}
                </div>
                <div className="settings-row-desc">
                  {activeHold
                    ? `Since ${format(new Date(activeHold.startedAt), 'MMM d')} (${pausedDays === 0 ? 'today' : `${pausedDays}d`}).`
                    : 'Freeze due dates and protect your streak.'}
                </div>
              </div>
              <div className="settings-row-control">
                <button
                  type="button"
                  data-settings-hold-btn
                  onClick={handleToggleHold}
                  disabled={holdMutating}
                  className={`settings-action-btn ${activeHold ? 'tactile-primary-btn' : 'tactile-btn'}`}
                >
                  {holdMutating ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : activeHold ? (
                    <Play size={12} fill="currentColor" />
                  ) : (
                    <Pause size={12} />
                  )}
                  <span>{activeHold ? 'Resume' : 'Hold'}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Data */}
        <section>
          <h2 className="settings-section-label">Data</h2>
          <div data-settings-card className="settings-card">
            <div className="settings-row">
              <div className="settings-row-info">
                <div className="settings-row-title">Import & backup</div>
                <div className="settings-row-desc">Import from CSV/Excel or download a JSON backup.</div>
              </div>
              <div className="settings-row-control">
                  <button
                    data-import-btn
                    type="button"
                    onClick={() => (isGuest ? promptSettingsLogin() : setShowImportModal(true))}
                    className="settings-action-btn tactile-btn"
                  >
                    <Upload size={13} strokeWidth={1.7} />
                    <span>Import</span>
                  </button>
                  <button
                    data-export-btn
                    type="button"
                    onClick={() => {
                      if (isGuest) {
                        promptSettingsLogin();
                        return;
                      }
                      window.location.href = '/api/export';
                    }}
                    className="settings-action-btn tactile-btn"
                  >
                  <Download size={13} strokeWidth={1.7} />
                  <span>Export</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile-only Sign out (desktop already has Sign out in Sidebar) */}
        {!isGuest && (
          <button
            data-sign-out-btn
            type="button"
            onClick={() => signOut({ callbackUrl: '/' })}
            className="settings-action-btn tactile-btn settings-mobile-signout"
          >
            <LogOut size={13} strokeWidth={1.7} />
            <span>Sign out</span>
          </button>
        )}
      </div>

      {showImportModal && (
        <ImportModal
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImportComplete={(res) => {
            toast.success(
              `Imported ${res.imported} problems`,
              res.skipped > 0 ? { description: `${res.skipped} skipped` } : undefined
            );
          }}
        />
      )}
    </div>
  );
}
