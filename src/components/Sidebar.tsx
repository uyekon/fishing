import { ArrowUpRight, Check, ChevronDown, ChevronRight, Library, PanelLeftClose, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { Book } from '../lib/book';
import { conversationName } from '../lib/conversations';
import type { NavigationItem } from '../lib/epubNavigation';
import { ActionButton, IconButton } from './Buttons';
import { SharkMark } from './SharkMark';

type Props = {
  books: Book[];
  selectedId: string;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, name: string) => Promise<boolean>;
  onRemove: (id: string) => void;
  onChooseChapter: (index: number) => void;
  open: boolean;
  onClose: () => void;
  discreet?: boolean;
  onSettings?: () => void;
};

export function Sidebar({ books, selectedId, onSelect, onNew, onRename, onRemove, onChooseChapter, open, onClose, discreet = false, onSettings }: Props) {
  const [showChapters, setShowChapters] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [renameError, setRenameError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const selected = books.find((book) => book.id === selectedId);
  async function submitRename() {
    const name = draft.trim();
    if (!editingId || renaming) return;
    if (!name || name.length > 60) { setRenameError('请输入 1–60 个字符的会话名。'); return; }
    setRenaming(true);
    const saved = await onRename(editingId, name);
    setRenaming(false);
    if (saved) { setEditingId(null); setRenameError(''); }
    else setRenameError('无法保存会话名，请检查浏览器存储权限。');
  }
  function renderNavigation(items: NavigationItem[], depth = 0, parentKey = ''): ReactNode {
    return items.map((entry, index) => {
      const key = `${selectedId}:${parentKey}/${index}`;
      const open = expanded[key] ?? entry.children.some((child) => child.chapterIndex === selected?.currentIndex);
      return <div className="toc-entry" key={key}>
      <button className={`chapter-link chapter-link--depth-${Math.min(depth, 3)} ${entry.chapterIndex === selected?.currentIndex ? 'chapter-link--active' : ''}`} title={entry.title} aria-current={entry.chapterIndex === selected?.currentIndex ? 'location' : undefined} onClick={() => { onChooseChapter(entry.chapterIndex); onClose(); }}>
        <span className="chapter-link-title">{entry.title}</span>
      </button>
      {entry.children.length > 0 && <><button className="toc-toggle" aria-label={`${open ? '收起' : '展开'} ${entry.title} 的子目录`} aria-expanded={open} onClick={() => setExpanded((value) => ({ ...value, [key]: !open }))}>{open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</button>{open && <div className="toc-children">{renderNavigation(entry.children, depth + 1, `${parentKey}/${index}`)}</div>}</>}
    </div>;
    });
  }
  return (
    <>
      {open && <button className="mobile-scrim" aria-label="关闭侧栏" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`} aria-label="我的对话">
        <div className="sidebar-top">
          <div className="brand-row"><div className="brand-mark" aria-hidden="true"><SharkMark /></div><span className="brand-name">DeepSought</span><IconButton className="sidebar-close" label="关闭侧栏" icon={<PanelLeftClose size={18} />} onClick={onClose} /></div>
          <ActionButton className="new-book-button" onClick={() => { onNew(); onClose(); }}><Plus size={17} aria-hidden="true" /> 新建对话 <ArrowUpRight className="new-book-arrow" size={16} aria-hidden="true" /></ActionButton>
        </div>
        <nav className="sidebar-nav" aria-label="会话列表" tabIndex={0}>
          <div className="sidebar-label"><Library size={14} strokeWidth={1.9} aria-hidden="true" /> 我的对话 <span>{books.length}</span></div>
          <div className="book-list">
            {books.map((book) => <div className={`book-row ${selectedId === book.id ? 'book-row--active' : ''}`} key={book.id}>
              {editingId === book.id ? <form className="rename-form" onSubmit={(event) => { event.preventDefault(); void submitRename(); }}>
                <input autoFocus aria-label="会话名称" aria-invalid={Boolean(renameError)} maxLength={60} value={draft} onChange={(event) => { setDraft(event.target.value); setRenameError(''); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setEditingId(null); } }} disabled={renaming} />
                <IconButton label="保存名称" icon={<Check size={15} />} type="submit" disabled={renaming} />
                <IconButton label="取消重命名" icon={<X size={15} />} type="button" onClick={() => { setEditingId(null); setRenameError(''); }} disabled={renaming} />
                {renameError && <span className="rename-error" role="alert">{renameError}</span>}
              </form> : <>
                <button className="book-select" onClick={() => { onSelect(book.id); setShowChapters(false); onClose(); }} aria-current={selectedId === book.id ? 'page' : undefined} title={conversationName(book)}>
                  <span className="book-title">{conversationName(book)}</span>{!discreet && <span className="book-subtitle">{book.chapters.length ? '继续对话' : '空对话'}</span>}
                </button>
                <IconButton className="book-rename" label={`重命名${conversationName(book)}`} icon={<Pencil size={15} />} onClick={() => { setEditingId(book.id); setDraft(conversationName(book)); setRenameError(''); }} />
                {book.id !== 'built-in-sample' && <IconButton className="book-delete" label={`移除${conversationName(book)}`} icon={<Trash2 size={15} />} onClick={() => onRemove(book.id)} />}
              </>}
            </div>)}
          </div>
          {selected && <div className="chapters-group">
            <button className="chapters-toggle" onClick={() => setShowChapters((value) => !value)} aria-expanded={showChapters}><span>消息记录</span><span className="chapters-count">{selected.chapters.length}</span>{showChapters ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>
            {showChapters && <div className="chapter-list" tabIndex={0} role="region" aria-label="章节目录">{selected.navigation ? renderNavigation(selected.navigation) : selected.chapters.map((chapter, index) => <button key={index} className={`chapter-link ${index === selected.currentIndex ? 'chapter-link--active' : ''}`} title={chapter.title} aria-current={index === selected.currentIndex ? 'location' : undefined} onClick={() => { onChooseChapter(index); onClose(); }}><span>{String(index + 1).padStart(2, '0')}</span><span className="chapter-link-title">{chapter.title}</span></button>)}</div>}
          </div>}
        </nav>
        <div className="sidebar-bottom"><button className="sidebar-settings" onClick={() => { onClose(); onSettings?.(); }}><Settings2 size={18} aria-hidden="true" /><span>设置</span></button></div>
      </aside>
    </>
  );
}
