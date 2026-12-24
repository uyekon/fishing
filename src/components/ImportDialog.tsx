import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, FileText, UploadCloud, X } from 'lucide-react';
import { useState, type ChangeEvent, type DragEvent } from 'react';
import { IconButton } from './Buttons';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; onImport: (file: File) => Promise<void>; discreet?: boolean };

export function ImportDialog({ open, onOpenChange, onImport, discreet = false }: Props) {
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(file?: File) {
    if (!file || busy) return;
    setBusy(true);
    setError('');
    try {
      await onImport(file);
      onOpenChange(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '导入失败，请重试。');
    } finally {
      setBusy(false);
    }
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    void handleFile(file);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  }

  return (
    <Dialog.Root open={open} onOpenChange={(value) => { if (!busy) { setError(''); onOpenChange(value); } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="import-dialog" aria-describedby="import-description">
          <div className="dialog-header"><div className="dialog-mark"><FileText size={22} strokeWidth={1.7} aria-hidden="true" /></div><Dialog.Close asChild><IconButton label="关闭导入窗口" icon={<X size={19} />} disabled={busy} /></Dialog.Close></div>
          <Dialog.Title className="dialog-title">{discreet ? '新建本地会话' : '把故事带进来。'}</Dialog.Title>
          <Dialog.Description id="import-description" className="dialog-description">{discreet ? '选择本地 TXT 或 EPUB 文件。内容只在当前浏览器处理，不会发送到服务器。' : '选择一本你拥有阅读权限的书。所有解析和阅读都在当前浏览器完成，原文不会发送到服务器。'}</Dialog.Description>
          <label className={`drop-zone ${dragging ? 'drop-zone--active' : ''}`} onDragEnter={() => setDragging(true)} onDragLeave={() => setDragging(false)} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
            <input type="file" accept=".txt,.epub" onChange={handleInput} disabled={busy} aria-label="选择 TXT 或 EPUB 文件" />
            <span className="drop-icon"><UploadCloud size={24} strokeWidth={1.7} aria-hidden="true" /></span>
            <strong>{busy ? '正在读取书籍…' : '点击选择，或拖入文件'}</strong>
            <span>TXT / EPUB · 最大 20 MB</span>
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-note"><span>支持 TXT UTF-8 / GB18030 和常见 EPUB 章节</span><ArrowRight size={15} aria-hidden="true" /></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
