import * as Dialog from '@radix-ui/react-dialog';
import { Check, Copy, Download, Highlighter, NotebookPen, Trash2, Underline, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Chapter } from '../lib/book';
import { formatHighlightsMarkdown, sortHighlights, type Highlight } from '../lib/highlights';
import { ActionButton, IconButton } from './Buttons';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationLabel: string;
  chapters: Chapter[];
  highlights: Highlight[];
  onJumpTo: (chapterIndex: number, paragraphIndex: number) => void;
  onUpdateNote: (id: string, note: string) => void;
  onToggleStyle: (id: string) => void;
  onRemove: (id: string) => void;
};

export function NotesDialog({
  open,
  onOpenChange,
  conversationLabel,
  chapters,
  highlights,
  onJumpTo,
  onUpdateNote,
  onToggleStyle,
  onRemove,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [copied, setCopied] = useState(false);

  const sorted = sortHighlights(highlights);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setDraftNote('');
      setCopied(false);
    }
  }, [open]);

  function startEdit(item: Highlight) {
    setEditingId(item.id);
    setDraftNote(item.note ?? '');
  }

  function saveEdit(id: string) {
    onUpdateNote(id, draftNote.trim());
    setEditingId(null);
    setDraftNote('');
  }

  async function copyMarkdown() {
    const md = formatHighlightsMarkdown(conversationLabel, chapters, sorted);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      downloadMarkdown();
    }
  }

  function downloadMarkdown() {
    const md = formatHighlightsMarkdown(conversationLabel, chapters, sorted);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${conversationLabel}-笔记.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="import-dialog notes-dialog" aria-describedby="notes-description" tabIndex={0}>
          <div className="dialog-header">
            <div className="dialog-mark"><NotebookPen size={21} aria-hidden="true" /></div>
            <Dialog.Close asChild><IconButton label="关闭笔记" icon={<X size={19} />} /></Dialog.Close>
          </div>
          <Dialog.Title className="dialog-title">划线与笔记</Dialog.Title>
          <Dialog.Description id="notes-description" className="dialog-description">
            选中正文任意文字即可高亮、划线或写笔记；支持一键复制或导出为 Markdown 文件。
          </Dialog.Description>

          {sorted.length === 0 ? (
            <div className="notes-empty">
              <p>当前会话还没有标注。在正文中划选文字即可添加高亮或划线。</p>
            </div>
          ) : (
            <div className="notes-list" role="region" aria-label="标注列表">
              {sorted.map((item) => {
                const chapterTitle = chapters[item.chapterIndex]?.title ?? `片段 ${item.chapterIndex + 1}`;
                const isEditing = editingId === item.id;
                return (
                  <article className="note-card" key={item.id}>
                    <div className="note-card-head">
                      <button
                        type="button"
                        className="note-jump"
                        onClick={() => { onJumpTo(item.chapterIndex, item.paragraphIndex); onOpenChange(false); }}
                        title="跳转到原文位置"
                      >
                        {chapterTitle}
                      </button>
                      <div className="note-card-actions">
                        <IconButton
                          label={item.style === 'underline' ? '切换为高亮' : '切换为划线'}
                          icon={item.style === 'underline' ? <Underline size={14} /> : <Highlighter size={14} />}
                          onClick={() => onToggleStyle(item.id)}
                        />
                        <IconButton label="删除标注" icon={<Trash2 size={14} />} onClick={() => onRemove(item.id)} />
                      </div>
                    </div>
                    <blockquote className={`note-quote note-quote--${item.style}`}>{item.text}</blockquote>
                    {isEditing ? (
                      <form
                        className="note-edit-form"
                        onSubmit={(event) => { event.preventDefault(); saveEdit(item.id); }}
                      >
                        <textarea
                          rows={2}
                          value={draftNote}
                          onChange={(event) => setDraftNote(event.target.value)}
                          placeholder="写下你的想法…"
                          aria-label="编辑笔记"
                          autoFocus
                        />
                        <div className="note-edit-actions">
                          <ActionButton type="button" variant="quiet" onClick={() => setEditingId(null)}>取消</ActionButton>
                          <ActionButton type="submit" variant="primary">保存</ActionButton>
                        </div>
                      </form>
                    ) : (
                      <button type="button" className="note-body-trigger" onClick={() => startEdit(item)}>
                        {item.note?.trim() ? item.note : '点击添加笔记…'}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          <div className="notes-footer">
            <ActionButton type="button" variant="outline" onClick={() => { void copyMarkdown(); }} disabled={sorted.length === 0}>
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {copied ? '已复制 Markdown' : '复制 Markdown'}
            </ActionButton>
            <ActionButton type="button" variant="primary" onClick={downloadMarkdown} disabled={sorted.length === 0}>
              <Download size={15} aria-hidden="true" />
              导出 .md 笔记
            </ActionButton>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
