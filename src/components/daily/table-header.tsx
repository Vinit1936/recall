'use client';

export function NotionTableHeader({
  mode = 'due',
  topicWidth = 175,
}: {
  mode?: 'due' | 'completed';
  topicWidth?: number;
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `64px minmax(200px, 1fr) 104px ${topicWidth}px 252px 32px`,
        alignItems: 'center',
        padding: '8px 16px',
        borderBottom: '1px solid var(--daily-card-border)',
        fontSize: 11,
        fontWeight: 600,
        color: 'var(--text-muted)',
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        userSelect: 'none',
      }}
    >
      <div>#</div>
      <div>Problem</div>
      <div>Difficulty</div>
      <div>Topic</div>
      <div>{mode === 'completed' ? 'Logged' : 'Recall'}</div>
      <div style={{ textAlign: 'right' }}>Link</div>
    </div>
  );
}
