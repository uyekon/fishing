import JSZip from 'jszip';
import { fillNavigationGaps, flattenNavigation, parseNavXhtml, parseNcxNavigation, resolveEpubHref, type NavigationItem, type NavigationSource } from './epubNavigation';
import type { Highlight } from './highlights';
import type { ReadingProgress } from './readingProgress';

export type Chapter = { title: string; paragraphs: string[] };
export type Book = {
  id: string;
  title: string;
  conversationName?: string;
  source: string;
  chapters: Chapter[];
  navigation?: NavigationItem[];
  currentIndex: number;
  readingProgress?: ReadingProgress;
  highlights?: Highlight[];
  importedAt: number;
};

const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_CHARS = 5_000_000;
const CHAPTER_HEADING = /^(?:第[零一二三四五六七八九十百千万两\d]+[章节回卷部篇集][\s　.:：、-]*.{0,48}|(?:chapter|part)\s+[\divxlc]+(?:[\s:：.\-]+.{0,60})?)$/i;

export function cleanParagraph(text: string): string {
  return text.replace(/\u00a0/g, ' ').replace(/[\t\f\v ]+/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
}

export function parseText(content: string, title: string): Chapter[] {
  const lines = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const chapters: Chapter[] = [];
  let current: Chapter = { title: '正文', paragraphs: [] };
  let paragraphLines: string[] = [];
  let length = 0;

  function flush() {
    // Keep the author's line breaks instead of inventing spaces or joining words.
    const paragraph = paragraphLines.join('\n');
    if (paragraph) {
      length += paragraph.length;
      if (length > MAX_TEXT_CHARS) throw new Error('书籍正文超过 500 万字，请拆分后再导入。');
      current.paragraphs.push(paragraph);
    }
    paragraphLines = [];
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (CHAPTER_HEADING.test(trimmed)) {
      flush();
      if (current.paragraphs.length) chapters.push(current);
      current = { title: trimmed, paragraphs: [] };
    } else if (!trimmed) {
      flush();
    } else {
      paragraphLines.push(trimmed);
    }
  }
  flush();
  if (current.paragraphs.length) chapters.push(current);
  if (!chapters.length) throw new Error('未找到可阅读的正文，请检查文件内容。');
  // A book without recognized headings stays as one chapter; title remains metadata.
  return chapters.map((chapter) => ({ ...chapter, title: chapter.title === '正文' ? title : chapter.title }));
}

function xml(source: string, kind: DOMParserSupportedType): Document {
  const doc = new DOMParser().parseFromString(source, kind);
  if (doc.getElementsByTagName('parsererror').length) throw new Error('EPUB 的目录或章节 XML 无法解析。');
  return doc;
}

function textOf(element: Element | null | undefined): string {
  return element?.textContent ? cleanParagraph(element.textContent) : '';
}

export async function parseEpub(buffer: ArrayBuffer): Promise<{ title: string; chapters: Chapter[]; navigation?: NavigationItem[] }> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('EPUB 文件已损坏或不是有效的 EPUB。');
  }
  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) throw new Error('EPUB 缺少 META-INF/container.xml。');
  const container = xml(await containerFile.async('string'), 'application/xml');
  const opfPath = container.getElementsByTagName('rootfile')[0]?.getAttribute('full-path');
  if (!opfPath || !zip.file(opfPath)) throw new Error('EPUB 缺少书籍目录文件。');
  const opf = xml(await zip.file(opfPath)!.async('string'), 'application/xml');
  const title = textOf(opf.getElementsByTagName('dc:title')[0]) || textOf(opf.getElementsByTagName('title')[0]);
  const manifest = new Map<string, { path: string; properties: string; mediaType: string }>();
  for (const item of Array.from(opf.getElementsByTagName('manifest')[0]?.getElementsByTagName('item') ?? [])) {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    const target = href ? resolveEpubHref(opfPath, href) : null;
    if (id && target) manifest.set(id, { path: target.path, properties: item.getAttribute('properties') ?? '', mediaType: item.getAttribute('media-type') ?? '' });
  }
  const spineElement = opf.getElementsByTagName('spine')[0];
  const spine = Array.from(spineElement?.getElementsByTagName('itemref') ?? []);
  let navigation: NavigationSource[] = [];
  const navItem = Array.from(manifest.values()).find((item) => item.properties.split(/\s+/).includes('nav'));
  const isEpub3 = (opf.documentElement.getAttribute('version') ?? '').startsWith('3');
  const ncxItem = manifest.get(spineElement?.getAttribute('toc') ?? '') ?? Array.from(manifest.values()).find((item) => item.mediaType === 'application/x-dtbncx+xml');
  for (const item of isEpub3 ? [navItem, ncxItem] : [ncxItem, navItem]) {
    if (!item || !zip.file(item.path)) continue;
    try {
      const doc = xml(await zip.file(item.path)!.async('string'), 'application/xml');
      navigation = item === navItem ? parseNavXhtml(doc, item.path) : parseNcxNavigation(doc, item.path);
      if (navigation.length) break;
    } catch { /* Malformed navigation falls back to the next index or spine. */ }
  }
  const targets = flattenNavigation(navigation);
  const targetsByPath = new Map<string, NavigationSource[]>();
  for (const target of targets) targetsByPath.set(target.path, [...(targetsByPath.get(target.path) ?? []), target]);
  const chapters: Chapter[] = [];
  let total = 0;
  for (const item of spine) {
    if (item.getAttribute('linear') === 'no') continue;
    const path = manifest.get(item.getAttribute('idref') ?? '')?.path;
    const entry = path ? zip.file(path) : null;
    if (!entry) continue;
    const source = await entry.async('string');
    if (source.length > MAX_TEXT_CHARS || total + source.length > MAX_TEXT_CHARS * 3) {
      throw new Error('EPUB 正文过大，请拆分后再导入。');
    }
    const chapterDoc = xml(source, 'application/xhtml+xml');
    const body = chapterDoc.getElementsByTagName('body')[0];
    if (!body) continue;
    for (const ignored of Array.from(body.querySelectorAll('script, style, nav, aside, svg, math'))) ignored.remove();
    const heading = textOf(body.querySelector('h1, h2, h3'));
    const elements = Array.from(body.querySelectorAll('p, blockquote, li, h1, h2, h3, h4, h5, h6'))
      .filter((node) => !node.parentElement?.closest('p, blockquote, li, h1, h2, h3, h4, h5, h6'))
      .filter((node) => textOf(node) && !node.closest('nav'));
    const paragraphs = elements.map(textOf);
    // Some EPUBs use bare divs instead of paragraphs.
    if (!paragraphs.length) {
      const fallback = textOf(body);
      if (fallback) paragraphs.push(fallback);
    }
    if (!paragraphs.length) continue;
    total += paragraphs.reduce((sum, paragraph) => sum + paragraph.length, 0);
    if (total > MAX_TEXT_CHARS) throw new Error('书籍正文超过 500 万字，请拆分后再导入。');
    const fallbackTitle = heading || `第 ${chapters.length + 1} 节`;
    const starts = new Map<number, NavigationSource[]>();
    const readableById = new Map<string, number>();
    for (let index = 0; index < elements.length; index++) {
      const element = elements[index];
      if (element.id) readableById.set(element.id, index);
      for (const descendant of Array.from(element.querySelectorAll('[id]'))) readableById.set(descendant.id, index);
    }
    for (const target of targetsByPath.get(path ?? '') ?? []) {
      let index = 0;
      if (target.anchor) {
        const readable = readableById.get(target.anchor);
        if (readable === undefined) continue;
        index = readable;
      }
      starts.set(index, [...(starts.get(index) ?? []), target]);
    }
    const offsets = Array.from(new Set([0, ...starts.keys()])).sort((a, b) => a - b);
    for (let position = 0; position < offsets.length; position++) {
      const start = offsets[position];
      const end = offsets[position + 1] ?? paragraphs.length;
      if (end <= start) continue;
      const chapterIndex = chapters.length;
      const atStart = starts.get(start) ?? [];
      for (const point of atStart) point.chapterIndex = chapterIndex;
      chapters.push({ title: atStart[0]?.title || fallbackTitle, paragraphs: paragraphs.slice(start, end) });
    }
  }
  if (!chapters.length) throw new Error('EPUB 中没有可阅读的正文。');
  const toc = fillNavigationGaps(chapters, navigation);
  if (toc) return { title, chapters, navigation: toc };
  return { title, chapters };
}

