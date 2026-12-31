import { describe, expect, it } from 'vitest';
import {
  addOrReplaceHighlight,
  addOrReplaceHighlights,
  formatHighlightsMarkdown,
  removeHighlight,
  splitParagraphSegments,
  updateHighlight,
  type Highlight,
} from './highlights';

const base: Highlight = {
  id: 'h1',
  chapterIndex: 0,
  paragraphIndex: 0,
  start: 2,
  end: 5,
  text: '234',
  style: 'highlight',
  createdAt: 100,
};

describe('highlights', () => {
  it('splits paragraph text into plain and marked segments', () => {
    const segments = splitParagraphSegments('0123456789', [
      base,
      { ...base, id: 'h2', start: 7, end: 9, text: '78', style: 'underline' },
    ]);
    expect(segments.map((s) => ({ text: s.text, style: s.highlight?.style }))).toEqual([
      { text: '01', style: undefined },
      { text: '234', style: 'highlight' },
      { text: '56', style: undefined },
      { text: '78', style: 'underline' },
      { text: '9', style: undefined },
    ]);
  });

  it('replaces overlapping highlights in the same paragraph and supports update/remove', () => {
    const replaced = addOrReplaceHighlight([base], {
      ...base,
      id: 'h2',
      start: 4,
      end: 8,
      text: '4567',
      style: 'underline',
    });
    expect(replaced).toHaveLength(1);
    expect(replaced[0].id).toBe('h2');

    const updated = updateHighlight(replaced, 'h2', { note: '重要段落', style: 'highlight' });
    expect(updated[0].note).toBe('重要段落');
    expect(updated[0].style).toBe('highlight');

    expect(removeHighlight(updated, 'h2')).toEqual([]);

    const batch = addOrReplaceHighlights([], [
      { ...base, id: 'b1', paragraphIndex: 0, start: 0, end: 2, text: '01' },
      { ...base, id: 'b2', paragraphIndex: 1, start: 0, end: 3, text: 'abc' },
    ]);
    expect(batch.map((item) => item.id)).toEqual(['b1', 'b2']);
  });

  it('formats highlights grouped by chapter into Markdown notes', () => {
    const md = formatHighlightsMarkdown(
      '对话 01',
      [{ title: '第一章', paragraphs: ['第一段原文内容'] }, { title: '第二章', paragraphs: ['第二段原文内容'] }],
      [
        { ...base, chapterIndex: 1, paragraphIndex: 0, start: 0, end: 4, text: '第二段原', style: 'underline', note: '值得再看' },
        { ...base, chapterIndex: 0, paragraphIndex: 0, start: 0, end: 4, text: '第一段原', style: 'highlight' },
      ],
      new Date('2026-12-31T00:00:00Z'),
    );
    expect(md).toContain('# 对话 01 · 笔记导出');
    expect(md).toContain('导出日期：2026-12-31 · 共 2 条标注');
    expect(md).toContain('## 第一章');
    expect(md).toContain('> 第一段原');
    expect(md).toContain('## 第二章');
    expect(md).toContain('- **笔记**（划线）：值得再看');
  });
});
