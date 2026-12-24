import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_DIALOG_RATIO, DIALOG_RATIO_KEY, isDialogRatio, isRightBubble, parseRatioPart, readDialogRatio } from './dialogRatio';

beforeEach(() => localStorage.clear());

describe('dialog ratio validation', () => {
  it('accepts only literal integer input in [0, 99] and rejects 0:0', () => {
    for (const valid of ['0', '1', '9', '10', '99']) expect(parseRatioPart(valid)).toBe(Number(valid));
    for (const invalid of ['', '100', '-1', '1.5', '1e1', '01', ' 2 ', 'abc']) expect(parseRatioPart(invalid)).toBeNull();
    expect(isDialogRatio({ left: 1, right: 99 })).toBe(true);
    expect(isDialogRatio({ left: 0, right: 99 })).toBe(true);
    expect(isDialogRatio({ left: 99, right: 0 })).toBe(true);
    for (const invalid of [{ left: 0, right: 0 }, { left: 1, right: '1' }, { left: 1.5, right: 1 }, { left: true, right: 1 }, null]) expect(isDialogRatio(invalid)).toBe(false);
  });

  it('defaults to 1:1 on absent or malformed storage and restores a saved ratio', () => {
    expect(readDialogRatio()).toEqual(DEFAULT_DIALOG_RATIO);
    localStorage.setItem(DIALOG_RATIO_KEY, '{oops');
    expect(readDialogRatio()).toEqual(DEFAULT_DIALOG_RATIO);
    localStorage.setItem(DIALOG_RATIO_KEY, JSON.stringify({ left: 0, right: 100 }));
    expect(readDialogRatio()).toEqual(DEFAULT_DIALOG_RATIO);
    localStorage.setItem(DIALOG_RATIO_KEY, JSON.stringify({ left: 2, right: 3 }));
    expect(readDialogRatio()).toEqual({ left: 2, right: 3 });
    localStorage.setItem(DIALOG_RATIO_KEY, JSON.stringify({ left: 0, right: 3 }));
    expect(readDialogRatio()).toEqual({ left: 0, right: 3 });
    localStorage.setItem(DIALOG_RATIO_KEY, JSON.stringify({ left: 0, right: 0 }));
    expect(readDialogRatio()).toEqual(DEFAULT_DIALOG_RATIO);
  });
});

describe('paragraph placement', () => {
  it('preserves existing right-left alternation for 1:1', () => {
    expect(Array.from({ length: 6 }, (_, i) => isRightBubble(i, DEFAULT_DIALOG_RATIO))).toEqual([true, false, true, false, true, false]);
  });

  it('places N right then M left continuously across chapters', () => {
    const ratio = { left: 2, right: 3 };
    expect(Array.from({ length: 11 }, (_, i) => isRightBubble(i, ratio))).toEqual([true, true, true, false, false, true, true, true, false, false, true]);
  });

  it('works at both extremes without losing either side', () => {
    expect(isRightBubble(0, { left: 99, right: 1 })).toBe(true);
    expect(isRightBubble(1, { left: 99, right: 1 })).toBe(false);
    expect(isRightBubble(98, { left: 1, right: 99 })).toBe(true);
    expect(isRightBubble(99, { left: 1, right: 99 })).toBe(false);
    expect(Array.from({ length: 6 }, (_, i) => isRightBubble(i, { left: 0, right: 3 }))).toEqual([true, true, true, true, true, true]);
    expect(Array.from({ length: 6 }, (_, i) => isRightBubble(i, { left: 3, right: 0 }))).toEqual([false, false, false, false, false, false]);
  });
});
