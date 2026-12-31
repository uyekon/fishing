import { splitParagraphSegments, type Highlight } from '../lib/highlights';

type Props = {
  text: string;
  highlights?: Highlight[];
  onSelectMark?: (highlight: Highlight, anchor: HTMLElement) => void;
};

export function HighlightText({ text, highlights, onSelectMark }: Props) {
  if (!highlights?.length) return <>{text}</>;
  const segments = splitParagraphSegments(text, highlights);
  return (
    <>
      {segments.map((segment, index) => {
        const mark = segment.highlight;
        if (!mark) return <span key={index}>{segment.text}</span>;
        return (
          <mark
            key={mark.id}
            data-highlight-id={mark.id}
            title={mark.note ? `笔记：${mark.note}` : mark.style === 'underline' ? '划线标注（点击编辑）' : '高亮标注（点击编辑）'}
            className={`text-mark text-mark--${mark.style}${mark.note ? ' text-mark--noted' : ''}`}
            onClick={(event) => {
              const selection = window.getSelection();
              if (selection && !selection.isCollapsed) return;
              event.stopPropagation();
              onSelectMark?.(mark, event.currentTarget);
            }}
          >
            {segment.text}
          </mark>
        );
      })}
    </>
  );
}
