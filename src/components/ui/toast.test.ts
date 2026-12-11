import { describe, expect, it } from 'vitest';
import { upsertToast, dismissDelay, pileSlot, fanSlot } from './toast';

describe('Recall toast stack helpers', () => {
  it('upserts new notes at the front and updates matching ids in place', () => {
    const first = { id: 't1', title: 'First', tone: 'success' as const };
    const second = { id: 't2', title: 'Second', tone: 'info' as const };
    const list1 = upsertToast([], first);
    const list2 = upsertToast(list1, second);
    expect(list2.map((n) => n.id)).toEqual(['t2', 't1']);

    const updated = { id: 't1', title: 'Updated', tone: 'warning' as const };
    const list3 = upsertToast(list2, updated);
    expect(list3.map((n) => n.id)).toEqual(['t2', 't1']);
    expect(list3[1].title).toBe('Updated');
  });

  it('computes proper lifetimes by tone and action presence', () => {
    expect(dismissDelay('loading', false)).toBeNull();
    expect(dismissDelay('success', false)).toBe(2800);
    expect(dismissDelay('success', false, undefined, true)).toBe(4200);
    expect(dismissDelay('success', true)).toBe(6500);
    expect(dismissDelay('info', false, 5000)).toBe(5000);
  });

  it('computes top-down pile and fan offsets cleanly', () => {
    expect(pileSlot(0)).toEqual({ y: 0, scale: 1, opacity: 1 });
    expect(pileSlot(1).y).toBeGreaterThan(0);
    expect(pileSlot(1).scale).toBeLessThan(1);
    expect(pileSlot(3).opacity).toBe(0);

    expect(fanSlot(0, [50, 50]).y).toBe(0);
    expect(fanSlot(1, [50, 50]).y).toBe(58);
  });
});
