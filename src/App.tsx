import { BookOpenText, Check, Eye, Highlighter, Menu, NotebookPen, Palette, Plus, StickyNote, Trash2, Underline, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionButton, IconButton } from './components/Buttons';
import { ChapterMessage } from './components/ChapterMessage';
import { ConversationChapter } from './components/ConversationChapter';
import { ConversationSettings } from './components/ConversationSettings';
import { ImportDialog } from './components/ImportDialog';
import { NotesDialog } from './components/NotesDialog';
import { ReaderControls } from './components/ReaderControls';
import { Sidebar } from './components/Sidebar';
import { nextChapterIndex, parseBookFile, type Book } from './lib/book';
import { conversationName, nameLegacyConversations, nextConversationName } from './lib/conversations';
import { DIALOG_RATIO_KEY, isDialogRatio, readDialogRatio, type DialogRatio } from './lib/dialogRatio';
import { EYE_CARE_KEY, readEyeCare, saveEyeCare } from './lib/eyeCare';
import { addOrReplaceHighlights, removeHighlight, updateHighlight, type Highlight, type HighlightStyle } from './lib/highlights';
import { sampleBook } from './lib/sample';
import { captureProgress, progressChanged, scrollTopForProgress, type ReadingProgress } from './lib/readingProgress';
import { readScrollbarColors, saveScrollbarColor, type ScrollbarColors, type ScrollbarTheme } from './lib/scrollbarColor';
import { applyScrollShortcut, isShortcutTargetBlocked, resolveScrollShortcut } from './lib/scrollShortcuts';
import { listBooks, removeBook, saveBook } from './lib/storage';

