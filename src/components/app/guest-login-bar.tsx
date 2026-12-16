import Link from 'next/link';

type GuestLoginBarProps = {
  title: string;
  message: string;
  ctaLabel?: string;
  callbackUrl: string;
};

export function GuestLoginBar({
  title,
  message,
  ctaLabel = 'Login to continue →',
  callbackUrl,
}: GuestLoginBarProps) {
  const loginHref = `/auth/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;

  return (
    <div
      data-guest-login-bar
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        flexWrap: 'wrap',
        marginBottom: 18,
        padding: '11px 14px',
        borderRadius: 8,
        border: '1px solid rgba(247, 152, 30, 0.28)',
        background: 'rgba(247, 152, 30, 0.05)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: 11,
            fontWeight: 600,
            color: '#F7981E',
            background: 'rgba(247, 152, 30, 0.12)',
            border: '1px solid rgba(247, 152, 30, 0.28)',
            borderRadius: 5,
            padding: '2px 8px',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            aria-hidden
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: '#F7981E',
              flexShrink: 0,
            }}
          />
          Preview mode
        </span>

        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--foreground)' }}>
          {title}
        </span>

        <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
          — {message}
        </span>
      </div>

      <Link
        href={loginHref}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          height: 30,
          padding: '0 13px',
          borderRadius: 6,
          background: 'var(--new-problem-btn-bg)',
          color: 'var(--new-problem-btn-color)',
          fontSize: 12,
          fontWeight: 600,
          textDecoration: 'none',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {ctaLabel}
      </Link>
    </div>
  );
}
