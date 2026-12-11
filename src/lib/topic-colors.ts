export type TopicColor = { bg: string; text: string; border: string };

// Full pastel spectrum, ordered around the hue wheel. Neighboring swatches are
// kept far enough apart perceptually so small chips stay easy to tell apart.
export const TOPIC_ACCENTS = [
  '#FCA5A5', // coral
  '#FDBA74', // peach
  '#FBBF24', // gold
  '#FDE047', // lemon
  '#BEF264', // lime
  '#86EFAC', // mint
  '#5EEAD4', // seafoam
  '#67E8F9', // aqua
  '#7DD3FC', // sky
  '#60A5FA', // blue
  '#818CF8', // indigo
  '#C4B5FD', // lavender
  '#C084FC', // purple
  '#F0ABFC', // fuchsia
  '#F9A8D4', // pink
] as const;

export const MORE_ACCENT = '#94A3B8'; // slate, only for +N

// Seeded FNV-1a + avalanche mix. Seed 106153 spreads the default DSA topics
// across all 15 hues without neighbouring chips sharing a colour.
function hash(str: string): number {
  let h = (2166136261 ^ 106153) >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h = (h ^ (h >>> 16)) >>> 0;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return h;
}

export function topicAccent(name: string): string {
  const key = name.trim().toLowerCase();
  if (!key) return MORE_ACCENT;
  return TOPIC_ACCENTS[hash(key) % TOPIC_ACCENTS.length];
}

export function splitUniqueTopics(value: string): string[] {
  return Array.from(
    new Set(
      (value || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
}

export const MAX_TOPIC_PILLS = 2;

/**
 * Toggle a topic in the comma-separated value. Existing topics are matched
 * case-insensitively, so clicking a selected topic removes it. Adding stops at
 * MAX_TOPIC_PILLS so a row can never grow past its two visible chips.
 */
export function toggleTopic(
  value: string,
  topic: string,
  maxTopics = MAX_TOPIC_PILLS
): string {
  const nextTopic = topic.trim();
  const topics = splitUniqueTopics(value);
  if (!nextTopic) return topics.join(', ');

  const key = nextTopic.toLowerCase();
  const existingIndex = topics.findIndex((t) => t.toLowerCase() === key);

  if (existingIndex >= 0) {
    return topics.filter((_, index) => index !== existingIndex).join(', ');
  }

  if (topics.length >= maxTopics) return topics.join(', ');
  return [...topics, nextTopic].join(', ');
}

const CHIP_BASE_PX = 22; // 10px left+right padding + 2px border
const CHIP_GAP_PX = 6;

export function estimateChipLabelPx(text: string): number {
  let width = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') width += 3.8;
    else if ('ijlItfr1.,!|'.includes(ch)) width += 4.2;
    else if ('mwMWGOQD@'.includes(ch)) width += 10.2;
    else if (ch >= 'A' && ch <= 'Z') width += 8.6;
    else width += 7.4;
  }
  return width;
}

export function estimateTwoChipRowWidth(first: string, second: string): number {
  return (
    estimateChipLabelPx(first) +
    CHIP_BASE_PX +
    CHIP_GAP_PX +
    estimateChipLabelPx(second) +
    CHIP_BASE_PX
  );
}

export function estimateTopicChipsContentWidth(value: string, maxBudgetPx = 256): number {
  const topics = splitUniqueTopics(value);
  if (topics.length === 0) return 0;
  if (topics.length === 1) {
    return Math.ceil(estimateChipLabelPx(topics[0]) + CHIP_BASE_PX);
  }
  if (topics.length >= 3) {
    return Math.ceil(
      estimateChipLabelPx(topics[0]) +
        CHIP_BASE_PX +
        CHIP_GAP_PX +
        estimateChipLabelPx(`+${topics.length - 1}`) +
        CHIP_BASE_PX
    );
  }
  const twoWidth = Math.ceil(estimateTwoChipRowWidth(topics[0], topics[1]));
  if (twoWidth <= maxBudgetPx) return twoWidth;
  return Math.ceil(
    estimateChipLabelPx(topics[0]) +
      CHIP_BASE_PX +
      CHIP_GAP_PX +
      estimateChipLabelPx('+1') +
      CHIP_BASE_PX
  );
}

export function computeTopicColumnWidth(
  values: string[],
  options?: { minWidth?: number; maxWidth?: number; cellPaddingPx?: number }
): number {
  const minWidth = options?.minWidth ?? 116;
  const maxWidth = options?.maxWidth ?? 280;
  const cellPaddingPx = options?.cellPaddingPx ?? 30;
  const contentBudget = Math.max(120, maxWidth - cellPaddingPx + 6);

  let widest = 0;
  for (const val of values) {
    const w = estimateTopicChipsContentWidth(val, contentBudget);
    if (w > widest) widest = w;
  }

  if (widest === 0) return minWidth;
  return Math.min(maxWidth, Math.max(minWidth, widest + cellPaddingPx));
}

/**
 * Legacy helper for surfaces that pass inline color strings directly to <Pill />.
 * Derives clean pastel colors deterministically from the topic palette.
 */
export function getTopicColor(topic: string): TopicColor {
  const firstToken = topic.split(',')[0]?.trim() ?? '';
  const accent = firstToken ? topicAccent(firstToken) : MORE_ACCENT;
  return {
    bg: `color-mix(in srgb, ${accent} 16%, transparent)`,
    text: `color-mix(in srgb, ${accent} 92%, white 8%)`,
    border: `color-mix(in srgb, ${accent} 36%, transparent)`,
  };
}
