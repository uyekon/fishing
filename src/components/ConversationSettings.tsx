import * as Dialog from '@radix-ui/react-dialog';
import { Settings2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { parseRatioPart, type DialogRatio } from '../lib/dialogRatio';
import { ActionButton, IconButton } from './Buttons';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ratio: DialogRatio;
  onSave: (ratio: DialogRatio) => boolean;
};

export function ConversationSettings({ open, onOpenChange, ratio, onSave }: Props) {
  const [left, setLeft] = useState(String(ratio.left));
  const [right, setRight] = useState(String(ratio.right));
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setLeft(String(ratio.left));
      setRight(String(ratio.right));
      setError('');
    }
  }, [open, ratio.left, ratio.right]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const leftValue = parseRatioPart(left);
    const rightValue = parseRatioPart(right);
    if (leftValue === null || rightValue === null) {
      setError('左右两侧都请输入 1 到 99 的整数。');
      return;
    }
    if (onSave({ left: leftValue, right: rightValue })) onOpenChange(false);
    else setError('无法保存设置，请检查浏览器的站点存储权限。');
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="import-dialog settings-dialog" aria-describedby="settings-description">
          <div className="dialog-header"><div className="dialog-mark"><Settings2 size={21} aria-hidden="true" /></div><Dialog.Close asChild><IconButton label="关闭设置" icon={<X size={19} />} /></Dialog.Close></div>
          <Dialog.Title className="dialog-title">对话设置</Dialog.Title>
          <Dialog.Description id="settings-description" className="dialog-description">控制原文气泡在左右两侧出现的次数。默认左 1 : 右 1；从右侧开始，每轮按右侧 N 条、左侧 M 条排列，跨章节连续计数。</Dialog.Description>
          <form onSubmit={submit} noValidate>
            <div className="ratio-fields">
              <label className="ratio-field" htmlFor="ratio-left"><span>左侧 M</span><input id="ratio-left" type="number" min="1" max="99" step="1" inputMode="numeric" value={left} onChange={(event) => { setLeft(event.target.value); setError(''); }} aria-invalid={!!error} aria-describedby={error ? 'ratio-error' : undefined} /></label>
              <span className="ratio-colon" aria-hidden="true">:</span>
              <label className="ratio-field" htmlFor="ratio-right"><span>右侧 N</span><input id="ratio-right" type="number" min="1" max="99" step="1" inputMode="numeric" value={right} onChange={(event) => { setRight(event.target.value); setError(''); }} aria-invalid={!!error} aria-describedby={error ? 'ratio-error' : undefined} /></label>
            </div>
            {error && <p id="ratio-error" className="form-error" role="alert">{error}</p>}
            <div className="settings-actions"><ActionButton type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</ActionButton><ActionButton type="submit" variant="primary">保存比例</ActionButton></div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
