import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { nextChapterIndex, parseBookFile, parseEpub, parseText } from './book';

describe('TXT chapters', () => {
  it('splits at chapter headings and preserves imported paragraph text', () => {
    const chapters = parseText('序言\n\n第1章 雨\n原文第一段。\n原文第二行。\n\n原文第三段。\n第2章 晴\n尾声。', '一本书');
    expect(chapters).toEqual([
      { title: '一本书', paragraphs: ['序言'] },
      { title: '第1章 雨', paragraphs: ['原文第一段。\n原文第二行。', '原文第三段。'] },
      { title: '第2章 晴', paragraphs: ['尾声。'] },
    ]);
  });

  it('keeps unmarked text in one chapter and rejects whitespace-only files', () => {
    expect(parseText('只读原文。', '我的书')).toEqual([{ title: '我的书', paragraphs: ['只读原文。'] }]);
    expect(() => parseText(' \n\n', '空书')).toThrow('未找到可阅读的正文');
  });

  it('clamps the final chapter', () => {
    expect(nextChapterIndex(0, 3)).toBe(1);
    expect(nextChapterIndex(2, 3)).toBe(2);
  });

  it('accepts GB18030 TXT bytes', async () => {
    const bytes = new Uint8Array([0xb5, 0xda, 0xd2, 0xbb, 0xd5, 0xc2, 0x0a, 0xce, 0xd2, 0xd4, 0xda, 0x0a]);
    const file = { name: '旧书.txt', size: bytes.byteLength, arrayBuffer: async () => bytes.buffer } as File;
    const result = await parseBookFile(file);
    expect(result.chapters[0].title).toBe('第一章');
    expect(result.chapters[0].paragraphs).toEqual(['我在']);
  });

  it('rejects empty, unsupported and oversized input before decoding', async () => {
    const fake = (name: string, size: number) => ({ name, size, arrayBuffer: async () => new ArrayBuffer(0) }) as File;
    await expect(parseBookFile(fake('empty.txt', 0))).rejects.toThrow('文件为空');
    await expect(parseBookFile(fake('other.pdf', 1))).rejects.toThrow('仅支持');
    await expect(parseBookFile(fake('huge.txt', 20 * 1024 * 1024 + 1))).rejects.toThrow('20 MB');
  });
});

describe('EPUB spine', () => {
  it('reads ordered XHTML chapters and excludes scripts', async () => {
    const zip = new JSZip();
    zip.file('META-INF/container.xml', '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OPS/content.opf"/></rootfiles></container>');
    zip.file('OPS/content.opf', '<?xml version="1.0"?><package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>岛上的书</dc:title></metadata><manifest><item id="one" href="Text/a.xhtml"/><item id="two" href="Text/b.xhtml"/></manifest><spine><itemref idref="one"/><itemref idref="two"/></spine></package>');
    zip.file('OPS/Text/a.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>第一章</h1><p>海风。</p><script>坏脚本</script></body></html>');
    zip.file('OPS/Text/b.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><body><h2>第二章</h2><p>灯光。</p></body></html>');
    const parsed = await parseEpub(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(parsed).toEqual({ title: '岛上的书', chapters: [
      { title: '第一章', paragraphs: ['第一章', '海风。'] },
      { title: '第二章', paragraphs: ['第二章', '灯光。'] },
    ] });
  });

  it('reports malformed archives', async () => {
    await expect(parseEpub(new Uint8Array([1, 2, 3]).buffer)).rejects.toThrow('EPUB 文件已损坏');
  });
});
