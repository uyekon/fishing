/**
 * 精确到章内段落的阅读进度：
 * 保存「当前章节 + 当前可见段落序号 + 锚点相对视口顶部的偏移」，
 * 恢复时按段落锚点反算 scrollTop，主题、气泡比例或上方章节高度变化后仍能原位续读。
 */
export type ReadingProgress = {
  chapterIndex: number;
  paragraphIndex: number;
  /** capture 时锚点相对滚动容器视口顶部的偏移（向下为正，负值表示已滚过视口顶缘） */
  offset: number;
  updatedAt: number;
};

export function captureProgress(scroller: HTMLElement, maxChapterIndex: number, now = Date.now()): ReadingProgress {
  const viewTop = scroller.getBoundingClientRect().top;
  // 视口可能停在任意已揭示章节（读者往回翻），按实际可见章节记录，而非固定在 currentIndex
  const sections = Array.from(scroller.querySelectorAll<HTMLElement>('[data-chapter-index]'))
    .filter((node) => Number(node.dataset.chapterIndex) <= maxChapterIndex);
  const visibleSection = sections.find((node) => node.getBoundingClientRect().bottom > viewTop + 8)
    ?? sections[sections.length - 1];
  const chapterIndex = visibleSection ? Number(visibleSection.dataset.chapterIndex) : maxChapterIndex;
  const paragraphs = visibleSection ? Array.from(visibleSection.querySelectorAll<HTMLElement>('[data-paragraph-index]')) : [];
  if (paragraphs.length) {
    // 第一段底部仍在当前视口顶缘之下的段落，即读者正在看的段落
    const visible = paragraphs.findIndex((node) => node.getBoundingClientRect().bottom > viewTop + 8);
    const target = paragraphs[visible >= 0 ? visible : paragraphs.length - 1];
    return {
      chapterIndex,
      paragraphIndex: Number(target.dataset.paragraphIndex) || 0,
      offset: Math.round(target.getBoundingClientRect().top - viewTop),
      updatedAt: now,
    };
  }
  // 无段落锚点（如极端空章节）时退化为章节顶部相对视口的偏移
  return {
    chapterIndex,
    paragraphIndex: 0,
    offset: visibleSection ? Math.round(visibleSection.getBoundingClientRect().top - viewTop) : 0,
    updatedAt: now,
  };
}

export function scrollTopForProgress(scroller: HTMLElement, progress: ReadingProgress): number {
  const section = scroller.querySelector<HTMLElement>(`[data-chapter-index="${progress.chapterIndex}"]`);
  if (!section) return 0;
  const viewTop = scroller.getBoundingClientRect().top;
  const anchor = section.querySelector<HTMLElement>(`[data-paragraph-index="${progress.paragraphIndex}"]`) ?? section;
  const anchorTop = anchor.getBoundingClientRect().top - viewTop + scroller.scrollTop;
  return Math.max(0, Math.round(anchorTop - progress.offset));
}

export function progressChanged(previous?: ReadingProgress, next?: ReadingProgress): boolean {
  if (!previous || !next) return previous !== next;
  return previous.chapterIndex !== next.chapterIndex
    || previous.paragraphIndex !== next.paragraphIndex
    || Math.abs(previous.offset - next.offset) > 6;
}
