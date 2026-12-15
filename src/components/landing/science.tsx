'use client';

import { useRef } from 'react';
import { motion, useInView } from 'motion/react';
import { RetentionChart } from './retention-chart';

const BULLETS = [
  { color: '#f87171', bold: '90% lost', rest: ' within 7 days without timely revision.' },
  { color: '#4ade80', bold: '4 reviews', rest: ' build permanent pattern retention.' },
  { color: '#F7981E', bold: 'Adaptive intervals', rest: ' recalculate based on confidence.' },
];

export function Science() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section
      data-science-section
      id="science"
      style={{
        width: '100%',
        padding: '96px 24px',
        borderTop: '1px solid var(--border)',
        scrollMarginTop: '68px',
      }}
    >
      <div
        ref={ref}
        data-science-grid
        className="science-grid"
        style={{
          maxWidth: '1120px',
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'minmax(320px, 420px) minmax(0, 1fr)',
          gap: '56px',
          alignItems: 'center',
        }}
      >
        {/* Left */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -16 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontWeight: 500,
              fontSize: 'clamp(30px, 3.4vw, 42px)',
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)',
            }}
          >
            Why traditional cramming fades after a week.
          </h2>

          <p
            style={{
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: '15px',
              color: 'var(--text-secondary)',
              lineHeight: 1.65,
              marginTop: '18px',
              marginBottom: 0,
            }}
          >
            Hermann Ebbinghaus proved memory decays exponentially after solving a problem once. Spaced repetition interrupts the drop—each scheduled review resets retention before the pattern fades.
          </p>

          <div style={{ marginTop: '28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {BULLETS.map((b) => (
              <div key={b.bold} style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                <div
                  style={{
                    width: '5px',
                    height: '5px',
                    borderRadius: '50%',
                    background: b.color,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontFamily: 'var(--font-geist-sans), sans-serif',
                    fontSize: '13.5px',
                    lineHeight: 1.5,
                  }}
                >
                  <strong style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{b.bold}</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>{b.rest}</span>
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right — clean border-framed chart */}
        <motion.div
          data-science-chart
          className="science-chart"
          initial={{ opacity: 0, x: 16 }}
          animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 16 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          style={{
            borderRadius: '14px',
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            overflow: 'hidden',
            height: '360px',
          }}
        >
          <RetentionChart />
        </motion.div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .science-grid {
            grid-template-columns: 1fr !important;
            gap: 36px !important;
          }
          .science-chart {
            display: none !important;
          }
        }
      `}</style>
    </section>
  );
}
