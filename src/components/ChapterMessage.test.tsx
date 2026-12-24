import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChapterMessage } from './ChapterMessage';
import type { Book } from '../lib/book';

const book: Book = {
  id: 'test-book', title: '测试书', source: 'test.txt', importedAt: 0, currentIndex: 1,
  chapters: [{ title: '第一章', paragraphs: ['第一段', '第二段'] }, { title: '第二章', paragraphs: ['第三段', '第四段'] }],
};

describe('shared paragraph placement in classic and GPT views', () => {
  it('keeps text order and continues a 2:1 cycle across chapters', () => {
    const html = book.chapters.map((chapter, chapterIndex) => renderToStaticMarkup(
      <ChapterMessage book={book} chapter={chapter} chapterIndex={chapterIndex} precedingParagraphs={chapterIndex * 2} ratio={{ left: 2, right: 1 }} isSample={false} />,
    )).join('');
    const document = new DOMParser().parseFromString(html, 'text/html');
    const bubbles = [...document.querySelectorAll('.original-bubble')];
    expect(bubbles.map((node) => node.textContent)).toEqual(['第一段', '第二段', '第三段', '第四段']);
    expect(bubbles.map((node) => node.classList.contains('original-bubble--right'))).toEqual([true, false, false, true]);
  });

  it('supports single-sided placement without removing paragraphs', () => {
    for (const [ratio, expectedRight] of [[{ left: 0, right: 2 }, true], [{ left: 2, right: 0 }, false]] as const) {
      const html = renderToStaticMarkup(<ChapterMessage book={book} chapter={book.chapters[0]} chapterIndex={0} precedingParagraphs={0} ratio={ratio} isSample={false} />);
      const document = new DOMParser().parseFromString(html, 'text/html');
      const bubbles = [...document.querySelectorAll('.original-bubble')];
      expect(bubbles.map((node) => node.classList.contains('original-bubble--right'))).toEqual([expectedRight, expectedRight]);
      expect(bubbles.map((node) => node.textContent)).toEqual(book.chapters[0].paragraphs);
    }
  });
  it('keeps imported book names out of the rendered header and accessibility label', () => {
    const html = renderToStaticMarkup(<ChapterMessage book={book} chapter={book.chapters[0]} chapterIndex={0} precedingParagraphs={0} ratio={{ left: 1, right: 1 }} isSample={false} />);
    expect(html).not.toContain('测试书');
    expect(html).toContain('新对话');
  });
});
