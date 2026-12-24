import { ArrowUpRight, BookOpenText, ChevronDown, ChevronRight, Library, PanelLeftClose, Plus, Settings2, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Book } from '../lib/book';
import { ActionButton, IconButton } from './Buttons';

type Props = {
  books: Book[];
  selectedId: string;
  onSelect: (id: string) => void;
  onImport: () => void;
  onRemove: (id: string) => void;
  onChooseChapter: (index: number) => void;
  open: boolean;
  onClose: () => void;
  discreet?: boolean;
  onSettings?: () => void;
};

export function Sidebar({ books, selectedId, onSelect, onImport, onRemove, onChooseChapter, open, onClose, discreet = false, onSettings }: Props) {
  const [showChapters, setShowChapters] = useState(false);
  const selected = books.find((book) => book.id === selectedId);
  return (
    <>
      {open && <button className="mobile-scrim" aria-label="关闭侧栏" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`} aria-label={discreet ? '会话与记录' : '书架与章节导航'}>
        <div className="sidebar-top">
          <div className="brand-row"><div className="brand-mark" aria-hidden="true"><BookOpenText size={19} strokeWidth={2} /></div><span className="brand-name">{discreet ? '工作台' : '隐读'}{!discreet && <span className="brand-period">.</span>}</span><IconButton className="sidebar-close" label="关闭侧栏" icon={<PanelLeftClose size={18} />} onClick={onClose} /></div>
          <ActionButton className="new-book-button" onClick={() => { onImport(); onClose(); }}><Plus size={17} aria-hidden="true" /> {discreet ? '新建对话' : '导入一本书'} <ArrowUpRight className="new-book-arrow" size={16} aria-hidden="true" /></ActionButton>
        </div>
        <nav className="sidebar-nav" aria-label="书籍列表">
          <div className="sidebar-label"><Library size={14} strokeWidth={1.9} aria-hidden="true" /> {discreet ? '最近对话' : '我的书架'} <span>{books.length}</span></div>
          <div className="book-list">
            {books.map((book, bookIndex) => <div className={`book-row ${selectedId === book.id ? 'book-row--active' : ''}`} key={book.id}>
              <button className="book-select" onClick={() => { onSelect(book.id); setShowChapters(false); onClose(); }} aria-current={selectedId === book.id ? 'page' : undefined} title={discreet ? `对话 ${String(bookIndex + 1).padStart(2, '0')}` : book.title}>
                <span className="book-title">{discreet ? `对话 ${String(bookIndex + 1).padStart(2, '0')}` : book.title}</span><span className="book-subtitle">{discreet ? '继续查看' : book.id === 'built-in-sample' ? '原创试读' : `第 ${book.currentIndex + 1} / ${book.chapters.length} 章`}</span>
              </button>
              {book.id !== 'built-in-sample' && <IconButton className="book-delete" label={discreet ? `移除对话 ${bookIndex + 1}` : `移除《${book.title}》`} icon={<Trash2 size={15} />} onClick={() => onRemove(book.id)} />}
            </div>)}
          </div>
          {selected && <div className="chapters-group">
            <button className="chapters-toggle" onClick={() => setShowChapters((value) => !value)} aria-expanded={showChapters}><span>{discreet ? '消息记录' : '章节目录'}</span><span className="chapters-count">{selected.chapters.length}</span>{showChapters ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>
            {showChapters && <div className="chapter-list">{selected.chapters.map((chapter, index) => <button key={index} className={`chapter-link ${index === selected.currentIndex ? 'chapter-link--active' : ''}`} title={discreet ? `片段 ${index + 1}` : chapter.title} aria-current={index === selected.currentIndex ? 'location' : undefined} onClick={() => { onChooseChapter(index); onClose(); }}><span>{String(index + 1).padStart(2, '0')}</span><span className="chapter-link-title">{discreet ? `片段 ${index + 1}` : chapter.title}</span></button>)}</div>}
          </div>}
        </nav>
        <div className="sidebar-bottom">{discreet ? <button className="sidebar-settings" onClick={() => { onClose(); onSettings?.(); }}><Settings2 size={18} aria-hidden="true" /><span>设置</span></button> : <><ShieldCheck className="sidebar-footer-mark" size={18} aria-hidden="true" /><div><strong>只属于你的阅读角落</strong><span>书籍仅保存在这台设备上</span></div></>}</div>
      </aside>
    </>
  );
}
