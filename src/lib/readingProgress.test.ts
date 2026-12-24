import { describe, expect, it } from 'vitest';
import { captureProgress, progressChanged, scrollTopForProgress, type ReadingProgress } from './readingProgress';

const VIEW_TOP = 100;
const PARAGRAPH_HEIGHT = 40;

function makeScroller(docTops: number[], chapterIndex = 3) {
  let scrollTop = 0;
  const tops = [...docTops];
  let sectionTop = docTops[0] ?? 0;
  const scroller = document.createElement('div');
  Object.defineProperty(scroller, 'scrollTop', { get: () => scrollTop, set: (value: number) => { scrollTop = value; } });
  scroller.getBoundingClientRect = () => ({ top: VIEW_TOP, bottom: VIEW_TOP + 600 }) as DOMRect;
  const section = document.createElement('section');
  section.setAttribute('data-chapter-index', String(chapterIndex));
  section.getBoundingClientRect = () => ({ top: sectionTop - scrollTop + VIEW_TOP, bottom: sectionTop - scrollTop + VIEW_TOP + 400 }) as DOMRect;
  tops.forEach((_, index) => {
    const paragraph = document.createElement('p');
    paragraph.dataset.paragraphIndex = String(index);
    paragraph.getBoundingClientRect = () => ({
      top: tops[index] - scrollTop + VIEW_TOP,
      bottom: tops[index] - scrollTop + VIEW_TOP + PARAGRAPH_HEIGHT,
    }) as DOMRect;
    section.appendChild(paragraph);
  });
  scroller.appendChild(section);
  return {
    scroller,
    setScrollTop: (value: number) => { scrollTop = value; },
    getScrollTop: () => scrollTop,
    setSectionTop: (value: number) => { sectionTop = value; },
    shiftDownstream: (delta: number) => {
      sectionTop += delta;
      for (let i = 0; i < tops.length; i++) tops[i] += delta;
    },
  };
}

describe('chapter-internal reading progress', () => {
  it('captures the paragraph currently at the viewport top and restores the same scrollTop', () => {
    const { scroller, setScrollTop, getScrollTop } = makeScroller([1000, 1100, 1200, 1300, 1400]);
    setScrollTop(1120); // 段落 1 顶部在视口上方 20px，段落 2 尚未进入视口
    const progress = captureProgress(scroller, 3);
    expect(progress.chapterIndex).toBe(3);
    expect(progress.paragraphIndex).toBe(1);
    expect(progress.offset).toBe(-20);
    setScrollTop(0);
    expect(scrollTopForProgress(scroller, progress)).toBe(1120);
    expect(getScrollTop()).toBe(0); // 恢复只计算目标，不直接改滚动
  });

  it('restores to the same paragraph even when earlier chapters change height', () => {
    const { scroller, setScrollTop, shiftDownstream } = makeScroller([1000, 1100, 1200, 1300, 1400]);
    setScrollTop(1185); // 正在读段落 2，段首在视口下方 15px
    const progress = captureProgress(scroller, 3);
    expect(progress.paragraphIndex).toBe(2);
    expect(progress.offset).toBe(15);
    shiftDownstream(137); // 主题/气泡比例变化导致上方内容变高
    setScrollTop(0);
    // 旧口径按绝对 scrollTop 恢复会落在 1185，偏了 137px；段落锚点仍精确停在段落 2 的同一位置
    const restored = scrollTopForProgress(scroller, progress);
    expect(restored).toBe(1322);
    setScrollTop(restored);
    const again = captureProgress(scroller, 3);
    expect(again.paragraphIndex).toBe(2);
    expect(again.offset).toBe(15);
  });

  it('falls back to section top when no paragraph markers exist', () => {
    const { scroller, setScrollTop, setSectionTop } = makeScroller([]);
    setSectionTop(1820);
    setScrollTop(920);
    const progress = captureProgress(scroller, 3);
    expect(progress.paragraphIndex).toBe(0);
    expect(progress.offset).toBe(900);
    setScrollTop(0);
    setSectionTop(1900); // 上方内容变高 80px
    expect(scrollTopForProgress(scroller, progress)).toBe(1000);
  });

  it('captures the chapter actually in view when reading back through earlier chapters', () => {
    const { scroller, setScrollTop } = makeScroller([1000, 1100, 1200], 1);
    const first = makeScroller([400, 500, 600, 700, 800], 0).scroller.querySelector('section')!;
    first.getBoundingClientRect = () => ({ top: 400 - scroller.scrollTop + VIEW_TOP, bottom: 1200 - scroller.scrollTop + VIEW_TOP }) as DOMRect;
    Array.from(first.querySelectorAll('p')).forEach((p, index) => {
      p.getBoundingClientRect = () => ({
        top: 400 + index * 100 - scroller.scrollTop + VIEW_TOP,
        bottom: 500 + index * 100 - scroller.scrollTop + VIEW_TOP,
      }) as DOMRect;
    });
    scroller.insertBefore(first, scroller.firstChild);
    setScrollTop(640); // 视口停在第 0 章第 2 段，但 currentIndex 仍是 1
    const progress = captureProgress(scroller, 1);
    expect(progress.chapterIndex).toBe(0);
    expect(progress.paragraphIndex).toBe(2);
    expect(progress.offset).toBe(-40);
    setScrollTop(0);
    expect(scrollTopForProgress(scroller, progress)).toBe(640);
  });

  it('only persists meaningful changes', () => {
    const base: ReadingProgress = { chapterIndex: 3, paragraphIndex: 2, offset: 15, updatedAt: 1 };
    expect(progressChanged(base, { ...base, offset: 18, updatedAt: 2 })).toBe(false);
    expect(progressChanged(base, { ...base, offset: 30, updatedAt: 3 })).toBe(true);
    expect(progressChanged(base, { ...base, paragraphIndex: 3 })).toBe(true);
    expect(progressChanged(base, undefined)).toBe(true);
    expect(progressChanged(undefined, base)).toBe(true);
  });
});
