'use client';

import { useRef } from 'react';
import { motion, useInView } from 'motion/react';

const CARDS = [
  {
    num: '01',
    category: 'Roadmaps',
    title: '15 Curated DSA Sheets',
    desc: "Browse Striver's A2Z (2026 & Old), Striver 180 / SDE, NeetCode 150 & 250, Grind 75 & 169, Blind 75, LeetCode Top 150 & 75, Sean Prashad Patterns, and Love Babbar 450 in one place.",
  },
  {
    num: '02',
    category: 'Deduplication',
    title: 'Cross-Sheet Sync',
    desc: 'Solve Two Sum, Merge Intervals, or LRU Cache once—checkmarks, bookmarks, notes, and revision status stay synced across every overlapping sheet automatically.',
  },
  {
    num: '03',
    category: 'Spaced Repetition',
    title: 'Adaptive Intervals',
    desc: 'Automated 3 → 7 → 14 → 30 day revision queue driven by your recall confidence. Clean advances the step, Struggled resets it to 3d, and Shaky repeats.',
  },
  {
    num: '04',
    category: 'Resources',
    title: 'Walkthroughs & Bookmarks',
    desc: 'Verified YouTube solution drawers, clean editorial links, per-problem markdown notes, and instant bookmark filtering across every curated roadmap.',
  },
  {
    num: '05',
    category: 'Automation',
    title: 'Multi-Platform Autofill',
    desc: 'Instant metadata extraction for 3,400+ indexed LeetCode problems, Codeforces, HackerRank, GeeksForGeeks, and CodeChef, plus takeUforward & Code360 sheet links.',
  },
  {
    num: '06',
    category: 'Flexibility',
    title: 'Zero-Login Start & Export',
    desc: 'Use any DSA sheet in guest mode without creating an account, sync everything when you sign in, add custom tracker columns, or export your data anytime.',
  },
];

export function Capabilities() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section data-capabilities-section id="capabilities" style={{ maxWidth: 'clamp(1280px, 92vw, 1800px)', margin: '0 auto', padding: '0 40px 120px', scrollMarginTop: '60px' }}>
      <div ref={ref}>
        {/* Section Header */}
        <div
          style={{
            fontFamily: 'var(--font-geist-mono), monospace',
            fontSize: '10px',
            color: '#888',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
            marginBottom: '64px',
          }}
        >
          Capabilities
        </div>

        {/* 3×2 Grid — 1px border gap */}
        <div
          data-capabilities-grid
          className="capabilities-v2-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '1px',
            background: 'var(--border)',
          }}
        >
          {CARDS.map((card, i) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
              transition={{
                duration: 0.6,
                ease: [0.16, 1, 0.3, 1],
                delay: i * 0.08,
              }}
              data-capability-card
              className="capability-card"
              style={{
                background: 'var(--surface)',
                padding: '48px 44px',
                transition: 'background 0.2s ease',
              }}
            >
              {/* Category & Number Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '24px',
                }}
              >
                <div
                  className="card-category"
                  style={{
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: '10px',
                    color: 'var(--text-secondary)',
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    transition: 'color 0.2s ease',
                  }}
                >
                  {card.category}
                </div>
                <div
                  className="card-num"
                  style={{
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: '11px',
                    color: 'var(--text-tertiary)',
                    transition: 'color 0.2s ease',
                  }}
                >
                  {card.num}
                </div>
              </div>

              {/* Title */}
              <div
                className="card-title"
                style={{
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '22px',
                  color: 'var(--text-primary)',
                  fontWeight: 500,
                  marginBottom: '14px',
                  lineHeight: 1.3,
                  letterSpacing: '-0.01em',
                  transition: 'color 0.2s ease',
                }}
              >
                {card.title}
              </div>

              {/* Description */}
              <p
                className="card-desc"
                style={{
                  fontFamily: 'var(--font-geist-sans), sans-serif',
                  fontSize: '14px',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.75,
                  margin: 0,
                  transition: 'color 0.2s ease',
                }}
              >
                {card.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      <style>{`
        .capability-card:hover {
          filter: brightness(0.96);
        }
        .dark .capability-card:hover {
          filter: none !important;
          background: #0c0c0c !important;
        }
        .dark .capability-card:hover .card-title {
          color: #ffffff !important;
        }
        .dark .capability-card:hover .card-desc {
          color: #888888 !important;
        }
        .dark .capability-card:hover .card-category {
          color: #999999 !important;
        }
        .dark .capability-card:hover .card-num {
          color: #666666 !important;
        }
        @media (max-width: 1080px) {
          .capabilities-v2-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 768px) {
          #capabilities { padding: 0 24px 80px !important; }
          .capabilities-v2-grid { grid-template-columns: 1fr !important; }
          .capability-card { padding: 32px 24px !important; }
        }
      `}</style>
    </section>
  );
}
