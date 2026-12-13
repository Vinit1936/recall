import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CreatorSupportCard } from './creator-support-card';
import {
  CREATOR_POPUP_DISMISSED_KEY,
  CREATOR_POPUP_DISMISS_MS,
  CREATOR_POPUP_STARRED_KEY,
  shouldShowCreatorPopup,
} from './landing/creator-popup';
import { CREATOR_INFO } from '@/lib/creator';

describe('CreatorSupportCard', () => {
  it('renders popup with creator name and GitHub Star, X, and LinkedIn links', () => {
    const html = renderToStaticMarkup(
      <CreatorSupportCard variant="popup" starsOverride={42} onDismiss={vi.fn()} />
    );

    expect(html).toContain('data-creator-card="popup"');
    expect(html).toContain(CREATOR_INFO.name);
    expect(html).toContain(CREATOR_INFO.githubRepoUrl);
    expect(html).toContain(CREATOR_INFO.xUrl);
    expect(html).toContain(CREATOR_INFO.linkedinUrl);
    expect(html).toContain('Star');
    expect(html).toContain(`Follow ${CREATOR_INFO.name} on X`);
    expect(html).toContain(`Connect with ${CREATOR_INFO.name} on LinkedIn`);
    expect(html).toContain('42');
    expect(html).toContain('data-creator-card-dismiss');
  });

  it('renders sidebar and compact sidebar variants', () => {
    const sidebarHtml = renderToStaticMarkup(
      <CreatorSupportCard variant="sidebar" starsOverride={1200} onDismiss={vi.fn()} />
    );
    expect(sidebarHtml).toContain('data-creator-card="sidebar"');
    expect(sidebarHtml).toContain('1.2k');
    expect(sidebarHtml).toContain('Star');
    expect(sidebarHtml).toContain('data-sidebar-github');

    const compactHtml = renderToStaticMarkup(
      <CreatorSupportCard variant="sidebar" compact starsOverride={12} />
    );
    expect(compactHtml).toContain('data-creator-card="sidebar-compact"');
    expect(compactHtml).toContain(CREATOR_INFO.name);
    expect(compactHtml).toContain('12');
  });
});

describe('shouldShowCreatorPopup', () => {
  const makeStorage = (entries: Record<string, string>) => ({
    getItem: (key: string) => entries[key] ?? null,
  });

  it('returns true when no dismissal or star flag exists', () => {
    expect(shouldShowCreatorPopup(makeStorage({}), 1_000_000)).toBe(true);
    expect(shouldShowCreatorPopup(null, 1_000_000)).toBe(true);
  });

  it('stays hidden permanently once starred', () => {
    expect(
      shouldShowCreatorPopup(makeStorage({ [CREATOR_POPUP_STARRED_KEY]: 'true' }), 9_999_999_999)
    ).toBe(false);
  });

  it('stays hidden within the 30-day dismissal window and re-enables after', () => {
    const dismissedAt = 1_700_000_000_000;
    const storage = makeStorage({ [CREATOR_POPUP_DISMISSED_KEY]: String(dismissedAt) });

    expect(shouldShowCreatorPopup(storage, dismissedAt + CREATOR_POPUP_DISMISS_MS - 1)).toBe(false);
    expect(shouldShowCreatorPopup(storage, dismissedAt + CREATOR_POPUP_DISMISS_MS)).toBe(true);
  });

  it('falls back safely when storage throws', () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error('storage blocked');
      },
    };
    expect(shouldShowCreatorPopup(throwingStorage, 1_000)).toBe(true);
  });
});
