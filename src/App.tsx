import { BookOpenText, ChevronDown, Menu, Plus, Settings2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionButton, IconButton } from './components/Buttons';
import { ChapterMessage } from './components/ChapterMessage';
import { ConversationChapter } from './components/ConversationChapter';
import { ConversationSettings } from './components/ConversationSettings';
import { ImportDialog } from './components/ImportDialog';
import { ReaderControls } from './components/ReaderControls';
import { Sidebar } from './components/Sidebar';
import { nextChapterIndex, parseBookFile, type Book } from './lib/book';
import { DIALOG_RATIO_KEY, readDialogRatio, type DialogRatio } from './lib/dialogRatio';
import { sampleBook } from './lib/sample';
import { listBooks, removeBook, saveBook } from './lib/storage';

type Theme = 'claude' | 'gpt' | 'conversation';
const THEME_KEY = 'hidden-reader-theme';
const SELECTED_KEY = 'hidden-reader-selected';

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === 'claude' || stored === 'gpt' || stored === 'conversation' ? stored : 'conversation';
  } catch { return 'conversation'; }
}

const themeNames: Record<Theme, string> = { claude: '经典阅读视图', gpt: 'GPT 界面', conversation: 'Claude 视图' };
const nextTheme: Record<Theme, Theme> = { claude: 'gpt', gpt: 'conversation', conversation: 'claude' };

