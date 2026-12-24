export type DialogRatio = { left: number; right: number };
export const DEFAULT_DIALOG_RATIO: DialogRatio = { left: 1, right: 1 };
export const DIALOG_RATIO_KEY = 'hidden-reader-dialog-ratio';

export function parseRatioPart(raw: string): number | null {
  if (!/^(?:0|[1-9][0-9]?)$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 && value <= 99 ? value : null;
}

export function isDialogRatio(value: unknown): value is DialogRatio {
  if (typeof value !== 'object' || value === null) return false;
  const ratio = value as Record<string, unknown>;
  return typeof ratio.left === 'number' && typeof ratio.right === 'number'
    && Number.isInteger(ratio.left) && Number.isInteger(ratio.right)
    && ratio.left >= 0 && ratio.left <= 99 && ratio.right >= 0 && ratio.right <= 99
    && ratio.left + ratio.right > 0;
}

export function readDialogRatio(): DialogRatio {
  try {
    const stored = localStorage.getItem(DIALOG_RATIO_KEY);
    if (stored) {
      const value: unknown = JSON.parse(stored);
      if (isDialogRatio(value)) return value;
    }
  } catch { /* Invalid or unavailable storage uses the documented default. */ }
  return { ...DEFAULT_DIALOG_RATIO };
}

// The existing 1:1 view starts with a right-side bubble. Keep that order for M:N.
export function isRightBubble(globalIndex: number, ratio: DialogRatio): boolean {
  const position = globalIndex % (ratio.right + ratio.left);
  return position < ratio.right;
}
