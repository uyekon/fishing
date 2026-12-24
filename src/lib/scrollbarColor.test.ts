import { beforeEach, describe, expect, it } from 'vitest';
import { isScrollbarColor, LEGACY_SCROLLBAR_COLOR_KEY, readScrollbarColors, saveScrollbarColor, SCROLLBAR_COLOR_KEY, themeDefaultScrollbarColor } from './scrollbarColor';

beforeEach(() => localStorage.clear());

describe('scrollbar color setting', () => {
  it('accepts only six-digit hex strings', () => {
    expect(isScrollbarColor('#aBc123')).toBe(true);
    for (const value of ['#abc', 'red', '#1234567', '#12345g', 123456, null]) expect(isScrollbarColor(value)).toBe(false);
  });

  it('uses per-theme defaults and ignores malformed or legacy global storage', () => {
    expect(readScrollbarColors()).toEqual({});
    localStorage.setItem(SCROLLBAR_COLOR_KEY, '{"gpt":"red","claude":"#aabbcc"}');
    expect(readScrollbarColors()).toEqual({ claude: '#aabbcc' });
    localStorage.setItem(SCROLLBAR_COLOR_KEY, 'not-json');
    expect(readScrollbarColors()).toEqual({});
    localStorage.setItem(LEGACY_SCROLLBAR_COLOR_KEY, '#d62929');
    expect(readScrollbarColors()).toEqual({});
  });

  it('saves each view independently and clears only the requested override', () => {
    expect(saveScrollbarColor('conversation', '#5e5459')).toBe(true);
    expect(saveScrollbarColor('gpt', '#606060')).toBe(true);
    expect(readScrollbarColors()).toEqual({ conversation: '#5e5459', gpt: '#606060' });
    expect(saveScrollbarColor('gpt', null)).toBe(true);
    expect(readScrollbarColors()).toEqual({ conversation: '#5e5459' });
    expect(localStorage.getItem(LEGACY_SCROLLBAR_COLOR_KEY)).toBeNull();
    expect(saveScrollbarColor('claude', 'red')).toBe(false);
  });

  it('returns a usable color when theme CSS is unavailable and cleans up the probe', () => {
    for (const theme of ['claude', 'gpt', 'conversation'] as const) {
      expect(isScrollbarColor(themeDefaultScrollbarColor(theme))).toBe(true);
    }
    expect(document.querySelector('[data-theme="gpt"][hidden]')).toBeNull();
  });
});