export async function parseBookFile(file: File): Promise<Book> {
  if (file.size > MAX_FILE_BYTES) throw new Error('文件不能超过 20 MB，请拆分书籍后再导入。');
  if (!file.size) throw new Error('文件为空，请选择有正文的 TXT 或 EPUB。');
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension !== 'txt' && extension !== 'epub') throw new Error('目前仅支持 .txt 和 .epub 文件。');
  const buffer = await file.arrayBuffer();
  const fallbackTitle = file.name.replace(/\.[^.]+$/, '').trim() || '未命名书籍';
  let title = fallbackTitle;
  let chapters: Chapter[];
  if (extension === 'epub') {
    const parsed = await parseEpub(buffer);
    title = parsed.title || fallbackTitle;
    chapters = parsed.chapters;
    return { id: crypto.randomUUID(), title, source: file.name, chapters, navigation: parsed.navigation, currentIndex: 0, importedAt: Date.now() };
  } else {
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      try {
        text = new TextDecoder('gb18030', { fatal: true }).decode(buffer);
      } catch {
        throw new Error('TXT 编码无法识别，请转换为 UTF-8 后重试。');
      }
    }
    chapters = parseText(text, title);
  }
  return { id: crypto.randomUUID(), title, source: file.name, chapters, currentIndex: 0, importedAt: Date.now() };
}

export function nextChapterIndex(index: number, chapterCount: number): number {
  return Math.min(index + 1, chapterCount - 1);
}
