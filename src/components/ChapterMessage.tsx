import { Check, Sparkles } from 'lucide-react';
import type { Book, Chapter } from '../lib/book';
import { conversationName } from '../lib/conversations';
import { isRightBubble, type DialogRatio } from '../lib/dialogRatio';
import type { Highlight } from '../lib/highlights';
import { HighlightText } from './HighlightText';

type Props = {
  book: Book;
  chapter: Chapter;
  chapterIndex: number;
  precedingParagraphs: number;
  ratio: DialogRatio;
  isSample: boolean;
  highlights?: Highlight[];
  onSelectMark?: (highlight: Highlight, anchor: HTMLElement) => void;
};

export function ChapterMessage({ book, chapter, chapterIndex, precedingParagraphs, ratio, isSample, highlights, onSelectMark }: Props) {
  return (
    <article className={`reading-article ${chapterIndex > 0 ? 'reading-article--continued' : ''}`} data-chapter-index={chapterIndex} aria-label={`${conversationName(book)}，${chapter.title}`}>
      <div className="chapter-kicker"><span className="kicker-rule" />片段 {String(chapterIndex + 1).padStart(2, '0')} / {String(book.chapters.length).padStart(2, '0')}</div>
      <h1 className="chapter-title">{chapter.title}</h1>
      <p className="chapter-context">{conversationName(book)}<span aria-hidden="true"> · </span>{isSample ? '内置上下文' : '本地上下文'}</p>
      <div className="message-stream">
        <div className="message-content">
          <div className="message-byline"><span>DeepSought</span><span className="byline-dot" aria-hidden="true" /> <span>第 {chapterIndex + 1} 轮</span></div>
          <div className="prose message-bubbles" data-testid="original-text">
            {chapter.paragraphs.map((paragraph, index) => {
              const isRight = isRightBubble(index + precedingParagraphs, ratio);
              const prevIsRight = index === 0 ? true : isRightBubble(index - 1 + precedingParagraphs, ratio);
              const showAvatar = !isRight && prevIsRight;
              const paragraphHighlights = highlights?.filter((item) => item.paragraphIndex === index);
              return (
                <div className={`message-turn message-turn--${isRight ? 'right' : 'left'}`} key={`${book.id}-${chapterIndex}-${index}`}>
                  {!isRight && (
                    <div className={`message-avatar${showAvatar ? '' : ' message-avatar--spacer'}`} aria-hidden="true">
                      {showAvatar && <Sparkles size={16} strokeWidth={1.8} />}
                    </div>
                  )}
                  <p className={`original-bubble original-bubble--${isRight ? 'right' : 'left'}`} data-paragraph-index={index}>
                    <HighlightText text={paragraph} highlights={paragraphHighlights} onSelectMark={onSelectMark} />
                  </p>
                </div>
              );
            })}
          </div>
          <p className="message-verification"><Check size={13} strokeWidth={2} aria-hidden="true" /> 本地会话已同步</p>
        </div>
      </div>
    </article>
  );
}
