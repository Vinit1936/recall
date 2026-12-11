'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  Settings,
  MessageSquare,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from 'lucide-react';
import { FeedbackModal } from '@/components/feedback-modal';
import { HowRecallWorksModal } from '@/components/app/how-recall-works-modal';
import { ThemeToggle } from '@/components/theme-toggle';
import { GitHubStarButton } from '@/components/landing/github-star-button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useDueSummary } from '@/hooks/use-due-summary';
import {
  markSidebarReady,
  syncSidebarCollapsed,
  toggleSidebarCollapsed,
  useSidebarCollapsed,
} from './sidebar-state';

const emptySubscribe = () => () => {};

const navItems = [
  {
    label: 'All Problems',
    href: '/dashboard',
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="1" width="6" height="6" rx="1" fill="currentColor" opacity="0.7" />
        <rect x="9" y="1" width="6" height="6" rx="1" fill="currentColor" opacity="0.7" />
        <rect x="1" y="9" width="6" height="6" rx="1" fill="currentColor" opacity="0.7" />
        <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" opacity="0.7" />
      </svg>
    ),
  },
  {
    label: 'Daily Revision',
    href: '/daily',
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="3" width="14" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
        <path d="M5 1v3M11 1v3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M1 7h14" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="8" cy="11" r="1.5" fill="currentColor" opacity="0.8" />
      </svg>
    ),
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: <Settings size={16} />,
  },
];

export type SidebarViewProps = {
  collapsed: boolean;
  pathname: string;
  dueCount: number;
  userLabel: string | null;
  shortcutHint: string | null;
  onToggle: () => void;
  onOpenHowItWorks: () => void;
  onOpenFeedback: () => void;
  onSignOut: () => void;
};

