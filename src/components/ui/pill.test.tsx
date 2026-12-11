import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DifficultyChip, TopicChips } from './pill';
import { MORE_ACCENT, topicAccent } from '@/lib/topic-colors';

describe('DifficultyChip & TopicChips', () => {
  it('renders soft-tinted difficulty chips without icons', () => {
    const easy = renderToStaticMarkup(<DifficultyChip difficulty="EASY" />);
    const med = renderToStaticMarkup(<DifficultyChip difficulty="MEDIUM" />);
    const hard = renderToStaticMarkup(<DifficultyChip difficulty="HARD" />);

    expect(easy).toContain('chip chip-diff chip-easy');
    expect(easy).toContain('>Easy<');
    expect(med).toContain('chip chip-diff chip-medium');
    expect(med).toContain('>Medium<');
    expect(hard).toContain('chip chip-diff chip-hard');
    expect(hard).toContain('>Hard<');
    expect(easy).not.toContain('<svg');
    expect(med).not.toContain('<svg');
    expect(hard).not.toContain('<svg');
  });

  it('splits two fitting topics into two separate soft-tinted chips without icons', () => {
    const html = renderToStaticMarkup(<TopicChips value="Two Pointers, Sorting" />);
    expect(html).toContain('>Two Pointers<');
    expect(html).toContain('>Sorting<');
    expect(html).toContain(`--accent:${topicAccent('Two Pointers')}`);
    expect(html).toContain(`--accent:${topicAccent('Sorting')}`);
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('chip-more');
  });

  it('caps total rendered chips at max 2 pills per question when 3+ topics exist', () => {
    const html = renderToStaticMarkup(<TopicChips value="Arrays, Math, Sorting, Greedy" />);
    expect(html).toContain('>Arrays<');
    expect(html).not.toContain('>Math<');
    expect(html).not.toContain('>Sorting<');
    expect(html).toContain('chip-more');
    expect(html).toContain(`--accent:${MORE_ACCENT}`);
    expect(html).toContain('>+3<');
    expect(html).toContain('3 more topics: Math, Sorting, Greedy');
  });

  it('collapses 2 wide topics to 1 chip +1 so neither pill hides behind column width', () => {
    const html = renderToStaticMarkup(<TopicChips value="Dynamic Programming, Binary Search Tree" />);
    expect(html).toContain('>Dynamic Programming<');
    expect(html).not.toContain('>Binary Search Tree<');
    expect(html).toContain('>+1<');
  });
});
