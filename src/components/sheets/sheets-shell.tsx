import { Sidebar } from '@/components/sidebar';
import { Providers } from '@/components/providers';
import { MobileNav } from '@/components/app/mobile-nav';
import { Navbar } from '@/components/landing/navbar';
import '@/app/mobile.css';

type SheetsShellProps = {
  authenticated: boolean;
  children: React.ReactNode;
};

/**
 * Dual-surface shell for /sheets and /sheets/[slug]:
 * - Authenticated users get Recall's full App Shell (Sidebar + MobileNav).
 * - Public visitors get Recall's clean public Navbar without auth walls.
 */
export function SheetsShell({ authenticated, children }: SheetsShellProps) {
  if (authenticated) {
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

  return (
    <Providers>
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--background)',
          color: 'var(--foreground)',
        }}
      >
        <Navbar />
        <main className="px-4 pb-16 pt-20 sm:px-8">{children}</main>
      </div>
    </Providers>
  );
}
