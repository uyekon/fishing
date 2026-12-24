import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConversationChapter } from './ConversationChapter';

const chapters = [
  { title: '第一章 起点', paragraphs: ['第一段原文。', '第二段原文。'] },
  { title: '第二章 续篇', paragraphs: ['第三段原文。', '第四段原文。'] },
];

describe('conversation content boundaries', () => {
  it('keeps titles in thought modules and original paragraphs in alternating bubbles only', () => {
    const html = chapters.map((chapter, index) => renderToStaticMarkup(
      <ConversationChapter chapter={chapter} chapterIndex={index} precedingParagraphs={index * 2} />,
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
});
