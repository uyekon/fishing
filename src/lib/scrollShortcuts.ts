export type ScrollShortcutAction =
  | { type: 'page'; direction: 1 | -1 }
  | { type: 'step'; direction: 1 | -1 }
  | { type: 'edge'; direction: 1 | -1 };

export type ShortcutKeyEvent = {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isComposing?: boolean;
};

const BLOCKED_SELECTOR = 'button, a, input, textarea, select, [contenteditable="true"], [role="dialog"], .sidebar-nav, .chapter-list';

export function isShortcutTargetBlocked(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === 'undefined') return false;
  return target instanceof HTMLElement && Boolean(target.closest(BLOCKED_SELECTOR));
}

export function resolveScrollShortcut(event: ShortcutKeyEvent): ScrollShortcutAction | null {
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return null;

  if (event.key === ' ') {
    return { type: 'page', direction: event.shiftKey ? -1 : 1 };
  }

  if (event.shiftKey) return null;

  switch (event.key) {
    case 'PageDown':
      return { type: 'page', direction: 1 };
    case 'PageUp':
      return { type: 'page', direction: -1 };
    case 'ArrowDown':
    case 'j':
    case 'J':
      return { type: 'step', direction: 1 };
    case 'ArrowUp':
    case 'k':
    case 'K':
      return { type: 'step', direction: -1 };
    case 'Home':
      return { type: 'edge', direction: -1 };
    case 'End':
      return { type: 'edge', direction: 1 };
    default:
      return null;
  }
}

export function applyScrollShortcut(
  scroller: Pick<HTMLElement, 'clientHeight' | 'scrollHeight' | 'scrollBy' | 'scrollTo'>,
  action: ScrollShortcutAction,
  options: { instant?: boolean } = {},
): void {
  const behavior: ScrollBehavior = options.instant ? 'auto' : 'smooth';
  if (action.type === 'page') {
    const distance = Math.max(120, Math.round(scroller.clientHeight * 0.85));
    scroller.scrollBy({ top: distance * action.direction, behavior });
    return;
  }
  if (action.type === 'step') {
    const distance = Math.max(64, Math.round(scroller.clientHeight * 0.18));
    scroller.scrollBy({ top: distance * action.direction, behavior });
    return;
  }
  scroller.scrollTo({ top: action.direction < 0 ? 0 : scroller.scrollHeight, behavior });
}
