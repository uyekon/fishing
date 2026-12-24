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

  it('uses nested NCX anchors to split a single XHTML while preserving spine order', async () => {
    const zip = new JSZip();
    zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="OPS/content.opf"/></rootfiles></container>');
    zip.file('OPS/content.opf', '<package xmlns:dc="http://purl.org/dc/elements/1.1/"><metadata><dc:title>测试目录</dc:title></metadata><manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="a" href="Text/a.xhtml"/><item id="b" href="Text/b.xhtml"/><item id="skip" href="Text/skip.xhtml"/></manifest><spine toc="ncx"><itemref idref="a"/><itemref idref="skip" linear="no"/><itemref idref="b"/></spine></package>');
    zip.file('OPS/toc.ncx', '<ncx><navMap><navPoint><navLabel><text>第一部</text></navLabel><content src="Text/a.xhtml#part"/><navPoint><navLabel><text>1</text></navLabel><content src="Text/a.xhtml#one"/></navPoint><navPoint><navLabel><text>2</text></navLabel><content src="Text/a.xhtml#two"/></navPoint></navPoint><navPoint><navLabel><text>尾声</text></navLabel><content src="Text/b.xhtml"/></navPoint></navMap></ncx>');
    zip.file('OPS/Text/a.xhtml', '<html><body><p id="part">部标题</p><p id="one">一</p><p>正文一</p><p id="two">二</p><p>正文二</p></body></html>');
    zip.file('OPS/Text/b.xhtml', '<html><body><p>尾声正文</p></body></html>');
    zip.file('OPS/Text/skip.xhtml', '<html><body><p>不读这一页</p></body></html>');
    const parsed = await parseEpub(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(parsed.chapters).toEqual([
      { title: '第一部', paragraphs: ['部标题'] },
      { title: '1', paragraphs: ['一', '正文一'] },
      { title: '2', paragraphs: ['二', '正文二'] },
      { title: '尾声', paragraphs: ['尾声正文'] },
    ]);
    expect(parsed.navigation).toEqual([
      { title: '第一部', chapterIndex: 0, path: 'OPS/Text/a.xhtml', anchor: 'part', children: [{ title: '1', chapterIndex: 1, path: 'OPS/Text/a.xhtml', anchor: 'one', children: [] }, { title: '2', chapterIndex: 2, path: 'OPS/Text/a.xhtml', anchor: 'two', children: [] }] },
      { title: '尾声', chapterIndex: 3, path: 'OPS/Text/b.xhtml', anchor: '', children: [] },
    ]);
    expect(parsed.chapters.flatMap((chapter) => chapter.paragraphs)).not.toContain('不读这一页');
  });

  it('prefers EPUB 3 nav.xhtml and falls back to spine for malformed navigation', async () => {
    const zip = new JSZip();
    zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="O/book.opf"/></rootfiles></container>');
    zip.file('O/book.opf', '<package version="3.0"><manifest><item id="nav" href="nav.xhtml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="a" href="Text/a.xhtml"/></manifest><spine toc="ncx"><itemref idref="a"/></spine></package>');
    zip.file('O/nav.xhtml', '<html xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="Text/a.xhtml#start">导航标题</a><ol><li><a href="Text/a.xhtml#next">子目录</a></li></ol></li></ol></nav></body></html>');
    zip.file('O/toc.ncx', '<ncx><navMap><navPoint><navLabel><text>旧目录</text></navLabel><content src="Text/a.xhtml"/></navPoint></navMap></ncx>');
    zip.file('O/Text/a.xhtml', '<html><body><p id="start">开头</p><p id="next">继续</p></body></html>');
    const first = await parseEpub(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(first.chapters.map((chapter) => chapter.title)).toEqual(['导航标题', '子目录']);
    expect(first.navigation?.[0].children[0].chapterIndex).toBe(1);
    zip.file('O/nav.xhtml', '<html><body><nav><ol></ol></nav></body></html>');
    const second = await parseEpub(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(second.chapters).toEqual([{ title: '旧目录', paragraphs: ['开头', '继续'] }]);
    zip.file('O/toc.ncx', '<broken');
    const third = await parseEpub(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(third.navigation).toBeUndefined();
    expect(third.chapters).toEqual([{ title: '第 1 节', paragraphs: ['开头', '继续'] }]);
  });

  it('preserves unlinked spine text and maps anchors nested inside readable paragraphs', async () => {
    const zip = new JSZip();
    zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="O/book.opf"/></rootfiles></container>');
    zip.file('O/book.opf', '<package><manifest><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="a" href="a.xhtml"/><item id="b" href="b.xhtml"/></manifest><spine toc="ncx"><itemref idref="a"/><itemref idref="b"/></spine></package>');
    zip.file('O/toc.ncx', '<ncx><navMap><navPoint><navLabel><text>后半</text></navLabel><content src="a.xhtml#second"/></navPoint></navMap></ncx>');
    zip.file('O/a.xhtml', '<html><body><p>未列入导航的开头</p><p><span id="second">锚点</span>后半正文</p></body></html>');
    zip.file('O/b.xhtml', '<html><body><p>未列入导航的尾页</p></body></html>');
    const parsed = await parseEpub(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(parsed.chapters).toEqual([
      { title: '第 1 节', paragraphs: ['未列入导航的开头'] },
      { title: '后半', paragraphs: ['锚点后半正文'] },
      { title: '第 3 节', paragraphs: ['未列入导航的尾页'] },
    ]);
    expect(parsed.navigation?.map((entry) => entry.chapterIndex)).toEqual([0, 1, 2]);
  });

  it('uses NCX first for EPUB 2 even when a nav item is also present', async () => {
    const zip = new JSZip();
    zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="O/book.opf"/></rootfiles></container>');
    zip.file('O/book.opf', '<package version="2.0"><manifest><item id="nav" href="nav.xhtml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="a" href="a.xhtml"/></manifest><spine toc="ncx"><itemref idref="a"/></spine></package>');
    zip.file('O/nav.xhtml', '<html xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="a.xhtml">NAV</a></li></ol></nav></body></html>');
    zip.file('O/toc.ncx', '<ncx><navMap><navPoint><navLabel><text>NCX</text></navLabel><content src="a.xhtml"/></navPoint></navMap></ncx>');
    zip.file('O/a.xhtml', '<html><body><p>原文</p></body></html>');
    const parsed = await parseEpub(await zip.generateAsync({ type: 'arraybuffer' }));
    expect(parsed.chapters[0].title).toBe('NCX');
  });
});
