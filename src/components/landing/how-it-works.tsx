'use client';

import { useRef } from 'react';
import { motion, useInView } from 'motion/react';

const STEPS = [
  {
    num: '01',
    title: 'Pick a sheet or add any problem',
    desc: "Start with any of the 15 curated DSA sheets—Striver's A2Z, NeetCode 150, Grind 169, or Blind 75—or log problems directly from LeetCode, Codeforces, GFG, HackerRank, and CodeChef.",
  },
  {
    num: '02',
    title: 'Schedule in 1 click',
    desc: 'Toggle Auto-track or hit + Track on any problem. Recall schedules your first revision in 3 days, then adapts through 7, 14, and 30 days as your retention locks in.',
  },
  {
    num: '03',
    title: 'Show up daily',
    desc: 'Open Daily Revision. Mark each problem Clean, Shaky, or Struggled. Overlaps stay synced across every sheet and your recall streak builds naturally.',
  },
];

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section
      id="how-it-works"
      style={{
        background: 'var(--bg)',
        borderTop: '1px solid var(--border)',
        borderBottom: '1px solid var(--border)',
        scrollMarginTop: '60px',
        transition: 'background 0.2s ease, border-color 0.2s ease',
      }}
    >
      <div
        style={{
          maxWidth: 'clamp(1280px, 92vw, 1800px)',
          margin: '0 auto',
          padding: '100px 40px',
        }}
        ref={ref}
      >
        <div
          style={{
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: '10px',
            color: 'var(--text-secondary)',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            marginBottom: '64px',
          }}
        >
          How It Works
        </div>

        {/* 3-column grid — gap IS the vertical border */}
        <div
          className="how-it-works-v2"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '1px',
            background: 'var(--border)',
          }}
        >
          {STEPS.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 16 }}
              animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
              transition={{
                duration: 0.6,
                ease: [0.16, 1, 0.3, 1],
                delay: i * 0.1,
              }}
              style={{
                background: 'var(--bg)',
                padding: i === 0 ? '0 36px 0 0' : i === 1 ? '0 36px' : '0 0 0 36px',
              }}
            >
              <div style={{ paddingTop: '4px' }}>
                {/* Large typographic number */}
                <div
                  style={{
                    fontFamily: 'var(--font-display), Georgia, serif',
                    fontStyle: 'normal',
                    fontWeight: 400,
                    fontSize: '80px',
                    color: 'var(--border)',
                    lineHeight: 1,
                  }}
                >
                  {step.num}
                </div>

                {/* Title */}
                <div
                  style={{
                    fontFamily: 'var(--font-geist-sans), sans-serif',
                    fontSize: '22px',
                    color: 'var(--text-primary)',
                    fontWeight: 500,
                    marginTop: '16px',
                    marginBottom: '12px',
                  }}
                >
                  {step.title}
                </div>

                {/* Description */}
                <p
                  style={{
                    fontFamily: 'var(--font-geist-sans), sans-serif',
                    fontSize: '14px',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.75,
                    margin: 0,
                  }}
                >
                  {step.desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .how-it-works-v2 {
            grid-template-columns: 1fr !important;
          }
          .how-it-works-v2 > div {
            padding: 32px 0 !important;
            border-bottom: 1px solid var(--border) !important;
          }
        }
      `}</style>
    </section>
  );
}