type Theme = ScrollbarTheme;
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
  const [eyeCare, setEyeCare] = useState<boolean>(readEyeCare);
  const [books, setBooks] = useState<Book[]>([sampleBook]);
  const [selectedId, setSelectedId] = useState(readSelected);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [selectionDraft, setSelectionDraft] = useState<{ slices: Array<{ chapterIndex: number; paragraphIndex: number; start: number; end: number; text: string }>; x: number; y: number; placeAbove: boolean } | null>(null);
  const [activeMark, setActiveMark] = useState<{ mark: Highlight; x: number; y: number; editingNote: boolean; noteText: string } | null>(null);
  const [dialogRatio, setDialogRatio] = useState<DialogRatio>(readDialogRatio);
  const [scrollbarColors, setScrollbarColors] = useState<ScrollbarColors>(readScrollbarColors);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const contentRef = useRef<HTMLElement>(null);
  const busyRef = useRef(false);
  const booksRef = useRef<Book[]>(books);
  booksRef.current = books;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const loadingRef = useRef(loading);
  loadingRef.current = loading;
  const writeQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const progressTimerRef = useRef<number | null>(null);
  const suppressScrollRef = useRef(false);
  const book = books.find((item) => item.id === selectedId) ?? books[0];
  const isConversation = theme === 'conversation';

  // 所有 IndexedDB 写入串行排队，避免滚动进度与重命名/导入/切章并发互相覆盖
  const queueSave = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const next = writeQueueRef.current.then(task, task);
    writeQueueRef.current = next.catch(() => undefined);
    return next;
  }, []);

  const replaceBook = useCallback((updated: Book) => {
    booksRef.current = booksRef.current.map((item) => item.id === updated.id ? updated : item);
    setBooks((previous) => previous.map((item) => item.id === updated.id ? updated : item));
  }, []);

  // 按当前滚动位置 capturing 章内段落锚点；无实质变化不写库
  const captureCurrentProgress = useCallback((bookId?: string) => {
    const scroller = contentRef.current;
    const target = booksRef.current.find((item) => item.id === (bookId ?? selectedIdRef.current));
    if (!scroller || !target || !target.chapters.length || loadingRef.current || suppressScrollRef.current) return;
    const next = captureProgress(scroller, target.currentIndex);
    if (!progressChanged(target.readingProgress, next)) return;
    const updated = { ...target, readingProgress: next };
    replaceBook(updated);
    void queueSave(() => saveBook(updated));
  }, [queueSave, replaceBook]);

  // 恢复阅读位置：优先按保存的章内段落锚点精确定位，旧书回退到章节顶部
  useEffect(() => {
    if (loading || !book) return;
    let innerFrame = 0;
    suppressScrollRef.current = true;
    const frame = requestAnimationFrame(() => {
      const scroller = contentRef.current;
      const current = scroller?.querySelector(`[data-chapter-index="${book.currentIndex}"]`);
      if (scroller && current) {
        const progress: ReadingProgress | undefined = book.readingProgress
            && book.readingProgress.chapterIndex <= book.currentIndex
            ? book.readingProgress : undefined;
        const top = progress
          ? scrollTopForProgress(scroller, progress)
          : (book.currentIndex === 0 ? 0 : current.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 16);
        scroller.scrollTo({ top, behavior: 'instant' });
      }
      innerFrame = requestAnimationFrame(() => {
        suppressScrollRef.current = false;
        captureCurrentProgress(); // 恢复后补判一次，防止抑制期内的真实滚动被漏存
      });
    });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(innerFrame); suppressScrollRef.current = false; };
  }, [book?.id, book?.currentIndex, loading, theme, dialogRatio, captureCurrentProgress]);

  // 滚动停止 250ms 后保存章内位置；切后台或关闭页面时立刻补存
  useEffect(() => {
    const scroller = contentRef.current;
    if (!scroller || loading) return;
    function scheduleCapture() {
      if (progressTimerRef.current) window.clearTimeout(progressTimerRef.current);
      progressTimerRef.current = window.setTimeout(() => {
        progressTimerRef.current = null;
        captureCurrentProgress();
      }, 250);
    }
    function handleScroll() {
      if (suppressScrollRef.current) {
        // 恢复定位期间的滚动不直接丢弃，等抑制解除后再补判一次
        requestAnimationFrame(() => { if (!suppressScrollRef.current) scheduleCapture(); });
        return;
      }
      scheduleCapture();
    }
    function flushOnHide() {
      if (document.visibilityState === 'hidden') {
        if (progressTimerRef.current) { window.clearTimeout(progressTimerRef.current); progressTimerRef.current = null; }
        captureCurrentProgress();
      }
    }
    function flushOnUnload() { captureCurrentProgress(); }
    scroller.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('visibilitychange', flushOnHide);
    window.addEventListener('pagehide', flushOnUnload);
    return () => {
      scroller.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', flushOnHide);
      window.removeEventListener('pagehide', flushOnUnload);
      if (progressTimerRef.current) window.clearTimeout(progressTimerRef.current);
    };
  }, [loading, captureCurrentProgress]);

  useEffect(() => {
    let active = true;
    listBooks().then(async (stored) => {
      if (!active) return;
      const ordered = stored.filter((item) => item.id !== sampleBook.id).sort((a, b) => b.importedAt - a.importedAt);
      const savedSample = stored.find((item) => item.id === sampleBook.id);
      const restoredSample = savedSample && savedSample.chapters.length === sampleBook.chapters.length ? { ...sampleBook, currentIndex: savedSample.currentIndex, readingProgress: savedSample.readingProgress, conversationName: savedSample.conversationName, highlights: savedSample.highlights } : sampleBook;
      const restored = nameLegacyConversations([...ordered, restoredSample]);
      setBooks(restored);
      setSelectedId((previous) => restored.some((item) => item.id === previous) ? previous : sampleBook.id);
      try { await Promise.all(restored.filter((item) => !stored.find((old) => old.id === item.id)?.conversationName?.trim()).map((item) => queueSave(() => saveBook(item)))); }
      catch { if (active) setNotice('会话名称无法保存。请检查浏览器存储权限。'); }
    }).catch(() => { if (active) setNotice('无法读取本地书架。请检查浏览器是否允许站点存储。'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.title = 'DeepSought';
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Theme still applies in memory. */ }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (eyeCare) root.dataset.eyeCare = 'on';
    else delete root.dataset.eyeCare;
    try { localStorage.setItem(EYE_CARE_KEY, eyeCare ? '1' : '0'); } catch { /* Eye care still applies in memory. */ }
  }, [eyeCare]);

  // 护眼模式优先使用自身低蓝光滚动条色，避免自定义亮色破坏护眼；关闭后恢复视图自定义色
  useEffect(() => {
    const root = document.documentElement;
    const override = scrollbarColors[theme];
    if (!eyeCare && override) root.style.setProperty('--scroll-thumb', override);
    else root.style.removeProperty('--scroll-thumb');
    return () => { root.style.removeProperty('--scroll-thumb'); };
  }, [scrollbarColors, theme, eyeCare]);

  function toggleEyeCare(enabled: boolean) {
    setEyeCare(enabled);
    saveEyeCare(enabled);
    setNotice('');
  }

  useEffect(() => {
    try { localStorage.setItem(SELECTED_KEY, selectedId); } catch { /* Selection still applies in memory. */ }
  }, [selectedId]);

  const chooseChapter = useCallback(async (index: number) => {
    if (!book || busyRef.current || index < 0 || index >= book.chapters.length || index === book.currentIndex) return;
    busyRef.current = true;
    setBusy(true);
    setNotice('');
    // 离开当前章前先保存精确位置，再以新章首段的锚点重置
    captureCurrentProgress();
    const latest = booksRef.current.find((item) => item.id === book.id) ?? book;
    const updated: Book = {
      ...latest,
      currentIndex: index,
      readingProgress: undefined,
    };
    replaceBook(updated);
    try {
      await queueSave(() => saveBook(updated));
    } catch {
      setNotice('阅读进度无法保存。请检查浏览器存储空间后重试。');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [book, captureCurrentProgress, queueSave, replaceBook]);

  const nextChapter = useCallback(() => {
    if (book) void chooseChapter(nextChapterIndex(book.currentIndex, book.chapters.length));
  }, [book, chooseChapter]);

  const switchTheme = useCallback(() => {
    captureCurrentProgress();
    setTheme((previous) => nextTheme[previous]);
  }, [captureCurrentProgress]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || importOpen || settingsOpen || notesOpen || sidebarOpen || busyRef.current) return;
      if (isShortcutTargetBlocked(event.target)) return;
      if (book && book.currentIndex < book.chapters.length - 1) {
        event.preventDefault();
        nextChapter();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [book, importOpen, settingsOpen, notesOpen, sidebarOpen, nextChapter]);

  useEffect(() => {
    function handleScrollShortcut(event: KeyboardEvent) {
      if (importOpen || settingsOpen || notesOpen || sidebarOpen || loading || !book || book.chapters.length === 0) return;
      if (isShortcutTargetBlocked(event.target)) return;
      const action = resolveScrollShortcut(event);
      if (!action) return;
      const scroller = contentRef.current;
      if (!scroller) return;
      event.preventDefault();
      const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      applyScrollShortcut(scroller, action, { instant: event.repeat || reducedMotion });
    }
    window.addEventListener('keydown', handleScrollShortcut);
    return () => window.removeEventListener('keydown', handleScrollShortcut);
  }, [book, importOpen, settingsOpen, notesOpen, sidebarOpen, loading]);

  function saveDialogRatio(ratio: DialogRatio): boolean {
    if (!isDialogRatio(ratio)) return false;
    try {
      localStorage.setItem(DIALOG_RATIO_KEY, JSON.stringify(ratio));
      setDialogRatio(ratio);
      setNotice('');
      return true;
    } catch {
      return false;
    }
  }

  function saveThemeScrollbarColor(color: string | null): boolean {
    if (!saveScrollbarColor(theme, color)) return false;
    setScrollbarColors(readScrollbarColors());
    setNotice('');
    return true;
  }

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        setSelectionDraft(null);
        setActiveMark(null);
      }
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, []);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('.selection-popover, [data-highlight-id]')) return;
      setActiveMark(null);
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const updateBookHighlights = useCallback((updater: (current: Highlight[]) => Highlight[]) => {
    const target = booksRef.current.find((item) => item.id === selectedIdRef.current);
    if (!target) return;
    const nextHighlights = updater(target.highlights ?? []);
    const updated: Book = { ...target, highlights: nextHighlights };
    replaceBook(updated);
    void queueSave(() => saveBook(updated)).catch(() => {
      setNotice('标注无法保存，请检查浏览器存储权限。');
    });
  }, [queueSave, replaceBook]);

  const inspectSelection = useCallback(() => {
    const scroller = contentRef.current;
    const selection = window.getSelection();
    if (!scroller || !selection || selection.isCollapsed || selection.rangeCount === 0) {
      setSelectionDraft(null);
      return;
    }
    const range = selection.getRangeAt(0);
    const paragraphs = Array.from(scroller.querySelectorAll<HTMLElement>('[data-paragraph-index]'));
    const slices: Array<{ chapterIndex: number; paragraphIndex: number; start: number; end: number; text: string }> = [];

    for (const paragraphEl of paragraphs) {
      if (!range.intersectsNode(paragraphEl)) continue;
      const chapterEl = paragraphEl.closest<HTMLElement>('[data-chapter-index]');
      if (!chapterEl) continue;

      const nodeRange = document.createRange();
      nodeRange.selectNodeContents(paragraphEl);
      if (range.compareBoundaryPoints(Range.START_TO_START, nodeRange) > 0) {
        nodeRange.setStart(range.startContainer, range.startOffset);
      }
      if (range.compareBoundaryPoints(Range.END_TO_END, nodeRange) < 0) {
        nodeRange.setEnd(range.endContainer, range.endOffset);
      }

      const preRange = document.createRange();
      preRange.selectNodeContents(paragraphEl);
      preRange.setEnd(nodeRange.startContainer, nodeRange.startOffset);
      const start = preRange.toString().length;
      const text = nodeRange.toString();
      const end = start + text.length;
      if (text.trim() && end > start) {
        slices.push({
          chapterIndex: Number(chapterEl.dataset.chapterIndex) || 0,
          paragraphIndex: Number(paragraphEl.dataset.paragraphIndex) || 0,
          start,
          end,
          text,
        });
      }
    }

    if (slices.length === 0) {
      setSelectionDraft(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const x = Math.min(window.innerWidth - 140, Math.max(140, rect.left + rect.width / 2));
    const placeAbove = rect.bottom + 64 > window.innerHeight - 72 && rect.top > 110;
    const y = placeAbove ? Math.max(76, rect.top - 10) : rect.bottom + 10;
    setSelectionDraft({ slices, x, y, placeAbove });
    setActiveMark(null);
  }, []);

  function commitSelectionMark(style: HighlightStyle, openNote = false) {
    if (!selectionDraft || selectionDraft.slices.length === 0) return;
    const now = Date.now();
    const created: Highlight[] = selectionDraft.slices.map((slice, index) => ({
      id: crypto.randomUUID(),
      chapterIndex: slice.chapterIndex,
      paragraphIndex: slice.paragraphIndex,
      start: slice.start,
      end: slice.end,
      text: slice.text,
      style,
      createdAt: now + index,
    }));
    updateBookHighlights((current) => addOrReplaceHighlights(current, created));
    window.getSelection()?.removeAllRanges();
    if (openNote) {
      setActiveMark({ mark: created[0], x: selectionDraft.x, y: selectionDraft.y, editingNote: true, noteText: '' });
    }
    setSelectionDraft(null);
  }

  function handleSelectExistingMark(mark: Highlight, anchor: HTMLElement) {
    const rect = anchor.getBoundingClientRect();
    const x = Math.min(window.innerWidth - 150, Math.max(150, rect.left + rect.width / 2));
    const y = Math.max(76, rect.top - 10);
    setSelectionDraft(null);
    setActiveMark({ mark, x, y, editingNote: false, noteText: mark.note ?? '' });
  }

  function jumpToHighlight(chapterIndex: number, paragraphIndex: number) {
    const scrollTarget = () => {
      requestAnimationFrame(() => {
        const scroller = contentRef.current;
        const target = scroller?.querySelector<HTMLElement>(`[data-chapter-index="${chapterIndex}"] [data-paragraph-index="${paragraphIndex}"]`);
        target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
    };
    if (book && chapterIndex > book.currentIndex) {
      void chooseChapter(chapterIndex).then(scrollTarget);
    } else {
      scrollTarget();
    }
  }

  async function importFile(file: File) {
    const parsed = await parseBookFile(file);
    const empty = books.find((item) => item.id === selectedId && item.chapters.length === 0);
    const imported: Book = empty ? { ...parsed, id: empty.id, importedAt: empty.importedAt, conversationName: empty.conversationName } : { ...parsed, conversationName: nextConversationName(books) };
    try { await queueSave(() => saveBook(imported)); }
    catch { throw new Error('书籍无法保存到浏览器。请检查剩余空间或存储权限后重试。'); }
    setBooks((previous) => [imported, ...previous.filter((item) => item.id !== imported.id)]);
    setSelectedId(imported.id);
    setNotice('');
    contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function createConversation() {
    if (busyRef.current || loading) return;
    const empty: Book = { id: crypto.randomUUID(), title: '', source: '', chapters: [], currentIndex: 0, importedAt: Date.now(), conversationName: nextConversationName(books) };
    busyRef.current = true;
    try {
      await queueSave(() => saveBook(empty));
      setBooks((previous) => [empty, ...previous]);
      setSelectedId(empty.id);
      setNotice('');
      contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    } catch { setNotice('新建对话失败，请检查浏览器存储权限后重试。'); }
    finally { busyRef.current = false; }
  }

  async function renameConversation(id: string, name: string): Promise<boolean> {
    const target = books.find((item) => item.id === id);
    const trimmed = name.trim();
    if (!target || !trimmed || trimmed.length > 60) return false;
    if (conversationName(target) === trimmed) return true;
    try {
      const updated = { ...target, conversationName: trimmed };
      await queueSave(() => saveBook(updated));
      replaceBook(updated);
      setNotice('');
      return true;
    } catch { setNotice('重命名失败，请检查浏览器存储权限后重试。'); return false; }
  }

  async function deleteBook(id: string) {
    const target = books.find((item) => item.id === id);
    if (!target || !window.confirm('移除此会话？本浏览器保存的内容与阅读位置将被删除。')) return;
    try {
      await queueSave(() => removeBook(id));
      setBooks((previous) => previous.filter((item) => item.id !== id));
      if (selectedId === id) setSelectedId(sampleBook.id);
      setNotice('已移除对话。');
    } catch { setNotice('移除失败，请检查浏览器存储权限后重试。'); }
  }

  function selectBook(id: string) {
    if (id === selectedIdRef.current) return;
    // 切会话前保存旧书的章内位置，并抑制归零滚动被误记为新书进度
    captureCurrentProgress(selectedIdRef.current);
    suppressScrollRef.current = true;
    setSelectedId(id);
    setNotice('');
    contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
  }

  return (
    <div className="app-shell">
      <Sidebar books={books} selectedId={book?.id ?? sampleBook.id} onSelect={selectBook} onNew={() => { void createConversation(); }} onRename={renameConversation} onRemove={(id) => { void deleteBook(id); }} onChooseChapter={(index) => { void chooseChapter(index); }} open={sidebarOpen} onClose={() => setSidebarOpen(false)} discreet={isConversation} onSettings={() => setSettingsOpen(true)} />
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-start"><IconButton className="mobile-menu" label="打开侧栏" icon={<Menu size={20} />} onClick={() => setSidebarOpen(true)} /><span className="workspace-title"><span>{book ? conversationName(book) : 'DeepSought'}</span></span></div>
          <div className="topbar-actions"><button className="theme-switch" onClick={switchTheme} aria-label={`切换到 ${themeNames[nextTheme[theme]]}`} title={`切换到 ${themeNames[nextTheme[theme]]}`}><Palette size={15} aria-hidden="true" /><span>{themeNames[theme]}</span><span className="switch-dots" aria-hidden="true"><i /><i /></span></button><IconButton className="notes-trigger" label="划线与笔记" icon={<NotebookPen size={17} />} onClick={() => setNotesOpen(true)} /><IconButton className={`eye-care-switch${eyeCare ? ' is-active' : ''}`} label={eyeCare ? '关闭护眼模式' : '开启护眼模式'} icon={<Eye size={17} />} aria-pressed={eyeCare} onClick={() => toggleEyeCare(!eyeCare)} /><IconButton className="topbar-add" label="新建对话" icon={<Plus size={19} />} onClick={() => { void createConversation(); }} /></div>
        </header>
        <main className="reading-scroll" ref={contentRef} id="main-content" tabIndex={0} aria-label="对话内容" onMouseUp={inspectSelection} onKeyUp={inspectSelection}>
          <div className="reading-container">
            {loading ? <div className="state-panel" role="status"><BookOpenText size={26} aria-hidden="true" /><p>正在加载会话…</p></div> : book?.chapters.length === 0 ? <div className="state-panel"><BookOpenText size={30} aria-hidden="true" /><h1>新对话</h1><p>导入本地 TXT 或 EPUB 后，在这里显示原文。</p><ActionButton variant="primary" onClick={() => setImportOpen(true)}>导入原文</ActionButton></div> : book ? book.chapters.slice(0, book.currentIndex + 1).map((chapter, index) => {
              const precedingParagraphs = book.chapters.slice(0, index).reduce((sum, previous) => sum + previous.paragraphs.length, 0);
              const chapterHighlights = book.highlights?.filter((item) => item.chapterIndex === index);
              return isConversation ? <ConversationChapter key={`${book.id}:${index}`} chapter={chapter} chapterIndex={index} precedingParagraphs={precedingParagraphs} ratio={dialogRatio} highlights={chapterHighlights} onSelectMark={handleSelectExistingMark} /> : <ChapterMessage key={`${book.id}:${index}`} book={book} chapter={chapter} chapterIndex={index} precedingParagraphs={precedingParagraphs} ratio={dialogRatio} isSample={book.id === sampleBook.id} highlights={chapterHighlights} onSelectMark={handleSelectExistingMark} />;
            }) : <div className="state-panel"><BookOpenText size={30} aria-hidden="true" /><h1>还没有会话</h1><ActionButton variant="primary" onClick={() => { void createConversation(); }}>新建对话</ActionButton></div>}
            {notice && <p className="status-notice" role={notice.includes('无法') || notice.includes('失败') ? 'alert' : 'status'}>{notice}</p>}
          </div>
        </main>
        {!loading && book && book.chapters.length > 0 && <ReaderControls chapterIndex={book.currentIndex} chapterCount={book.chapters.length} onNext={nextChapter} busy={busy} discreet={isConversation} />}
      </div>
      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImport={importFile} discreet={isConversation} />
      <ConversationSettings open={settingsOpen} onOpenChange={setSettingsOpen} ratio={dialogRatio} onSave={saveDialogRatio} theme={theme} themeLabel={themeNames[theme]} scrollbarColors={scrollbarColors} onSaveScrollbarColor={saveThemeScrollbarColor} eyeCare={eyeCare} onToggleEyeCare={toggleEyeCare} />
      <NotesDialog
        open={notesOpen}
        onOpenChange={setNotesOpen}
        conversationLabel={book ? conversationName(book) : 'DeepSought'}
        chapters={book?.chapters ?? []}
        highlights={book?.highlights ?? []}
        onJumpTo={jumpToHighlight}
        onUpdateNote={(id, note) => updateBookHighlights((current) => updateHighlight(current, id, { note }))}
        onToggleStyle={(id) => updateBookHighlights((current) => {
          const target = current.find((item) => item.id === id);
          if (!target) return current;
          return updateHighlight(current, id, { style: target.style === 'highlight' ? 'underline' : 'highlight' });
        })}
        onRemove={(id) => updateBookHighlights((current) => removeHighlight(current, id))}
      />
      {selectionDraft && (
        <div className={`selection-popover${selectionDraft.placeAbove ? ' selection-popover--above' : ''}`} style={{ left: selectionDraft.x, top: selectionDraft.y }} role="toolbar" aria-label="划词标注工具">
          <button type="button" className="selection-action" onMouseDown={(e) => e.preventDefault()} onClick={() => commitSelectionMark('highlight')}><Highlighter size={14} aria-hidden="true" /><span>高亮</span></button>
          <button type="button" className="selection-action" onMouseDown={(e) => e.preventDefault()} onClick={() => commitSelectionMark('underline')}><Underline size={14} aria-hidden="true" /><span>划线</span></button>
          <button type="button" className="selection-action" onMouseDown={(e) => e.preventDefault()} onClick={() => commitSelectionMark('highlight', true)}><StickyNote size={14} aria-hidden="true" /><span>记笔记</span></button>
        </div>
      )}
      {activeMark && (
        <div className="selection-popover selection-popover--above selection-popover--mark" style={{ left: activeMark.x, top: activeMark.y }} role="dialog" aria-label="编辑标注">
          {activeMark.editingNote ? (
            <form
              className="popover-note-form"
              onSubmit={(event) => {
                event.preventDefault();
                updateBookHighlights((current) => updateHighlight(current, activeMark.mark.id, { note: activeMark.noteText.trim() }));
                setActiveMark(null);
              }}
            >
              <input
                type="text"
                value={activeMark.noteText}
                onChange={(event) => setActiveMark((prev) => prev ? { ...prev, noteText: event.target.value } : null)}
                placeholder="输入笔记…"
                aria-label="标注笔记"
                autoFocus
              />
              <IconButton label="保存笔记" icon={<Check size={14} />} type="submit" />
              <IconButton label="取消" icon={<X size={14} />} type="button" onClick={() => setActiveMark(null)} />
            </form>
          ) : (
            <>
              <button
                type="button"
                className="selection-action"
                onClick={() => {
                  const nextStyle: HighlightStyle = activeMark.mark.style === 'highlight' ? 'underline' : 'highlight';
                  updateBookHighlights((current) => updateHighlight(current, activeMark.mark.id, { style: nextStyle }));
                  setActiveMark((prev) => prev ? { ...prev, mark: { ...prev.mark, style: nextStyle } } : null);
                }}
              >
                {activeMark.mark.style === 'highlight' ? <Underline size={14} aria-hidden="true" /> : <Highlighter size={14} aria-hidden="true" />}
                <span>{activeMark.mark.style === 'highlight' ? '改划线' : '改高亮'}</span>
              </button>
              <button type="button" className="selection-action" onClick={() => setActiveMark((prev) => prev ? { ...prev, editingNote: true } : null)}>
                <StickyNote size={14} aria-hidden="true" />
                <span>{activeMark.mark.note ? '改笔记' : '写笔记'}</span>
              </button>
              <button
                type="button"
                className="selection-action selection-action--danger"
                onClick={() => {
                  updateBookHighlights((current) => removeHighlight(current, activeMark.mark.id));
                  setActiveMark(null);
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>删除</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
