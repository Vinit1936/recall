import { describe, expect, it } from 'vitest';
import {
  computeTopicColumnWidth,
  getTopicColor,
  MAX_TOPIC_PILLS,
  MORE_ACCENT,
  TOPIC_ACCENTS,
  toggleTopic,
  topicAccent,
} from './topic-colors';

describe('topicAccent & getTopicColor', () => {
  it('returns MORE_ACCENT for an empty topic', () => {
    expect(topicAccent('')).toBe(MORE_ACCENT);
    expect(getTopicColor('')).toEqual({
      bg: `color-mix(in srgb, ${MORE_ACCENT} 16%, transparent)`,
      text: `color-mix(in srgb, ${MORE_ACCENT} 92%, white 8%)`,
      border: `color-mix(in srgb, ${MORE_ACCENT} 36%, transparent)`,
    });
  });

  it('assigns a deterministic accent across the 15-color full-spectrum palette', () => {
    const accent = topicAccent('Binary Search');
    expect(TOPIC_ACCENTS.length).toBe(15);
    expect(new Set(TOPIC_ACCENTS).size).toBe(TOPIC_ACCENTS.length);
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

  it('sizes topic column tightly when only short topics exist and expands for wide pairs', () => {
    expect(computeTopicColumnWidth(['General', 'Math'])).toBe(116);
    const wide = computeTopicColumnWidth(['General', 'Dynamic Programming, Recursion']);
    expect(wide).toBeGreaterThan(240);
    expect(wide).toBeLessThanOrEqual(280);
  });
});

describe('toggleTopic', () => {
  it('adds a second topic instead of replacing the first', () => {
    expect(toggleTopic('Array', 'String')).toBe('Array, String');
  });

  it('caps new selections at two pills', () => {
    expect(MAX_TOPIC_PILLS).toBe(2);
    expect(toggleTopic('Array, String', 'Graph')).toBe('Array, String');
  });

  it('removes a checked topic, matching case-insensitively', () => {
    expect(toggleTopic('Array, String', 'string')).toBe('Array');
    expect(toggleTopic('Array', 'array')).toBe('');
  });

  it('trims new topics and keeps removing works for legacy multi-topic rows', () => {
    expect(toggleTopic('', '  Graph  ')).toBe('Graph');
    expect(toggleTopic('Array, Graph, String', 'Graph')).toBe('Array, String');
  });
});
