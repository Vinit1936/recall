'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  LayoutGrid,
  CalendarDays,
  Settings,
  MessageSquare,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  LogIn,
  LogOut,
} from 'lucide-react';
import { SheetRoadmapIcon } from '@/components/ui/sheet-roadmap-icon';
import { FeedbackModal } from '@/components/feedback-modal';
import { HowRecallWorksModal } from '@/components/app/how-recall-works-modal';
import { ThemeToggle } from '@/components/theme-toggle';
import { GitHubStarButton } from '@/components/landing/github-star-button';
import { CreatorSupportCard } from '@/components/creator-support-card';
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
    icon: <LayoutGrid size={15} strokeWidth={1.65} />,
  },
  {
    label: 'Daily Revision',
    href: '/daily',
    icon: <CalendarDays size={15} strokeWidth={1.65} />,
  },
  {
    label: 'DSA Sheets',
    href: '/sheets',
    icon: <SheetRoadmapIcon size={15} strokeWidth={1.65} />,
  },
  {
    label: 'Settings',
    href: '/settings',
    icon: <Settings size={15} strokeWidth={1.65} />,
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
            const isActive =
              pathname === item.href ||
              (item.href === '/sheets' && pathname.startsWith('/sheets/'));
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
                              marginRight: 2,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: 16,
                              height: 16,
                              padding: dueCount < 10 ? 0 : '0 4px',
                              borderRadius: 9999,
                              background: 'rgba(239, 68, 68, 0.14)',
                              border: '1px solid rgba(239, 68, 68, 0.28)',
                              color: '#ef4444',
                              fontFamily: 'var(--font-geist-mono), monospace',
                              fontSize: 9.5,
                              fontWeight: 600,
                              fontVariantNumeric: 'tabular-nums',
                              letterSpacing: '-0.02em',
                              lineHeight: 1,
                              flexShrink: 0,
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
                    <HelpCircle size={15} strokeWidth={1.65} />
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
                    <MessageSquare size={15} strokeWidth={1.65} />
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
        </nav>

        {/* Creator Support Card + User + Sign out (expanded) & Compact rail actions (collapsed) */}
        <div className={`sidebar-footer ${userLabel ? 'sidebar-footer--has-user' : ''}`}>
          <div
            className="sidebar-footer-expanded"
            aria-hidden={collapsed || undefined}
          >
            <CreatorSupportCard
              variant="sidebar"
              tabIndex={collapsed ? -1 : undefined}
            />

            {userLabel ? (
              <div className="sidebar-footer-user" style={{ marginBottom: 10 }}>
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
            ) : (
              <div className="sidebar-footer-user" style={{ marginBottom: 10 }}>
                <Link
                  href={`/auth/login?callbackUrl=${encodeURIComponent(pathname || '/dashboard')}`}
                  tabIndex={collapsed ? -1 : undefined}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textDecoration: 'none',
                    width: '100%',
                    height: 32,
                    borderRadius: 7,
                    background: 'var(--new-problem-btn-bg)',
                    color: 'var(--new-problem-btn-color)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    transition: 'opacity 0.15s ease',
                  }}
                >
                  Login to continue →
                </Link>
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
                  <GitHubStarButton
                    variant="sidebar"
                    collapsed={collapsed}
                    hideTitle
                    tabIndex={!collapsed ? -1 : undefined}
                    style={{ width: '100%', height: 34 }}
                  />
                }
              />
              <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
                Star on GitHub
              </TooltipContent>
            </Tooltip>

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

            {userLabel ? (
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
            ) : (
              <Tooltip disabled={!collapsed}>
                <TooltipTrigger
                  delay={100}
                  render={
                    <Link
                      href={`/auth/login?callbackUrl=${encodeURIComponent(pathname || '/dashboard')}`}
                      data-sidebar-signin-collapsed
                      tabIndex={!collapsed ? -1 : undefined}
                      aria-label="Sign in"
                      className="sidebar-nav-item"
                    >
                      <span className="sidebar-nav-icon">
                        <LogIn size={16} />
                      </span>
                    </Link>
                  }
                />
                <TooltipContent side="right" sideOffset={16} className="sidebar-tooltip-popup">
                  Sign in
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
