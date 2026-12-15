import { ImageResponse } from 'next/og';
import { getSheetSummary } from '@/data/sheets';

export const alt = 'Recall DSA Sheet';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function SheetDetailOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const sheet = getSheetSummary(slug);

  const title = sheet?.title ?? 'Curated DSA Sheet';
  const author = sheet?.author ?? 'Recall';
  const total = sheet?.stats.totalItems ?? 0;
  const yt = sheet?.stats.youtubeCount ?? 0;
  const easy = sheet?.stats.easyCount ?? 0;
  const medium = sheet?.stats.mediumCount ?? 0;
  const hard = sheet?.stats.hardCount ?? 0;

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
              padding: '8px 18px',
              borderRadius: 999,
              border: '1px solid rgba(247, 152, 30, 0.35)',
              background: 'rgba(247, 152, 30, 0.12)',
              fontSize: 20,
              color: '#F7981E',
            }}
          >
            {author}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 58, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
            {title}
          </div>
          <div style={{ fontSize: 26, color: '#9494a0', lineHeight: 1.4 }}>
            {sheet?.description ?? 'Track solved problems with spaced repetition and walkthroughs.'}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            borderTop: '1px solid #1e1e21',
            paddingTop: 28,
            fontSize: 22,
          }}
        >
          <span style={{ color: '#fafafa', fontWeight: 600 }}>{total} items</span>
          <span style={{ color: '#62626d' }}>·</span>
          <span style={{ color: '#4ade80' }}>{easy} Easy</span>
          <span style={{ color: '#fb923c' }}>{medium} Medium</span>
          <span style={{ color: '#f87171' }}>{hard} Hard</span>
          <span style={{ color: '#62626d' }}>·</span>
          <span style={{ color: '#c8c8d0' }}>{yt} YouTube Walkthroughs</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
