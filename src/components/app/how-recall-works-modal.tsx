'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ArrowUpRight } from 'lucide-react';

interface HowRecallWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: '01',
    title: 'Log solved problems',
    text: 'Add by LeetCode #/title, Codeforces code, or URL. First review lands in 3 days.',
  },
  {
    num: '02',
    title: 'Show up for Daily Revision',
    text: 'Intervals scale as you recall: 3d → 7d → 14d → 30d → Mastered.',
  },
  {
    num: '03',
    title: 'Rate after re-solving',
    text: 'No LeetCode auto-sync. Mark Clean (advance), Shaky (repeat), or Struggled (reset to 3d).',
  },
];

const STATUS_LEGEND = [
  { label: 'Waiting', desc: '1st review pending', color: 'var(--text-dim)' },
  { label: 'Mastered', desc: '4 clean reviews', color: '#a78bfa' },
  { label: 'Archived', desc: 'paused', color: 'var(--muted-foreground)' },
];

export function HowRecallWorksModal({ isOpen, onClose }: HowRecallWorksModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'var(--overlay)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)',
            }}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-recall-title"
            initial={{ opacity: 0, scale: 0.97, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 440,
              background: 'var(--popover)',
              border: '1px solid var(--popover-border)',
              borderRadius: 10,
              boxShadow: 'var(--shadow-modal)',
              color: 'var(--foreground)',
              overflow: 'hidden',
              zIndex: 1,
            }}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <div
                id="how-recall-title"
                style={{ fontFamily: 'var(--font-geist-mono), monospace', fontSize: 13 }}
              >
                <span style={{ color: 'var(--text-subtle)' }}>recall</span>
                <span style={{ color: 'var(--text-faint)', margin: '0 6px' }}>/</span>
                <span style={{ color: 'var(--foreground)', fontWeight: 500 }}>how it works</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 4,
                  borderRadius: 5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'color 0.12s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--foreground)')}
                onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
              >
                <X size={15} />
              </button>
            </div>

            {/* Steps — clean flat typographic list */}
            <div style={{ padding: '6px 18px 0' }}>
              {STEPS.map((item) => (
                <div
                  key={item.num}
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: 14,
                    padding: '13px 0',
                    borderBottom: '1px solid var(--table-border)',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-geist-mono), monospace',
                      fontSize: 11.5,
                      color: '#F7981E',
                      flexShrink: 0,
                    }}
                  >
                    {item.num}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--foreground)', marginBottom: 2 }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      {item.text}
                    </div>
                  </div>
                </div>
              ))}

              {/* Compact inline status legend */}
              <div
                style={{
                  padding: '11px 0',
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '6px 14px',
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                }}
              >
                {STATUS_LEGEND.map((s) => (
                  <span key={s.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
                    <span style={{ color: 'var(--foreground)', fontWeight: 500 }}>{s.label}</span>
                    <span>— {s.desc}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Footer video walkthrough link */}
            <a
              href="https://youtu.be/EF25DZDJ6gw"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                padding: '11px 18px',
                borderTop: '1px solid var(--border)',
                background: 'var(--secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                textDecoration: 'none',
                color: 'var(--text-muted)',
                fontSize: 12.5,
                fontWeight: 500,
                transition: 'background 0.12s ease, color 0.12s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--settings-action-btn-hover-bg)';
                e.currentTarget.style.color = 'var(--foreground)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'var(--secondary)';
                e.currentTarget.style.color = 'var(--text-muted)';
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <svg
                  width="16"
                  height="11"
                  viewBox="0 0 16 11"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  style={{ flexShrink: 0 }}
                >
                  <path
                    d="M15.666 1.72a2.003 2.003 0 0 0-1.409-1.418C12.928 0 8 0 8 0S3.072 0 1.743.302A2.003 2.003 0 0 0 .334 1.72C0 3.058 0 5.5 0 5.5s0 2.441.334 3.78a2.003 2.003 0 0 0 1.41 1.418C3.072 11 8 11 8 11s4.928 0 6.257-.302a2.003 2.003 0 0 0 1.41-1.419C16 7.942 16 5.5 16 5.5s0-2.441-.334-3.78z"
                    fill="#FF0000"
                  />
                  <path d="M6.4 7.857 10.514 5.5 6.4 3.143v4.714z" fill="#fff" />
                </svg>
                <span style={{ color: 'var(--foreground)' }}>Watch video demo</span>
              </span>
              <ArrowUpRight size={14} style={{ flexShrink: 0 }} />
            </a>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
