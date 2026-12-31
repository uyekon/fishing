import * as Dialog from '@radix-ui/react-dialog';
import { Settings2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { isDialogRatio, parseRatioPart, type DialogRatio } from '../lib/dialogRatio';
import { themeDefaultScrollbarColor, type ScrollbarColors, type ScrollbarTheme } from '../lib/scrollbarColor';
import { ActionButton, IconButton } from './Buttons';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ratio: DialogRatio;
  onSave: (ratio: DialogRatio) => boolean;
  theme: ScrollbarTheme;
  themeLabel: string;
  scrollbarColors: ScrollbarColors;
  onSaveScrollbarColor: (color: string | null) => boolean;
  eyeCare: boolean;
  onToggleEyeCare: (enabled: boolean) => void;
};

export function ConversationSettings({ open, onOpenChange, ratio, onSave, theme, themeLabel, scrollbarColors, onSaveScrollbarColor, eyeCare, onToggleEyeCare }: Props) {
  const [left, setLeft] = useState(String(ratio.left));
  const [right, setRight] = useState(String(ratio.right));
  const [color, setColor] = useState('');
  const [defaultColor, setDefaultColor] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setLeft(String(ratio.left));
      setRight(String(ratio.right));
      const themeDefault = themeDefaultScrollbarColor(theme);
      setDefaultColor(themeDefault);
      setColor(scrollbarColors[theme] ?? themeDefault);
      setError('');
    }
  }, [open, ratio.left, ratio.right, theme, scrollbarColors]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const leftValue = parseRatioPart(left);
    const rightValue = parseRatioPart(right);
    if (leftValue === null || rightValue === null) {
      setError('左右两侧都请输入 0 到 99 的整数。');
      return;
    }
    if (!isDialogRatio({ left: leftValue, right: rightValue })) {
      setError('左右两侧不能同时为 0。');
      return;
    }
    const nextColor = color.toLowerCase() === defaultColor.toLowerCase() ? null : color;
    if (onSave({ left: leftValue, right: rightValue }) && onSaveScrollbarColor(nextColor)) onOpenChange(false);
    else setError('无法保存设置，请检查浏览器的站点存储权限。');
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="import-dialog settings-dialog" aria-describedby="settings-description">
          <div className="dialog-header"><div className="dialog-mark"><Settings2 size={21} aria-hidden="true" /></div><Dialog.Close asChild><IconButton label="关闭设置" icon={<X size={19} />} /></Dialog.Close></div>
          <Dialog.Title className="dialog-title">显示设置</Dialog.Title>
          <Dialog.Description id="settings-description" className="dialog-description">三种视图共用左 M : 右 N 的原文气泡分配，各为 0 到 99。每轮先排右侧 N 条、再排左侧 M 条；一侧设为 0 即只显示在另一侧，不能同时为 0。默认 1:1，跨章节连续计数。滚动条颜色按视图独立保存，当前为「{themeLabel}」；护眼模式开启时优先使用低蓝光配色。</Dialog.Description>
          <form onSubmit={submit} noValidate>
            <div className="ratio-fields">
              <label className="ratio-field" htmlFor="ratio-left"><span>左侧 M</span><input id="ratio-left" type="number" min="0" max="99" step="1" inputMode="numeric" value={left} onChange={(event) => { setLeft(event.target.value); setError(''); }} aria-invalid={!!error} aria-describedby={error ? 'ratio-error' : undefined} /></label>
              <span className="ratio-colon" aria-hidden="true">:</span>
              <label className="ratio-field" htmlFor="ratio-right"><span>右侧 N</span><input id="ratio-right" type="number" min="0" max="99" step="1" inputMode="numeric" value={right} onChange={(event) => { setRight(event.target.value); setError(''); }} aria-invalid={!!error} aria-describedby={error ? 'ratio-error' : undefined} /></label>
            </div>
            <div className="scrollbar-color-row">
              <label className="scrollbar-color-field" htmlFor="scrollbar-color"><span>滚动条颜色 · {themeLabel}</span><input id="scrollbar-color" type="color" value={color || defaultColor} onChange={(event) => { setColor(event.target.value); setError(''); }} /><span>{(color || defaultColor).toUpperCase()}</span></label>
              <ActionButton className="scrollbar-color-reset" type="button" variant="quiet" onClick={() => { setColor(defaultColor); setError(''); }}>恢复默认</ActionButton>
            </div>
            <div className="eye-care-row">
              <label className="eye-care-label" htmlFor="eye-care-toggle"><span>护眼模式</span><small>降低蓝光与对比度，暖色纸感；即时生效</small></label>
              <input id="eye-care-toggle" className="eye-care-toggle" type="checkbox" checked={eyeCare} onChange={(event) => onToggleEyeCare(event.target.checked)} />
            </div>
            <div className="shortcuts-hint">
              <span>快捷键</span>
              <small>Space / PageDown 向下翻页 · Shift+Space / PageUp 向上翻页 · ↑↓ / J K 滚动 · Home / End 首尾 · Enter 下一章</small>
            </div>
            {error && <p id="ratio-error" className="form-error" role="alert">{error}</p>}
            <div className="settings-actions"><ActionButton type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</ActionButton><ActionButton type="submit" variant="primary">保存设置</ActionButton></div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
