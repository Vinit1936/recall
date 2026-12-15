import { ImageResponse } from 'next/og';
import { SHEET_CATALOG } from '@/data/sheets';

export const alt = 'Recall Curated DSA Sheets Hub';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function SheetsCatalogOgImage() {
  const totalItems = SHEET_CATALOG.reduce((sum, s) => sum + s.stats.totalItems, 0);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0f0f0f',
          color: '#fafafa',
          padding: '64px 72px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 32, fontWeight: 700 }}>
            <span>recall</span>
            <span style={{ color: '#F7981E' }}>.</span>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '8px 18px',
              borderRadius: 999,
              border: '1px solid #2a2a2a',
              background: '#161618',
              fontSize: 20,
              color: '#a8a8b3',
            }}
          >
            {SHEET_CATALOG.length} Curated Sheets · {totalItems.toLocaleString()} Entries
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 60, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.08 }}>
            Curated DSA Sheets with Spaced Repetition
          </div>
          <div style={{ fontSize: 26, color: '#9494a0', lineHeight: 1.4 }}>
            Striver A2Z (New & Classic) · Striver 180 · Blind 75 · NeetCode 150 & 250 · Sean Prashad · Love Babbar 450
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 28,
            borderTop: '1px solid #1e1e21',
            paddingTop: 28,
            fontSize: 22,
            color: '#c8c8d0',
          }}
        >
          <span>Cross-Sheet Sync</span>
          <span style={{ color: '#F7981E' }}>·</span>
          <span>Embedded YouTube Walkthroughs</span>
          <span style={{ color: '#F7981E' }}>·</span>
          <span>3 / 7 / 14 / 30d Retention Ladder</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
