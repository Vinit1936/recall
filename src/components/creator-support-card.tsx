'use client';

import type { CSSProperties } from 'react';
import { X } from 'lucide-react';
import { formatStars, useGitHubStars } from '@/hooks/use-github-stars';
import { CREATOR_INFO } from '@/lib/creator';
import './creator-support-card.css';

function RecallMark({ isSidebar }: { isSidebar: boolean }) {
  return (
    <span
      style={{
        fontFamily: 'var(--font-geist-mono), monospace',
        fontSize: isSidebar ? 13 : 14.5,
        fontWeight: 600,
        lineHeight: 1,
        color: 'var(--text-strong)',
        letterSpacing: '-0.02em',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      recall<span style={{ color: '#F7981E' }}>.</span>
    </span>
  );
}

export function GitHubMark({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
      <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
    </svg>
  );
}

export function XMark({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function LinkedInMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
      <path
        d="M22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451c.979 0 1.778-.773 1.778-1.729V1.73C24 .774 23.205 0 22.222 0h.003z"
        fill="#0A66C2"
      />
      <path
        d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export type CreatorSupportCardProps = {
  variant: 'popup' | 'sidebar';
  compact?: boolean;
  starsOverride?: number;
  tabIndex?: number;
  onDismiss?: () => void;
  onStarClick?: () => void;
  className?: string;
  style?: CSSProperties;
};

/** Sleek Option A creator support card shared between the landing popup and the app sidebar. */
export function CreatorSupportCard({
  variant,
  compact = false,
  starsOverride,
  tabIndex,
  onDismiss,
  onStarClick,
  className,
  style,
}: CreatorSupportCardProps) {
  const fetchedStars = useGitHubStars();
  const stars = starsOverride ?? fetchedStars;
  const isSidebar = variant === 'sidebar';

  if (isSidebar && compact) {
    return (
      <div
        data-creator-card="sidebar-compact"
        className={`creator-card-compact ${className ?? ''}`.trim()}
        style={style}
      >
        <span className="creator-card-compact-name" title={`Built by ${CREATOR_INFO.name}`}>
          <span>{CREATOR_INFO.name}</span>
        </span>

        <div className="creator-card-compact-actions">
          <a
            data-sidebar-github
            href={CREATOR_INFO.githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={tabIndex}
            aria-label={`Star Recall on GitHub (${stars} stars)`}
            title={`Star Recall on GitHub (${stars} stars)`}
            onClick={onStarClick}
            className="creator-card-icon-pill"
          >
            <GitHubMark size={12} />
            <span className="creator-card-compact-count">
              <span style={{ color: '#eab308', fontSize: 9 }}>★</span>
              {formatStars(stars)}
            </span>
          </a>

          <a
            href={CREATOR_INFO.xUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={tabIndex}
            aria-label={`Follow ${CREATOR_INFO.name} on X`}
            title={`Follow ${CREATOR_INFO.name} on X`}
            className="creator-card-icon-pill"
          >
            <XMark size={12} />
          </a>

          <a
            href={CREATOR_INFO.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={tabIndex}
            aria-label={`Connect with ${CREATOR_INFO.name} on LinkedIn`}
            title={`Connect with ${CREATOR_INFO.name} on LinkedIn`}
            className="creator-card-icon-pill"
          >
            <LinkedInMark size={13} />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      data-creator-card={variant}
      className={`creator-card creator-card--${variant} ${className ?? ''}`.trim()}
      style={style}
    >
      {/* Top row: minimal warm amber mark + creator byline + subtle close */}
      <div className="creator-card-header">
        <div className="creator-card-brand">
          <RecallMark isSidebar={isSidebar} />
          <span className="creator-card-byline">
            by <strong>{CREATOR_INFO.name}</strong>
          </span>
        </div>

        {onDismiss && (
          <button
            type="button"
            data-creator-card-dismiss
            tabIndex={tabIndex}
            onClick={onDismiss}
            aria-label={isSidebar ? 'Minimize creator card' : 'Dismiss'}
            title={isSidebar ? 'Minimize' : 'Dismiss'}
            className="creator-card-close"
          >
            <X size={isSidebar ? 14 : 15} />
          </button>
        )}
      </div>

      {/* Headline + clean copy */}
      <div className="creator-card-body">
        <div className="creator-card-headline">Liking Recall so far?</div>
        <p className="creator-card-desc">
          {isSidebar
            ? 'Star the repo & follow along.'
            : 'Star the repo and follow along on X and LinkedIn for new features and updates.'}
        </p>
      </div>

      {/* Single clean action row: [X] [LinkedIn] [Golden Star CTA] */}
      <div className="creator-card-action-row">
        <a
          data-creator-x
          href={CREATOR_INFO.xUrl}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={tabIndex}
          aria-label={`Follow ${CREATOR_INFO.name} on X`}
          title={`Follow ${CREATOR_INFO.name} on X`}
          className="creator-card-social-btn"
        >
          <XMark size={isSidebar ? 13 : 15} />
        </a>

        <a
          data-creator-linkedin
          href={CREATOR_INFO.linkedinUrl}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={tabIndex}
          aria-label={`Connect with ${CREATOR_INFO.name} on LinkedIn`}
          title={`Connect with ${CREATOR_INFO.name} on LinkedIn`}
          className="creator-card-social-btn"
        >
          <LinkedInMark size={isSidebar ? 14 : 17} />
        </a>

        <a
          data-sidebar-github={isSidebar ? true : undefined}
          data-creator-star
          href={CREATOR_INFO.githubRepoUrl}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={tabIndex}
          aria-label={`Star Recall on GitHub (${stars} stars)`}
          onClick={onStarClick}
          className="creator-card-star-btn"
        >
          <GitHubMark size={isSidebar ? 14 : 16} />
          <span>Star</span>
          <span className="creator-card-star-count">{formatStars(stars)}</span>
        </a>
      </div>
    </div>
  );
}
