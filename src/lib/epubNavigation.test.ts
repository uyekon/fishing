import { describe, expect, it } from 'vitest';
import { fillNavigationGaps, parseNcxNavigation, parseNavXhtml, resolveEpubHref } from './epubNavigation';

const doc = (source: string) => new DOMParser().parseFromString(source, 'application/xml');

describe('EPUB navigation', () => {
  it('resolves percent-encoded paths and fragments relative to the index', () => {
    expect(resolveEpubHref('OPS/nav/toc.ncx', '../Text/chapter%2001.xhtml#part%202')).toEqual({ path: 'OPS/Text/chapter 01.xhtml', anchor: 'part 2' });
    expect(resolveEpubHref('OPS/toc.ncx', 'https://example.com/chapter')).toBeNull();
    expect(resolveEpubHref('OPS/toc.ncx', '../../outside.xhtml')).toBeNull();
  });

  it('keeps multilevel NCX and EPUB 3 nav TOC nesting', () => {
    const ncx = parseNcxNavigation(doc('<ncx><navMap><navPoint><navLabel><text>卷</text></navLabel><content src="a.xhtml#start"/><navPoint><navLabel><text>章</text></navLabel><content src="a.xhtml#one"/></navPoint></navPoint></navMap></ncx>'), 'OPS/toc.ncx');
    expect(ncx[0].children[0]).toMatchObject({ title: '章', path: 'OPS/a.xhtml', anchor: 'one' });
    const nav = parseNavXhtml(doc('<html xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="a.xhtml#start">卷</a><ol><li><a href="a.xhtml#one">章</a></li></ol></li></ol></nav></body></html>'), 'OPS/nav.xhtml');
    expect(nav[0].children[0]).toMatchObject({ title: '章', path: 'OPS/a.xhtml', anchor: 'one' });
  });

  it('preserves spine gaps before and after a nested navigation group', () => {
    const chapterTitles = ['前文', '卷', '章', '后文'];
    const navigation = [{ title: '卷', path: 'OPS/a.xhtml', anchor: 'part', chapterIndex: 1, children: [{ title: '章', path: 'OPS/a.xhtml', anchor: 'chapter', chapterIndex: 2, children: [] }] }];
    const toc = fillNavigationGaps(chapterTitles.map((title) => ({ title })), navigation);
    expect(toc?.map((item) => item.title)).toEqual(['前文', '卷', '后文']);
    expect(toc?.[1].children[0].title).toBe('章');
    expect(fillNavigationGaps([{ title: '正文' }], [])).toBeUndefined();
  });
});
