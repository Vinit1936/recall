'use client';

import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

type HoldConfirmModalProps = {
  open: boolean;
  loading: boolean;
  dueTodayCount: number;
  dueTomorrowCount: number;
  upcomingCount: number;
  onConfirm: () => void;
  onClose: () => void;
};

export function HoldConfirmModal({
  open,
  loading,
  dueTodayCount,
  dueTomorrowCount,
  upcomingCount,
  onConfirm,
  onClose,
}: HoldConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, loading, onClose]);

  if (!open) return null;

  const parts: string[] = [];
  if (dueTodayCount > 0) parts.push(`${dueTodayCount} due today`);
  if (dueTomorrowCount > 0) parts.push(`${dueTomorrowCount} tomorrow`);
  if (upcomingCount > 0) parts.push(`${upcomingCount} later`);

  return (
    <div
      onClick={() => {
        if (!loading) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: 'var(--overlay)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hold-modal-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 400,
          background: 'var(--popover)',
          border: '1px solid var(--popover-border)',
          borderRadius: 10,
          padding: 20,
          boxShadow: 'var(--shadow-modal)',
          animation: 'popoverIn 0.14s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          id="hold-modal-title"
          style={{
            fontSize: 15.5,
            fontWeight: 600,
            color: 'var(--foreground)',
            marginBottom: 8,
            letterSpacing: '-0.01em',
          }}
        >
          Put revisions on hold?
        </div>

        <p
          style={{
            margin: 0,
            fontSize: 13,
            color: 'var(--text-normal)',
            lineHeight: 1.55,
            marginBottom: parts.length > 0 ? 12 : 20,
          }}
        >
          Your due dates and daily streak will freeze until you resume. When you come back, active problems shift forward by the days you paused.
        </p>

        {parts.length > 0 && (
          <div
            style={{
              fontFamily: 'var(--font-geist-mono), monospace',
              fontSize: 12,
              color: 'var(--text-dim)',
              marginBottom: 20,
            }}
          >
            Frozen queue: {parts.join(' · ')}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            style={{
              background: 'var(--secondary)',
              border: '1px solid var(--border)',
              borderRadius: 6,
              padding: '6px 14px',
              color: 'var(--foreground)',
              fontSize: 13,
              fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.15s ease',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            data-confirm-hold-btn
            onClick={onConfirm}
            disabled={loading}
            style={{
              background: 'var(--new-problem-btn-bg)',
              border: '1px solid var(--new-problem-btn-border)',
              borderRadius: 6,
              padding: '6px 14px',
              color: 'var(--new-problem-btn-color)',
              fontSize: 13,
              fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              opacity: loading ? 0.7 : 1,
              transition: 'opacity 0.15s ease',
            }}
          >
            {loading && <Loader2 size={13} className="animate-spin" />}
            {loading ? 'Pausing...' : 'Hold revisions'}
          </button>
        </div>
      </div>
    </div>
  );
}
