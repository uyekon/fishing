export type NavigationItem = { title: string; chapterIndex: number; children: NavigationItem[]; path?: string; anchor?: string };
export type NavigationSource = { title: string; path: string; anchor: string; children: NavigationSource[]; chapterIndex?: number };

function childrenNamed(element: Element, name: string): Element[] {
  return Array.from(element.children).filter((child) => child.localName === name);
}

function firstNamed(element: Element, name: string): Element | undefined {
  return childrenNamed(element, name)[0];
}

function text(element: Element | undefined): string {
  return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export function resolveEpubHref(base: string, href: string): { path: string; anchor: string } | null {
  if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return null;
  const [rawPath, rawAnchor = ''] = href.split('#', 2);
  let pathPart: string;
  let anchor: string;
  try {
    pathPart = decodeURIComponent(rawPath.split('?')[0]);
    anchor = decodeURIComponent(rawAnchor);
  } catch { return null; }
  const parts = base.split('/').slice(0, -1);
  for (const segment of pathPart.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(segment);
  }
  return { path: parts.join('/'), anchor };
}

export function parseNcxNavigation(document: Document, ncxPath: string): NavigationSource[] {
  const navMap = Array.from(document.getElementsByTagName('*')).find((node) => node.localName === 'navMap');
  if (!navMap) return [];
  function points(parent: Element): NavigationSource[] {
    return childrenNamed(parent, 'navPoint').flatMap((point) => {
      const label = text(firstNamed(firstNamed(point, 'navLabel') ?? point, 'text'));
      const src = firstNamed(point, 'content')?.getAttribute('src') ?? '';
      const target = resolveEpubHref(ncxPath, src);
      const children = points(point);
      return target && label ? [{ title: label, ...target, children }] : children;
    });
  }
  return points(navMap);
}

export function parseNavXhtml(document: Document, navPath: string): NavigationSource[] {
  const nav = Array.from(document.getElementsByTagName('*')).find((node) => {
    if (node.localName !== 'nav') return false;
    const type = node.getAttributeNS('http://www.idpf.org/2007/ops', 'type') ?? node.getAttribute('epub:type') ?? node.getAttribute('type') ?? '';
    return type.split(/\s+/).includes('toc');
  });
  if (!nav) return [];
  function items(list: Element): NavigationSource[] {
    return childrenNamed(list, 'li').flatMap((item) => {
      const link = firstNamed(item, 'a');
      const nested = firstNamed(item, 'ol') ?? firstNamed(item, 'ul');
      const children = nested ? items(nested) : [];
      const target = resolveEpubHref(navPath, link?.getAttribute('href') ?? '');
      const label = text(link);
      return target && label ? [{ title: label, ...target, children }] : children;
    });
  }
  const root = firstNamed(nav, 'ol') ?? firstNamed(nav, 'ul');
  return root ? items(root) : [];
}

export function flattenNavigation(items: NavigationSource[]): NavigationSource[] {
  return items.flatMap((item) => [item, ...flattenNavigation(item.children)]);
}

export function resolvedNavigation(items: NavigationSource[]): NavigationItem[] {
  return items.flatMap((item) => {
    const children = resolvedNavigation(item.children);
    return item.chapterIndex === undefined ? children : [{ title: item.title, chapterIndex: item.chapterIndex, children, path: item.path, anchor: item.anchor }];
  });
}

export function fillNavigationGaps(chapters: { title: string }[], navigation: NavigationSource[]): NavigationItem[] | undefined {
  const toc = resolvedNavigation(navigation);
  if (!toc.length) return undefined;
  const indexed = new Set(flattenNavigation(navigation).filter((entry) => entry.chapterIndex !== undefined).map((entry) => entry.chapterIndex));
  for (let index = 0; index < chapters.length; index++) {
    if (indexed.has(index)) continue;
    const nextRoot = toc.findIndex((entry) => entry.chapterIndex > index);
    toc.splice(nextRoot < 0 ? toc.length : nextRoot, 0, { title: chapters[index].title, chapterIndex: index, children: [] });
  }
  return toc;
}