function readSelected(): string {
  try { return localStorage.getItem(SELECTED_KEY) || sampleBook.id; } catch { return sampleBook.id; }
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [books, setBooks] = useState<Book[]>([sampleBook]);
  const [selectedId, setSelectedId] = useState(readSelected);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dialogRatio, setDialogRatio] = useState<DialogRatio>(readDialogRatio);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const contentRef = useRef<HTMLElement>(null);
  const busyRef = useRef(false);
  const book = books.find((item) => item.id === selectedId) ?? books[0];
  const isConversation = theme === 'conversation';

  useEffect(() => {
    if (loading || !book) return;
    const frame = requestAnimationFrame(() => {
      const scroller = contentRef.current;
      const current = scroller?.querySelector(`[data-chapter-index="${book.currentIndex}"]`);
      if (scroller && current) {
        const top = book.currentIndex === 0 ? 0 : current.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 16;
        scroller.scrollTo({ top, behavior: 'instant' });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [book?.id, book?.currentIndex, loading]);

  useEffect(() => {
    let active = true;
    listBooks().then((stored) => {
      if (!active) return;
      const ordered = stored.filter((item) => item.id !== sampleBook.id).sort((a, b) => b.importedAt - a.importedAt);
      const savedSample = stored.find((item) => item.id === sampleBook.id);
      setBooks([...ordered, savedSample && savedSample.chapters.length === sampleBook.chapters.length ? { ...sampleBook, currentIndex: savedSample.currentIndex } : sampleBook]);
    }).catch(() => { if (active) setNotice('无法读取本地书架。请检查浏览器是否允许站点存储。'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.title = theme === 'conversation' ? '新的对话' : '隐读 · 藏在对话里的阅读时光';
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Theme still applies in memory. */ }
  }, [theme]);

  useEffect(() => {
    try { localStorage.setItem(SELECTED_KEY, selectedId); } catch { /* Selection still applies in memory. */ }
  }, [selectedId]);

  const chooseChapter = useCallback(async (index: number) => {
    if (!book || busyRef.current || index < 0 || index >= book.chapters.length || index === book.currentIndex) return;
    busyRef.current = true;
    setBusy(true);
    setNotice('');
    const updated = { ...book, currentIndex: index };
    try {
      await saveBook(updated);
      setBooks((previous) => previous.map((item) => item.id === updated.id ? updated : item));
    } catch {
      setNotice('阅读进度无法保存。请检查浏览器存储空间后重试。');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [book]);

  const nextChapter = useCallback(() => {
    if (book) void chooseChapter(nextChapterIndex(book.currentIndex, book.chapters.length));
  }, [book, chooseChapter]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || importOpen || settingsOpen || sidebarOpen || busyRef.current) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.closest('button, a, input, textarea, select, [contenteditable="true"], [role="dialog"]'))) return;
      if (book && book.currentIndex < book.chapters.length - 1) {
        event.preventDefault();
        nextChapter();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [book, importOpen, settingsOpen, sidebarOpen, nextChapter]);

  function saveDialogRatio(ratio: DialogRatio): boolean {
    try {
      localStorage.setItem(DIALOG_RATIO_KEY, JSON.stringify(ratio));
      setDialogRatio(ratio);
      setNotice('');
      return true;
    } catch {
      return false;
    }
  }

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) { if (event.key === 'Escape') setSidebarOpen(false); }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  async function importFile(file: File) {
    const parsed = await parseBookFile(file);
    try { await saveBook(parsed); }
    catch { throw new Error('书籍无法保存到浏览器。请检查剩余空间或存储权限后重试。'); }
    setBooks((previous) => [parsed, ...previous]);
    setSelectedId(parsed.id);
    setNotice('');
    contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function deleteBook(id: string) {
    const target = books.find((item) => item.id === id);
    if (!target || !window.confirm(isConversation ? '移除此会话？本浏览器保存的内容与进度将被删除。' : `从本地书架移除《${target.title}》？此操作会删除本浏览器保存的正文与阅读进度。`)) return;
    try {
      await removeBook(id);
      setBooks((previous) => previous.filter((item) => item.id !== id));
      if (selectedId === id) setSelectedId(sampleBook.id);
      setNotice('已从本地书架移除。');
    } catch { setNotice('移除失败，请检查浏览器存储权限后重试。'); }
  }

  function selectBook(id: string) {
    setSelectedId(id);
    setNotice('');
    contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  return (
    <div className="app-shell">
      <Sidebar books={books} selectedId={book?.id ?? sampleBook.id} onSelect={selectBook} onImport={() => setImportOpen(true)} onRemove={(id) => { void deleteBook(id); }} onChooseChapter={(index) => { void chooseChapter(index); }} open={sidebarOpen} onClose={() => setSidebarOpen(false)} discreet={isConversation} onSettings={() => setSettingsOpen(true)} />
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-start"><IconButton className="mobile-menu" label="打开侧栏" icon={<Menu size={20} />} onClick={() => setSidebarOpen(true)} /><span className="workspace-title">{isConversation ? '新的对话' : theme === 'claude' ? '阅读空间' : '隐读'} <ChevronDown size={14} aria-hidden="true" /></span>{!isConversation && <><span className="topbar-divider" aria-hidden="true" /><span className="workspace-book" title={book?.title}>{book?.title}</span></>}</div>
          <div className="topbar-actions"><button className="theme-switch" onClick={() => setTheme((previous) => nextTheme[previous])} aria-label={`切换到 ${themeNames[nextTheme[theme]]}`} title={`切换到 ${themeNames[nextTheme[theme]]}`}><Settings2 size={15} aria-hidden="true" /><span>{themeNames[theme]}</span><span className="switch-dots" aria-hidden="true"><i /><i /></span></button><IconButton className="topbar-add" label={isConversation ? '新建对话' : '导入书籍'} icon={<Plus size={19} />} onClick={() => setImportOpen(true)} /></div>
        </header>
        <main className="reading-scroll" ref={contentRef} id="main-content">
          <div className="reading-container">
            {loading ? <div className="state-panel" role="status"><BookOpenText size={26} aria-hidden="true" /><p>{isConversation ? '正在加载会话…' : '正在打开本地书架…'}</p></div> : book ? book.chapters.slice(0, book.currentIndex + 1).map((chapter, index) => isConversation ? <ConversationChapter key={`${book.id}:${index}`} chapter={chapter} chapterIndex={index} precedingParagraphs={book.chapters.slice(0, index).reduce((sum, previous) => sum + previous.paragraphs.length, 0)} ratio={dialogRatio} /> : <ChapterMessage key={`${book.id}:${index}`} book={book} chapter={chapter} chapterIndex={index} isSample={book.id === sampleBook.id} />) : <div className="state-panel"><BookOpenText size={30} aria-hidden="true" /><h1>还没有会话</h1><p>选择本地文件，开始新的会话。</p><ActionButton variant="primary" onClick={() => setImportOpen(true)}>新建会话</ActionButton></div>}
            {notice && <p className="status-notice" role={notice.includes('无法') || notice.includes('失败') ? 'alert' : 'status'}>{notice}</p>}
          </div>
        </main>
        {!loading && book && <ReaderControls chapterIndex={book.currentIndex} chapterCount={book.chapters.length} onNext={nextChapter} busy={busy} discreet={isConversation} />}
      </div>
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImport={importFile} discreet={isConversation} />
      <ConversationSettings open={settingsOpen} onOpenChange={setSettingsOpen} ratio={dialogRatio} onSave={saveDialogRatio} />
    </div>
  );
}
