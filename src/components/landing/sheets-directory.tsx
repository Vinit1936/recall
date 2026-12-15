'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { SheetCuratorLogo } from '@/components/sheets/sheet-icons';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import type { SheetCategoryGroup, SheetManifestEntry } from '@/lib/sheets/types';

type DirectoryTab = 'all' | SheetCategoryGroup;

const TABS: Array<{ key: DirectoryTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'complete', label: 'Complete Prep' },
  { key: 'interview', label: 'Interview Prep' },
  { key: 'quick', label: 'Quick Revision' },
];

export function SheetsDirectory({ sheets }: { sheets: SheetManifestEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: '-60px' });
  const [tab, setTab] = useState<DirectoryTab>('all');

  const visibleSheets = useMemo(() => {
    if (tab === 'all') return sheets;
    return sheets.filter((s) => s.categoryGroup === tab);
  }, [sheets, tab]);

  return (
    <section
      id="dsa-sheets"
      style={{
        width: '100%',
        padding: '84px 24px',
        borderTop: '1px solid var(--border)',
        scrollMarginTop: '68px',
      }}
    >
      <nav aria-label="Curated DSA sheets directory" ref={ref} style={{ maxWidth: '1120px', margin: '0 auto' }}>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '20px',
            flexWrap: 'wrap',
            marginBottom: '28px',
          }}
        >
          <div>
            <h2
              style={{
                margin: 0,
                marginBottom: '8px',
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontWeight: 500,
                fontSize: 'clamp(26px, 2.8vw, 34px)',
                lineHeight: 1.15,
                letterSpacing: '-0.025em',
                color: 'var(--text-primary)',
              }}
            >
              {sheets.length} DSA roadmaps, ready to open.
            </h2>
            <p
              style={{
                margin: 0,
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontSize: '14.5px',
                color: 'var(--text-secondary)',
              }}
            >
              Start tracking in one click—progress syncs automatically across shared problems.
            </p>
          </div>

          <SegmentedControl size="sm">
            {TABS.map((t) => (
              <SegmentedControlItem
                key={t.key}
                data-checked={tab === t.key ? '' : undefined}
                onClick={() => setTab(t.key)}
                className="text-xs"
              >
                {t.key === 'all' ? `${t.label} (${sheets.length})` : t.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </motion.div>

        <div
          className="sheets-directory-cards"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '12px',
          }}
        >
          {visibleSheets.map((sheet) => (
            <Link
              key={sheet.slug}
              href={`/sheets/${sheet.slug}`}
              className="landing-sheet-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
                padding: '16px 18px',
                borderRadius: '12px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                textDecoration: 'none',
                transition: 'border-color 0.16s ease, background 0.16s ease',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                  <SheetCuratorLogo
                    slug={sheet.slug}
                    era={sheet.era}
                    sourceUrl={sheet.sourceUrl}
                    size={16}
                  />
                  <span
                    style={{
                      fontFamily: 'var(--font-geist-sans), sans-serif',
                      fontSize: '13.5px',
                      fontWeight: 500,
                      color: 'var(--text-primary)',
                      letterSpacing: '-0.01em',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {sheet.title}
                  </span>
                </div>

                {sheet.era === 'new' && (
                  <span
                    style={{
                      fontFamily: 'var(--font-geist-mono), monospace',
                      fontSize: '10px',
                      color: '#F7981E',
                      background: 'rgba(247, 152, 30, 0.1)',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      flexShrink: 0,
                    }}
                  >
                    2026
                  </span>
                )}
                {sheet.era === 'classic' && (
                  <span
                    style={{
                      fontFamily: 'var(--font-geist-mono), monospace',
                      fontSize: '10px',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border)',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      flexShrink: 0,
                    }}
                  >
                    Old
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <span
                  style={{
                    fontFamily: 'var(--font-geist-mono), monospace',
                    fontSize: '11.5px',
                    color: 'var(--text-secondary)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {sheet.stats.totalItems} problems · {sheet.sectionCount} topics
                </span>

                <ArrowRight
                  size={13.5}
                  className="landing-sheet-card-arrow"
                  style={{
                    color: 'var(--text-tertiary)',
                    flexShrink: 0,
                    transition: 'transform 0.16s ease, color 0.16s ease',
                  }}
                />
              </div>
            </Link>
          ))}
        </div>
      </nav>

      <style>{`
        .landing-sheet-card:hover {
          border-color: var(--demo-control-border) !important;
          background: var(--demo-surface) !important;
        }
        .landing-sheet-card:hover .landing-sheet-card-arrow {
          transform: translateX(2px);
          color: var(--text-primary) !important;
        }
        @media (max-width: 960px) {
          .sheets-directory-cards {
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          }
        }
        @media (max-width: 600px) {
          .sheets-directory-cards {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </section>
  );
}
