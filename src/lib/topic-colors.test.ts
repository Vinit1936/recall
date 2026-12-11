import { describe, expect, it } from 'vitest';
import { getTopicColor, MORE_ACCENT, TOPIC_ACCENTS, topicAccent } from './topic-colors';

describe('topicAccent & getTopicColor', () => {
  it('returns MORE_ACCENT for an empty topic', () => {
    expect(topicAccent('')).toBe(MORE_ACCENT);
    expect(getTopicColor('')).toEqual({
      bg: `color-mix(in srgb, ${MORE_ACCENT} 16%, transparent)`,
      text: `color-mix(in srgb, ${MORE_ACCENT} 100%, white 30%)`,
      border: `color-mix(in srgb, ${MORE_ACCENT} 35%, transparent)`,
    });
  });

  it('assigns a deterministic accent across a rich multi-color palette', () => {
    const accent = topicAccent('Binary Search');
    expect(TOPIC_ACCENTS.length).toBeGreaterThanOrEqual(20);
    expect(TOPIC_ACCENTS).toContain(accent);
    expect(accent).toBe(topicAccent('Binary Search'));
  });

  it('normalizes topic casing and surrounding whitespace', () => {
    expect(topicAccent('  Two Pointers ')).toBe(topicAccent('two pointers'));
  });

  it('uses the first topic token for comma-separated values in getTopicColor', () => {
    expect(getTopicColor('Dynamic Programming, Recursion')).toEqual(
      getTopicColor('Dynamic Programming')
    );
  });
});
