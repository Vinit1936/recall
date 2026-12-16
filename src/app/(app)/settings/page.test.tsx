import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/dynamic', () => ({
  default: () => () => null,
}));

vi.mock('next-auth/react', () => ({
  useSession: () => ({
    data: { user: { name: 'Vinit Patil', email: 'vinit@example.com' } },
    update: vi.fn(),
  }),
  signOut: vi.fn(),
}));

vi.mock('swr', () => ({
  default: () => ({
    data: {
      user: { id: 'u1', name: 'Vinit Patil', email: 'vinit@example.com' },
      isAdmin: false,
    },
    mutate: vi.fn(),
  }),
}));

vi.mock('@/components/theme-provider', () => ({
  useTheme: () => ({
    resolvedTheme: 'dark',
    setTheme: vi.fn(),
  }),
}));

vi.mock('@/lib/sound', () => ({
  useSoundMuted: () => false,
  setSoundMuted: vi.fn(),
}));

vi.mock('@/hooks/use-revision-hold', () => ({
  useRevisionHold: () => ({
    activeHold: null,
    pausedDays: 0,
    mutating: false,
    startHold: vi.fn(),
    resumeHold: vi.fn(),
  }),
}));

import SettingsPage from './page';

describe('SettingsPage', () => {
  it('renders Preferences without the removed Daily goal control', () => {
    const html = renderToStaticMarkup(<SettingsPage />);

    expect(html).toContain('Default platform');
    expect(html).toContain('Theme');
    expect(html).toContain('Sounds');
    expect(html).toContain('Revision hold');
    expect(html).toContain('Import &amp; backup');

    expect(html).not.toContain('Daily goal');
    expect(html).not.toContain('data-daily-target-grid');
  });
});
