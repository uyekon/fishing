import type { Chapter } from './book';

export type HighlightStyle = 'highlight' | 'underline';

export type Highlight = {
  id: string;
  chapterIndex: number;
  paragraphIndex: number;
  start: number;
  end: number;
  text: string;
  style: HighlightStyle;
  note?: string;
  createdAt: number;
};

export type TextSegment = {
  text: string;
  highlight?: Highlight;
};

export function sortHighlights(items: Highlight[]): Highlight[] {
  return [...items].sort((a, b) => (
    a.chapterIndex - b.chapterIndex
    || a.paragraphIndex - b.paragraphIndex
    || a.start - b.start
    || a.end - b.end
    || a.createdAt - b.createdAt
  ));
}

export function splitParagraphSegments(text: string, items: Highlight[]): TextSegment[] {
  if (!text || items.length === 0) return text ? [{ text }] : [];
  const valid = items
    .map((item) => ({
      ...item,
      start: Math.max(0, Math.min(text.length, item.start)),
      end: Math.max(0, Math.min(text.length, item.end)),
    }))
    .filter((item) => item.end > item.start)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  if (valid.length === 0) return [{ text }];

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const item of valid) {
    if (item.end <= cursor) continue;
    const start = Math.max(cursor, item.start);
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start) });
    }
    segments.push({ text: text.slice(start, item.end), highlight: item });
    cursor = item.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }
  return segments;
}

export function addOrReplaceHighlight(existing: Highlight[], incoming: Highlight): Highlight[] {
  const filtered = existing.filter((item) => !(
    item.chapterIndex === incoming.chapterIndex
    && item.paragraphIndex === incoming.paragraphIndex
    && Math.max(item.start, incoming.start) < Math.min(item.end, incoming.end)
  ));
  return sortHighlights([...filtered, incoming]);
}

export function addOrReplaceHighlights(existing: Highlight[], incoming: Highlight[]): Highlight[] {
  return incoming.reduce((acc, item) => addOrReplaceHighlight(acc, item), existing);
}

export function updateHighlight(
  existing: Highlight[],
  id: string,
  patch: Partial<Pick<Highlight, 'style' | 'note'>>,
): Highlight[] {
  return existing.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function removeHighlight(existing: Highlight[], id: string): Highlight[] {
  return existing.filter((item) => item.id !== id);
}

export function formatHighlightsMarkdown(
  conversationLabel: string,
  chapters: Chapter[],
  highlights: Highlight[],
  exportedAt = new Date(),
): string {
  const sorted = sortHighlights(highlights);
  const dateLabel = exportedAt.toISOString().slice(0, 10);
  const lines: string[] = [
    `# ${conversationLabel} · 笔记导出`,
    '',
    `> 导出日期：${dateLabel} · 共 ${sorted.length} 条标注`,
    '',
  ];

  let lastChapter = -1;
  for (const item of sorted) {
    if (item.chapterIndex !== lastChapter) {
      lastChapter = item.chapterIndex;
      const chapterTitle = chapters[item.chapterIndex]?.title ?? `片段 ${item.chapterIndex + 1}`;
      lines.push(`## ${chapterTitle}`, '');
    }
    const kind = item.style === 'underline' ? '划线' : '高亮';
    const quoted = item.text.replace(/\n/g, '\n> ');
    lines.push(`> ${quoted}`, '');
    if (item.note?.trim()) {
      lines.push(`- **笔记**（${kind}）：${item.note.trim()}`, '');
    } else {
      lines.push(`- *${kind}*`, '');
    }
  }

  return lines.join('\n').trimEnd() + '\n';
}
