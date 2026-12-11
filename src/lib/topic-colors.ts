export type TopicColor = { bg: string; text: string; border: string };

export const TOPIC_ACCENTS = [
  '#6366F1', // indigo
  '#38BDF8', // sky
  '#D946EF', // fuchsia
  '#14B8A6', // teal
  '#EAB308', // gold
  '#8B5CF6', // violet
  '#06B6D4', // cyan
  '#EC4899', // pink
  '#3B82F6', // cobalt blue
  '#2DD4BF', // turquoise
  '#A855F7', // purple
  '#CA8A04', // warm gold
  '#DB2777', // berry rose
  '#22D3EE', // aqua cyan
  '#E879F9', // orchid
  '#818CF8', // periwinkle
  '#0EA5E9', // azure
  '#C084FC', // lilac
  '#F472B6', // rose pink
  '#A78BFA', // lavender
  '#7C3AED', // deep violet
] as const;

export const MORE_ACCENT = '#94A3B8'; // slate, only for +N

// FNV-1a hash, stable across renders and sessions with even prime-bucket spread
function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function topicAccent(name: string): string {
  const key = name.trim().toLowerCase();
  if (!key) return MORE_ACCENT;
  return TOPIC_ACCENTS[hash(key) % TOPIC_ACCENTS.length];
}

/**
 * Legacy helper for surfaces that pass inline color strings directly to <Pill />.
 * Derives soft-tinted colors deterministically from the multi-hue topic palette.
 */
export function getTopicColor(topic: string): TopicColor {
  const firstToken = topic.split(',')[0]?.trim() ?? '';
  const accent = firstToken ? topicAccent(firstToken) : MORE_ACCENT;
  return {
    bg: `color-mix(in srgb, ${accent} 16%, transparent)`,
    text: `color-mix(in srgb, ${accent} 100%, white 30%)`,
    border: `color-mix(in srgb, ${accent} 35%, transparent)`,
  };
}
