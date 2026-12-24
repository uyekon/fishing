export const SCROLLBAR_THEMES = ['claude', 'gpt', 'conversation'] as const;
export type ScrollbarTheme = (typeof SCROLLBAR_THEMES)[number];
export type ScrollbarColors = Partial<Record<ScrollbarTheme, string>>;

export const SCROLLBAR_COLOR_KEY = 'hidden-reader-scrollbar-colors';
export const LEGACY_SCROLLBAR_COLOR_KEY = 'hidden-reader-scrollbar-color';
const FALLBACK_COLOR = '#808080';

export function isScrollbarColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function readScrollbarColors(): ScrollbarColors {
  try {
    const raw = localStorage.getItem(SCROLLBAR_COLOR_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const record = parsed as Record<string, unknown>;
    const result: ScrollbarColors = {};
    for (const theme of SCROLLBAR_THEMES) {
      if (isScrollbarColor(record[theme])) result[theme] = record[theme];
    }
    return result;
  } catch {
    return {};
  }
}

export function saveScrollbarColor(theme: ScrollbarTheme, color: string | null): boolean {
  if (color !== null && !isScrollbarColor(color)) return false;
  const next = readScrollbarColors();
  if (color === null) delete next[theme];
  else next[theme] = color;
  try {
    localStorage.setItem(SCROLLBAR_COLOR_KEY, JSON.stringify(next));
    localStorage.removeItem(LEGACY_SCROLLBAR_COLOR_KEY);
    return true;
  } catch {
    return false;
  }
}

// CSS 主题块是各视图默认色的唯一来源；离屏节点用于读取对应主题生效的 --scroll-thumb。
export function themeDefaultScrollbarColor(theme: ScrollbarTheme): string {
  if (typeof document === 'undefined') return FALLBACK_COLOR;
  const probe = document.createElement('span');
  probe.dataset.theme = theme;
  probe.hidden = true;
  document.body.appendChild(probe);
  const value = getComputedStyle(probe).getPropertyValue('--scroll-thumb').trim();
  probe.remove();
  return isScrollbarColor(value) ? value : FALLBACK_COLOR;
}

export function effectiveScrollbarColor(theme: ScrollbarTheme, overrides: ScrollbarColors = readScrollbarColors()): string {
  return overrides[theme] ?? themeDefaultScrollbarColor(theme);
}
