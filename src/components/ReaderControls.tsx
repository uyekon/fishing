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
  const progress = Math.round(((chapterIndex + 1) / chapterCount) * 100);
  return (
    <footer className="composer-wrap">
      <div className="composer-inner">
        <div className="progress-meta"><span>{discreet ? '会话进度' : '阅读进度'}</span><span>{String(chapterIndex + 1).padStart(2, '0')} / {String(chapterCount).padStart(2, '0')}</span></div>
        <div className="progress-track" role="progressbar" aria-label="章节阅读进度" aria-valuemin={0} aria-valuemax={chapterCount} aria-valuenow={chapterIndex + 1}>
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="composer">
          <span className="composer-hint">{busy ? '正在保存进度…' : hasNext ? discreet ? '输入消息… · Enter 继续' : '按 Enter，继续下一章' : discreet ? '已经看到最后一段' : '已到最后一章'}</span>
          <IconButton className="send-button" label={hasNext ? discreet ? '继续对话' : '下一章' : '已到最后一段'} icon={<ArrowUp size={18} strokeWidth={2} />} onClick={onNext} disabled={!hasNext || busy} />
        </div>
        {!discreet && <div className="composer-foot"><span><LockKeyhole size={12} aria-hidden="true" /> 内容仅保存在此浏览器</span><span>{hasNext && <><CornerDownLeft size={12} aria-hidden="true" /> Enter 继续</>}</span></div>}
      </div>
    </footer>
  );
}
