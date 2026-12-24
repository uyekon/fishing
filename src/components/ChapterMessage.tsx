import { BookOpenText, Check } from 'lucide-react';
import type { Book, Chapter } from '../lib/book';
import { conversationName } from '../lib/conversations';
import { isRightBubble, type DialogRatio } from '../lib/dialogRatio';

type Props = { book: Book; chapter: Chapter; chapterIndex: number; precedingParagraphs: number; ratio: DialogRatio; isSample: boolean };

export function ChapterMessage({ book, chapter, chapterIndex, precedingParagraphs, ratio, isSample }: Props) {
  return (
    <article className={`reading-article ${chapterIndex > 0 ? 'reading-article--continued' : ''}`} data-chapter-index={chapterIndex} aria-label={`${conversationName(book)}，${chapter.title}`}>
      <div className="chapter-kicker"><span className="kicker-rule" />章节 {String(chapterIndex + 1).padStart(2, '0')} / {String(book.chapters.length).padStart(2, '0')}</div>
      <h1 className="chapter-title">{chapter.title}</h1>
      <p className="chapter-context">{conversationName(book)}<span aria-hidden="true"> · </span>{isSample ? '原创试读' : '导入的原文'}</p>
      <div className="message-stream">
        <div className="message-avatar" aria-hidden="true"><BookOpenText size={18} strokeWidth={1.8} /></div>
        <div className="message-content">
          <div className="message-byline"><span>书中原文</span><span className="byline-dot" aria-hidden="true" /> <span>第 {chapterIndex + 1} 章</span></div>
          <div className="prose message-bubbles" data-testid="original-text">
            {chapter.paragraphs.map((paragraph, index) => <p className={`original-bubble original-bubble--${isRightBubble(index + precedingParagraphs, ratio) ? 'right' : 'left'}`} key={`${book.id}-${chapterIndex}-${index}`} data-paragraph-index={index}>{paragraph}</p>)}
          </div>
          <p className="message-verification"><Check size={13} strokeWidth={2} aria-hidden="true" /> 仅展示原文，不由 AI 续写</p>
        </div>
      </div>
    </article>
  );
}
