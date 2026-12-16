import Link from 'next/link';

type GuestLoginBarProps = {
  message: string;
  ctaLabel?: string;
  callbackUrl: string;
};

export function GuestLoginBar({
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
        gap: 12,
        flexWrap: 'wrap',
        marginBottom: 16,
        padding: '10px 14px',
        borderRadius: 8,
        border: '1px solid var(--table-border)',
        background: 'var(--daily-header-bg)',
      }}
    >
      <span style={{ fontSize: 12.5, color: 'var(--text-dim)', lineHeight: 1.4 }}>
        {message}
      </span>

      <Link
        href={loginHref}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          height: 28,
          padding: '0 12px',
          borderRadius: 6,
          background: 'var(--new-problem-btn-bg)',
          color: 'var(--new-problem-btn-color)',
          fontSize: 12,
          fontWeight: 600,
          textDecoration: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {ctaLabel}
      </Link>
    </div>
  );
}