/** Presentational sidebar rail shared across expanded and collapsed states. */
export function SidebarView({
  collapsed,
  pathname,
  dueCount,
  userLabel,
  shortcutHint,
  onToggle,
  onOpenHowItWorks,
  onOpenFeedback,
  onSignOut,
}: SidebarViewProps) {
  return (
    <TooltipProvider delay={120}>
      <aside
        id="app-sidebar"
        data-sidebar
        data-collapsed={collapsed ? 'true' : 'false'}
        style={{
          width: 'var(--sidebar-width, 240px)',
          minWidth: 'var(--sidebar-width, 240px)',
          background: 'var(--sidebar-bg)',
          borderRight: '1px solid var(--sidebar-border)',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: '24px 12px',
          zIndex: 10,
          overflowX: 'hidden',
          overflowY: 'auto',
          scrollbarWidth: 'none',
          contain: 'layout style',
        }}
      >
        {/* Wordmark + Theme Toggle + Collapse/Expand Toggle */}
        <div className="sidebar-header">
          <Link
            href="/dashboard"
            className="sidebar-brand"
            aria-hidden={collapsed || undefined}
            tabIndex={collapsed ? -1 : undefined}
          >
            recall<span style={{ color: '#F7981E' }}>.</span>
          </Link>

          <div
            className="sidebar-header-theme"
            aria-hidden={collapsed || undefined}
          >
            <ThemeToggle
              variant="ghost"
              tabIndex={collapsed ? -1 : undefined}
            />
          </div>

          <Tooltip>
            <TooltipTrigger
              delay={250}
              render={
                <button
                  type="button"
                  data-sidebar-toggle
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-expanded={!collapsed}
                  aria-controls="app-sidebar"
                  onClick={onToggle}
                  className="sidebar-ghost-btn sidebar-toggle-btn"
                >
                  <span className="sidebar-toggle-icon-wrap" aria-hidden="true">
                    <PanelLeftClose
                      size={16}
                      strokeWidth={1.75}
                      className="sidebar-toggle-icon-collapse"
                    />
                    <PanelLeftOpen
                      size={16}
                      strokeWidth={1.75}
                      className="sidebar-toggle-icon-expand"
                    />
                  </span>
                </button>
              }
            />
            <TooltipContent
              side={collapsed ? 'right' : 'bottom'}
              sideOffset={collapsed ? 22 : 8}
              className="sidebar-tooltip-popup"
            >
              <span>{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>
              {shortcutHint && <kbd className="sidebar-tooltip-kbd">{shortcutHint}</kbd>}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Nav */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const isDaily = item.href === '/daily';
            const hasPendingDue = isDaily && dueCount > 0;
            const linkAriaLabel =
              isDaily && hasPendingDue
                ? `${item.label} (${dueCount} pending)`
                : item.label;

            return (
              <Tooltip key={item.href} disabled={!collapsed}>
                <TooltipTrigger
                  delay={100}
                  render={
                    <Link
                      href={item.href}
                      data-active={isActive ? 'true' : 'false'}
                      aria-label={linkAriaLabel}
                      className="sidebar-nav-item"
                    >
                      <span className="sidebar-nav-icon">
                        {item.icon}
                        {hasPendingDue && (
                          <span
                            data-daily-due-dot
                            aria-hidden="true"
                            className="sidebar-daily-dot"
                          />
                        )}
                      </span>

                      <span
                        className="sidebar-nav-content"
                        aria-hidden={collapsed || undefined}
                      >
                        <span>{item.label}</span>
                        {hasPendingDue && (
                          <span
                            data-daily-due-badge
                            style={{
                              marginLeft: 'auto',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontSize: 12,
                              fontWeight: 480,
                              fontVariantNumeric: 'tabular-nums',
                              letterSpacing: '-0.02em',
                              color: '#F7981E',
                              lineHeight: 1,
                            }}
                          >
                            {dueCount}
                          </span>
                        )}
                      </span>
                    </Link>
                  }
                />
                <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
                  <span>{item.label}</span>
                  {hasPendingDue && (
                    <span className="sidebar-tooltip-badge">
                      <span
                        aria-hidden="true"
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 9999,
                          background: '#ef4444',
                          display: 'inline-block',
                        }}
                      />
                      {dueCount}
                    </span>
                  )}
                </TooltipContent>
              </Tooltip>
            );
          })}

          {/* How Recall works modal trigger */}
          <Tooltip disabled={!collapsed}>
            <TooltipTrigger
              delay={100}
              render={
                <button
                  type="button"
                  onClick={onOpenHowItWorks}
                  aria-label="How it works"
                  className="sidebar-nav-item"
                >
                  <span className="sidebar-nav-icon">
                    <HelpCircle size={16} />
                  </span>
                  <span
                    className="sidebar-nav-content"
                    aria-hidden={collapsed || undefined}
                  >
                    <span>How it works</span>
                  </span>
                </button>
              }
            />
            <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
              How it works
            </TooltipContent>
          </Tooltip>

          {/* Minimal Feedback Nav Item */}
          <Tooltip disabled={!collapsed}>
            <TooltipTrigger
              delay={100}
              render={
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  aria-label="Feedback"
                  className="sidebar-nav-item"
                >
                  <span className="sidebar-nav-icon">
                    <MessageSquare size={16} />
                  </span>
                  <span
                    className="sidebar-nav-content"
                    aria-hidden={collapsed || undefined}
                  >
                    <span>Feedback</span>
                  </span>
                </button>
              }
            />
            <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
              Feedback
            </TooltipContent>
          </Tooltip>

          {/* Minimal GitHub Star Nav Item */}
          <Tooltip disabled={!collapsed}>
            <TooltipTrigger
              delay={100}
              render={
                <GitHubStarButton
                  variant="sidebar"
                  collapsed={collapsed}
                  hideTitle={collapsed}
                />
              }
            />
            <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
              Star on GitHub
            </TooltipContent>
          </Tooltip>
        </nav>

        {/* User + Sign out (expanded) & Compact Theme/Sign out rail actions (collapsed) */}
        <div className={`sidebar-footer ${userLabel ? 'sidebar-footer--has-user' : ''}`}>
          <div
            className="sidebar-footer-expanded"
            aria-hidden={collapsed || undefined}
          >
            {userLabel && (
              <div style={{ marginBottom: 10 }}>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginBottom: 6,
                  }}
                >
                  {userLabel}
                </div>
                <button
                  type="button"
                  tabIndex={collapsed ? -1 : undefined}
                  onClick={onSignOut}
                  className="sidebar-signout-btn"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>

          <div
            className="sidebar-footer-collapsed"
            aria-hidden={!collapsed || undefined}
          >
            <Tooltip disabled={!collapsed}>
              <TooltipTrigger
                delay={100}
                render={
                  <ThemeToggle
                    variant="ghost"
                    hideTitle
                    tabIndex={!collapsed ? -1 : undefined}
                    style={{ width: '100%', height: 34 }}
                  />
                }
              />
              <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
                Toggle theme
              </TooltipContent>
            </Tooltip>

            {userLabel && (
              <Tooltip disabled={!collapsed}>
                <TooltipTrigger
                  delay={100}
                  render={
                    <button
                      type="button"
                      data-sidebar-signout-collapsed
                      tabIndex={!collapsed ? -1 : undefined}
                      onClick={onSignOut}
                      aria-label={`Sign out (${userLabel})`}
                      className="sidebar-nav-item"
                    >
                      <span className="sidebar-nav-icon">
                        <LogOut size={16} />
                      </span>
                    </button>
                  }
                />
                <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
                  Sign out
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const { dueCount } = useDueSummary();
  const collapsed = useSidebarCollapsed();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const shortcutHint = mounted
    ? typeof navigator !== 'undefined' && /mac|iphone|ipad|ipod/i.test(navigator.platform)
      ? '⌘B'
      : 'Ctrl+B'
    : null;

  useEffect(() => {
    syncSidebarCollapsed();
    const frame = window.requestAnimationFrame(() => {
      markSidebarReady();
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        toggleSidebarCollapsed();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const userLabel = session?.user?.name || session?.user?.email || null;

  return (
    <>
      <SidebarView
        collapsed={collapsed}
        pathname={pathname}
        dueCount={dueCount}
        userLabel={userLabel}
        shortcutHint={shortcutHint}
        onToggle={() => toggleSidebarCollapsed()}
        onOpenHowItWorks={() => setHowItWorksOpen(true)}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onSignOut={() => signOut({ callbackUrl: '/' })}
      />

      {/* Modals */}
      <FeedbackModal isOpen={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      <HowRecallWorksModal isOpen={howItWorksOpen} onClose={() => setHowItWorksOpen(false)} />
    </>
  );
}
