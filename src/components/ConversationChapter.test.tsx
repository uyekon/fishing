import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_DIALOG_RATIO } from '../lib/dialogRatio';
import { ConversationChapter } from './ConversationChapter';

const chapters = [
  { title: '第一章 起点', paragraphs: ['第一段原文。', '第二段原文。'] },
  { title: '第二章 续篇', paragraphs: ['第三段原文。', '第四段原文。'] },
];

describe('conversation content boundaries', () => {
  it('keeps titles in thought modules and original paragraphs in alternating bubbles only', () => {
    const html = chapters.map((chapter, index) => renderToStaticMarkup(
      <ConversationChapter chapter={chapter} chapterIndex={index} precedingParagraphs={index * 2} ratio={DEFAULT_DIALOG_RATIO} />,
    )).join('');
    const document = new DOMParser().parseFromString(html, 'text/html');
    const thoughts = [...document.querySelectorAll('.thought-module')];
    const bubbles = [...document.querySelectorAll('.conversation-bubble')];
    expect(thoughts.map((node) => node.querySelector('.thought-title')?.textContent)).toEqual(chapters.map((chapter) => chapter.title));
    expect(bubbles.map((node) => node.textContent)).toEqual(chapters.flatMap((chapter) => chapter.paragraphs));
    expect(bubbles.map((node) => node.parentElement?.classList.contains('conversation-row--mine'))).toEqual([true, false, true, false]);
    for (const chapter of chapters) {
      expect(document.querySelectorAll('.thought-title').length).toBe(chapters.length);
      expect([...document.querySelectorAll('h1, h2, h3')].filter((node) => node.textContent === chapter.title)).toHaveLength(1);
      for (const paragraph of chapter.paragraphs) {
        expect([...document.querySelectorAll('*')].filter((node) => node.children.length === 0 && node.textContent === paragraph)).toHaveLength(1);
      }
    }
  });

  it('uses a custom 2:3 ratio across the chapter boundary', () => {
    const first = { title: '第一章', paragraphs: ['一', '二'] };
    const second = { title: '第二章', paragraphs: ['三', '四', '五', '六'] };
    const html = renderToStaticMarkup(<>
      <ConversationChapter chapter={first} chapterIndex={0} precedingParagraphs={0} ratio={{ left: 2, right: 3 }} />
      <ConversationChapter chapter={second} chapterIndex={1} precedingParagraphs={first.paragraphs.length} ratio={{ left: 2, right: 3 }} />
    </>);
    const document = new DOMParser().parseFromString(html, 'text/html');
    expect([...document.querySelectorAll('.conversation-row')].map((row) => row.classList.contains('conversation-row--mine'))).toEqual([true, true, true, false, false, true]);
    expect([...document.querySelectorAll('.conversation-bubble')].map((bubble) => bubble.textContent)).toEqual(['一', '二', '三', '四', '五', '六']);
  });

  it('shows all original paragraphs on one side when the other side is zero', () => {
    for (const [ratio, expectedMine] of [[{ left: 0, right: 2 }, true], [{ left: 2, right: 0 }, false]] as const) {
      const html = renderToStaticMarkup(<ConversationChapter chapter={chapters[0]} chapterIndex={0} precedingParagraphs={0} ratio={ratio} />);
      const document = new DOMParser().parseFromString(html, 'text/html');
      expect([...document.querySelectorAll('.conversation-row')].map((row) => row.classList.contains('conversation-row--mine'))).toEqual([expectedMine, expectedMine]);
      expect([...document.querySelectorAll('.conversation-bubble')].map((bubble) => bubble.textContent)).toEqual(chapters[0].paragraphs);
    }
  });
});
