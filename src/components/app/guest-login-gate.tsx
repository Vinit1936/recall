import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

type GuestLoginGateProps = {
  title: string;
  description: string;
  callbackUrl: string;
};

export function GuestLoginGate({ title, description, callbackUrl }: GuestLoginGateProps) {
  const loginHref = `/auth/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;

  return (
    <div
      data-guest-login-gate
      style={{
        marginTop: 24,
        borderRadius: 12,
        border: '1px solid var(--table-border)',
        background: 'var(--daily-card-bg)',
        padding: '44px 28px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontFamily: 'var(--font-geist-mono), monospace',
          fontSize: 15,
          fontWeight: 600,
          color: 'var(--text-strong)',
          letterSpacing: '-0.02em',
          marginBottom: 14,
        }}
      >
        recall<span style={{ color: '#ff6b00' }}>.</span>
      </div>

      <h2
        style={{
          margin: 0,
          marginBottom: 8,
          fontSize: 18,
          fontWeight: 600,
          letterSpacing: '-0.02em',
          color: 'var(--text-strong)',
        }}
      >
        {title}
      </h2>

      <p
        style={{
          margin: 0,
          marginBottom: 24,
          maxWidth: 420,
          fontSize: 13.5,
          lineHeight: 1.6,
          color: 'var(--text-muted)',
        }}
      >
        {description}
      </p>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Link
          href={loginHref}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            height: 38,
            padding: '0 20px',
            borderRadius: 8,
            background: 'var(--new-problem-btn-bg)',
            color: 'var(--new-problem-btn-color)',
            fontSize: 13,
            fontWeight: 600,
            textDecoration: 'none',
            transition: 'opacity 0.15s ease',
          }}
        >
          <span>Sign in to continue</span>
          <ArrowRight size={14} />
        </Link>

        <Link
          href="/sheets"
          style={{
            fontSize: 12.5,
            color: 'var(--text-muted)',
            textDecoration: 'none',
          }}
        >
          Or browse 15 DSA sheets without signing in →
        </Link>
      </div>
    </div>
  );
}
