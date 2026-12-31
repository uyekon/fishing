import { ArrowUp, CornerDownLeft, LockKeyhole } from 'lucide-react';
import { IconButton } from './Buttons';

type Props = {
  chapterIndex: number;
  chapterCount: number;
  onNext: () => void;
  busy: boolean;
  discreet?: boolean;
};

export function ReaderControls({ chapterIndex, chapterCount, onNext, busy, discreet = false }: Props) {
  const hasNext = chapterIndex < chapterCount - 1;
  return (
    <footer className="composer-wrap">
      <div className="composer-inner">
        <div className="composer">
          <span className="composer-hint">{busy ? '正在保存进度…' : hasNext ? '输入消息… · Enter 继续' : '已经看到最后一段'}</span>
          <IconButton className="send-button" label={hasNext ? '继续对话' : '已到最后一段'} icon={<ArrowUp size={18} strokeWidth={2} />} onClick={onNext} disabled={!hasNext || busy} />
        </div>
        {!discreet && <div className="composer-foot"><span><LockKeyhole size={12} aria-hidden="true" /> 内容仅保存在此浏览器</span><span>{hasNext && <><CornerDownLeft size={12} aria-hidden="true" /> Enter 继续</>}</span></div>}
      </div>
    </footer>
  );
}
