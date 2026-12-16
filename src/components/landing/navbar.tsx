'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { GitHubStarButton } from './github-star-button';
import { ThemeToggle } from '@/components/theme-toggle';

export function Navbar() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 768) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileMenuOpen]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    setMobileMenuOpen(false);
    if (isHome && href.startsWith('#')) {
      e.preventDefault();
      const targetId = href.substring(1);
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        if (typeof window !== 'undefined' && window.__lenis) {
          window.__lenis.scrollTo(targetEl, { offset: -60, duration: 1.2 });
        } else {
          const navOffset = 60;
          const elementPosition = targetEl.getBoundingClientRect().top;
          const offsetPosition = elementPosition + window.pageYOffset - navOffset;
          window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth',
          });
        }
        window.history.pushState(null, '', href);
      }
    }
  };

  const navItems = [
    { label: 'DSA Sheets', href: '/sheets', isRoute: true },
    { label: 'How it works', href: isHome ? '#how-it-works' : '/#how-it-works', isRoute: false },
    { label: 'Science', href: isHome ? '#science' : '/#science', isRoute: false },
    { label: 'FAQ', href: isHome ? '#faq' : '/#faq', isRoute: false },
  ];

  return (
    <motion.nav
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        background: 'var(--nav-bg)',
        backdropFilter: 'blur(16px) saturate(160%)',
        WebkitBackdropFilter: 'blur(16px) saturate(160%)',
        borderBottom: '1px solid var(--nav-border)',
        height: '52px',
        transition: 'background 0.2s ease, border-color 0.2s ease',
      }}
    >
      <div
        data-nav-container
        style={{
          maxWidth: 'clamp(1280px, 92vw, 1800px)',
          margin: '0 auto',
          padding: '0 40px',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Left — wordmark */}
        <Link
          data-nav-logo
          href="/dashboard"
          style={{
            textDecoration: 'none',
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: '15px',
            fontWeight: 500,
            color: 'var(--foreground)',
            letterSpacing: '-0.01em',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          recall<span style={{ color: '#ff6b00' }}>.</span>
        </Link>

        {/* Center — nav links */}
        <div data-nav-center style={{ display: 'flex', alignItems: 'center', gap: '36px' }}>
          {navItems.map(({ label, href, isRoute }) =>
            isRoute ? (
              <Link
                key={label}
                href={href}
                style={{
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '13px',
                  color: pathname?.startsWith('/sheets')
                    ? 'var(--foreground)'
                    : 'var(--landing-nav-link)',
                  fontWeight: pathname?.startsWith('/sheets') ? 500 : 400,
                  letterSpacing: '0.02em',
                  textDecoration: 'none',
                  transition: 'color 0.12s ease',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </Link>
            ) : (
              <a
                key={label}
                href={href}
                onClick={(e) => handleNavClick(e, href)}
                style={{
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '13px',
                  color: 'var(--landing-nav-link)',
                  letterSpacing: '0.02em',
                  textDecoration: 'none',
                  transition: 'color 0.12s ease',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--landing-nav-link-hover)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--landing-nav-link)')}
              >
                {label}
              </a>
            )
          )}
        </div>

        {/* Right — How to use + GitHub + ThemeToggle + Sign in + Mobile menu */}
        <div data-nav-right style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          <a
            data-nav-howtouse
            href="https://youtu.be/EF25DZDJ6gw"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="How to use Recall (Video Demo)"
            title="How to use Recall"
            style={{
              border: '1px solid var(--landing-btn-border)',
              background: 'var(--landing-btn-bg)',
              color: 'var(--landing-btn-color)',
              fontSize: '12px',
              fontWeight: 500,
              height: '32px',
              padding: '0 12px',
              borderRadius: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              textDecoration: 'none',
              fontFamily: 'var(--font-geist-sans), sans-serif',
              transition: 'border-color 0.12s ease, color 0.12s ease, background 0.12s ease',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--landing-btn-hover-border)';
              e.currentTarget.style.color = 'var(--landing-btn-hover-color)';
              e.currentTarget.style.background = 'var(--landing-btn-hover-bg)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--landing-btn-border)';
              e.currentTarget.style.color = 'var(--landing-btn-color)';
              e.currentTarget.style.background = 'var(--landing-btn-bg)';
            }}
          >
            {/* YouTube logo */}
            <svg
              width="16"
              height="11"
              viewBox="0 0 16 11"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M15.666 1.72a2.003 2.003 0 0 0-1.409-1.418C12.928 0 8 0 8 0S3.072 0 1.743.302A2.003 2.003 0 0 0 .334 1.72C0 3.058 0 5.5 0 5.5s0 2.441.334 3.78a2.003 2.003 0 0 0 1.41 1.418C3.072 11 8 11 8 11s4.928 0 6.257-.302a2.003 2.003 0 0 0 1.41-1.419C16 7.942 16 5.5 16 5.5s0-2.441-.334-3.78z"
                fill="#FF0000"
              />
              <path d="M6.4 7.857 10.514 5.5 6.4 3.143v4.714z" fill="#fff" />
            </svg>
            <span className="nav-howtouse-label">How to use</span>
          </a>

          <GitHubStarButton />

          <ThemeToggle variant="nav" />

          <Link
            data-nav-signin
            href="/auth/login"
            style={{
              border: '1px solid var(--landing-btn-border)',
              background: 'transparent',
              color: 'var(--landing-btn-color)',
              fontSize: '12px',
              height: '32px',
              padding: '0 16px',
              borderRadius: '8px',
              display: 'inline-flex',
              alignItems: 'center',
              textDecoration: 'none',
              fontFamily: 'var(--font-geist-sans), sans-serif',
              transition: 'border-color 0.12s ease, color 0.12s ease',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--landing-btn-hover-border)';
              e.currentTarget.style.color = 'var(--landing-btn-hover-color)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--landing-btn-border)';
              e.currentTarget.style.color = 'var(--landing-btn-color)';
            }}
          >
            Sign in
          </Link>

          <button
            type="button"
            data-nav-mobile-menu
            className="nav-mobile-menu-btn"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            style={{
              border: '1px solid var(--landing-btn-border)',
              background: 'var(--landing-btn-bg)',
              color: 'var(--foreground)',
              borderRadius: '8px',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {mobileMenuOpen ? <X size={15} /> : <Menu size={15} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="nav-mobile-drawer"
            style={{
              position: 'fixed',
              top: '52px',
              left: 0,
              right: 0,
              background: 'var(--bg)',
              borderBottom: '1px solid var(--border)',
              padding: '12px 20px 18px',
              flexDirection: 'column',
              gap: '4px',
              boxShadow: '0 16px 36px rgba(0, 0, 0, 0.24)',
              zIndex: 99,
            }}
          >
            {navItems.map(({ label, href, isRoute }) =>
              isRoute ? (
                <Link
                  key={label}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: '44px',
                    padding: '0 4px',
                    fontFamily: 'var(--font-geist-sans), sans-serif',
                    fontSize: '15px',
                    fontWeight: 500,
                    color: 'var(--text-primary)',
                    textDecoration: 'none',
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <span>{label}</span>
                  <span style={{ color: '#ff6b00', fontSize: '13px' }}>→</span>
                </Link>
              ) : (
                <a
                  key={label}
                  href={href}
                  onClick={(e) => handleNavClick(e, href)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: '44px',
                    padding: '0 4px',
                    fontFamily: 'var(--font-geist-sans), sans-serif',
                    fontSize: '15px',
                    fontWeight: 400,
                    color: 'var(--text-secondary)',
                    textDecoration: 'none',
                    borderBottom: '1px solid var(--border-subtle)',
                  }}
                >
                  <span>{label}</span>
                </a>
              )
            )}

            <a
              href="https://youtu.be/EF25DZDJ6gw"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                minHeight: '44px',
                padding: '0 4px',
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '14px',
                color: 'var(--text-secondary)',
                textDecoration: 'none',
              }}
            >
              <span>How to use (Video demo)</span>
              <span style={{ fontSize: '12px' }}>↗</span>
            </a>

            <Link
              href="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              style={{
                marginTop: '8px',
                height: '42px',
                borderRadius: '8px',
                background: 'var(--text-primary)',
                color: 'var(--bg)',
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '14px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
              }}
            >
              Open dashboard →
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .nav-mobile-menu-btn {
          display: none;
        }
        .nav-mobile-drawer {
          display: none;
        }
        @media (max-width: 768px) {
          .nav-mobile-drawer {
            display: flex;
          }
        }
      `}</style>
    </motion.nav>
  );
}
