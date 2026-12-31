import { describe, expect, it, vi } from 'vitest';
import { applyScrollShortcut, resolveScrollShortcut } from './scrollShortcuts';

const baseEvent = {
  shiftKey: false,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  isComposing: false,
};

describe('scrollShortcuts', () => {
  it('resolves paging, stepping, and edge shortcuts', () => {
    expect(resolveScrollShortcut({ ...baseEvent, key: 'PageDown' })).toEqual({ type: 'page', direction: 1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: 'PageUp' })).toEqual({ type: 'page', direction: -1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: ' ' })).toEqual({ type: 'page', direction: 1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: ' ', shiftKey: true })).toEqual({ type: 'page', direction: -1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: 'ArrowDown' })).toEqual({ type: 'step', direction: 1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: 'ArrowUp' })).toEqual({ type: 'step', direction: -1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: 'j' })).toEqual({ type: 'step', direction: 1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: 'K' })).toEqual({ type: 'step', direction: -1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: 'Home' })).toEqual({ type: 'edge', direction: -1 });
    expect(resolveScrollShortcut({ ...baseEvent, key: 'End' })).toEqual({ type: 'edge', direction: 1 });
  });

  it('ignores modified, composing, and unrelated keys', () => {
    expect(resolveScrollShortcut({ ...baseEvent, key: 'PageDown', ctrlKey: true })).toBeNull();
    expect(resolveScrollShortcut({ ...baseEvent, key: ' ', metaKey: true })).toBeNull();
    expect(resolveScrollShortcut({ ...baseEvent, key: 'j', shiftKey: true })).toBeNull();
    expect(resolveScrollShortcut({ ...baseEvent, key: 'ArrowDown', isComposing: true })).toBeNull();
    expect(resolveScrollShortcut({ ...baseEvent, key: 'Enter' })).toBeNull();
  });

  it('scrolls by 85% viewport for page, 18% for step, and edges for Home/End', () => {
    const scrollBy = vi.fn();
    const scrollTo = vi.fn();
    const scroller = { clientHeight: 800, scrollHeight: 4000, scrollBy, scrollTo };

    applyScrollShortcut(scroller, { type: 'page', direction: 1 });
    expect(scrollBy).toHaveBeenLastCalledWith({ top: 680, behavior: 'smooth' });

    applyScrollShortcut(scroller, { type: 'page', direction: -1 }, { instant: true });
    expect(scrollBy).toHaveBeenLastCalledWith({ top: -680, behavior: 'auto' });

    applyScrollShortcut(scroller, { type: 'step', direction: 1 });
    expect(scrollBy).toHaveBeenLastCalledWith({ top: 144, behavior: 'smooth' });

    applyScrollShortcut(scroller, { type: 'edge', direction: -1 });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: 'smooth' });

    applyScrollShortcut(scroller, { type: 'edge', direction: 1 });
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 4000, behavior: 'smooth' });
  });
});
