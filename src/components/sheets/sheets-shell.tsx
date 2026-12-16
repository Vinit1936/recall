import { Sidebar } from '@/components/sidebar';
import { Providers } from '@/components/providers';
import { MobileNav } from '@/components/app/mobile-nav';
import '@/app/mobile.css';

type SheetsShellProps = {
  authenticated: boolean;
  children: React.ReactNode;
};

/**
 * Shared App Shell for /sheets and /sheets/[slug] so both signed-in users
 * and guests share consistent Sidebar + MobileNav navigation across the app.
 */
export function SheetsShell({ children }: SheetsShellProps) {
  return (
    <Providers>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar />
        <main
          data-main-content
          style={{
            marginLeft: 'var(--sidebar-width, 240px)',
            flex: 1,
            minWidth: 0,
            minHeight: '100vh',
            background: 'var(--background)',
            color: 'var(--foreground)',
            padding: '32px 40px',
            overflowY: 'auto',
          }}
        >
          {children}
        </main>
        <MobileNav />
      </div>
    </Providers>
  );
}
