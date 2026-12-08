'use client';

import { useRef, useState, useLayoutEffect, useEffect } from 'react';
import { PlatformLogo } from '@/lib/platforms/logos';
import { Bookmark } from 'lucide-react';

export type TabKey =
  | 'all'
  | 'bookmarked'
  | 'due'
  | 'status'
  | 'topic'
  | 'LEETCODE'
  | 'CODEFORCES'
  | 'CODECHEF'
  | 'GFG'
  | 'HACKERRANK';

type TabBarProps = {
  activeTab: TabKey;
  onChange: (tab: TabKey) => void;
};

const TABS: { key: TabKey; label: string; isSmallIcon?: boolean; platform?: string; size?: number; padding?: number }[] = [
  { key: 'all', label: 'All Problems' },
  { key: 'due', label: 'Due Today' },
  { key: 'status', label: 'By Status' },
  { key: 'topic', label: 'By Topic' },
  { key: 'LEETCODE', label: 'LeetCode', platform: 'LEETCODE', size: 18, padding: 0 },
  { key: 'CODEFORCES', label: 'Codeforces', platform: 'CODEFORCES', size: 18, padding: 0 },
  { key: 'CODECHEF', label: 'CodeChef', platform: 'CODECHEF', size: 18, padding: 0 },
  { key: 'GFG', label: 'GeeksForGeeks', platform: 'GFG', size: 18, padding: 0 },
  { key: 'HACKERRANK', label: 'HackerRank', platform: 'HACKERRANK', size: 18, padding: 0 },
  { key: 'bookmarked', label: 'Bookmarked', isSmallIcon: true },
];

export function TabBar({ activeTab, onChange }: TabBarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measureIndicator = () => {
    const activeEl = tabRefs.current[activeTab];
    const containerEl = containerRef.current;
    if (!activeEl || !containerEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    measureIndicator();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    window.addEventListener('resize', measureIndicator);
    return () => window.removeEventListener('resize', measureIndicator);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  return (
    <div data-tab-bar-wrapper style={{ position: 'relative' }}>
      <div
        ref={containerRef}
        data-table-tabs
        data-tab-bar
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          borderBottom: '1px solid var(--daily-card-border)',
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollbarWidth: 'none',
        }}
      >
      {TABS.map((tab) => {
        const isActive = tab.key === activeTab;
        const isPlatformTab = !!tab.platform;
        const isSmallIcon = !!tab.isSmallIcon;
        const defaultOpacity = isPlatformTab && !isActive ? 0.72 : 1;

        if (isSmallIcon) {
          return (
            <button
              key={tab.key}
              ref={(el) => { tabRefs.current[tab.key] = el; }}
              data-tab-item
              data-active={isActive ? 'true' : 'false'}
              onClick={() => onChange(tab.key)}
              title="Bookmarked problems"
              style={{
                background: 'none',
                border: 'none',
                boxShadow: !indicator.ready && isActive ? 'inset 0 -2px 0 var(--foreground)' : 'none',
                color: isActive ? 'var(--foreground)' : 'var(--text-subtle)',
                cursor: 'pointer',
                fontSize: 14,
                padding: '8px 10px',
                marginLeft: 2,
                marginRight: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.15s ease, transform 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.color = 'var(--foreground)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.color = 'var(--text-subtle)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <Bookmark size={15} fill={isActive ? 'currentColor' : 'none'} style={{ transition: 'transform 0.15s ease' }} />
            </button>
          );
        }

        return (
          <button
            key={tab.key}
            ref={(el) => { tabRefs.current[tab.key] = el; }}
            data-tab-item
            data-active={isActive ? 'true' : 'false'}
            {...(isPlatformTab ? { 'data-platform-filter-icons': 'true' } : {})}
            onClick={() => onChange(tab.key)}
            title={tab.label}
            style={{
              background: 'none',
              border: 'none',
              boxShadow: !indicator.ready && isActive ? 'inset 0 -2px 0 var(--foreground)' : 'none',
              color: isActive ? 'var(--foreground)' : 'var(--text-subtle)',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: isActive ? 500 : 400,
              padding: isPlatformTab ? '8px 12px' : '8px 16px',
              marginLeft: 2,
              marginRight: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              whiteSpace: 'nowrap',
              transition: 'color 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
              opacity: defaultOpacity,
            }}
            onMouseEnter={(e) => {
              if (isPlatformTab && !isActive) e.currentTarget.style.opacity = '1';
              if (!isActive) e.currentTarget.style.color = 'var(--foreground)';
              if (isPlatformTab) e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={(e) => {
              if (isPlatformTab && !isActive) e.currentTarget.style.opacity = '0.72';
              if (!isActive) e.currentTarget.style.color = 'var(--text-subtle)';
              if (isPlatformTab) e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            {isPlatformTab ? (
              <PlatformLogo platform={tab.platform!} size={tab.size ?? 18} padding={tab.padding} />
            ) : (
              <span>{tab.label}</span>
            )}
          </button>
        );
      })}
      {indicator.ready && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            height: 2,
            width: indicator.width,
            transform: `translateX(${indicator.left}px)`,
            background: 'var(--foreground)',
            borderRadius: '2px 2px 0 0',
            pointerEvents: 'none',
            transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), width 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      )}
    </div>
    </div>
  );
}
