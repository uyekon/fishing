import { ChevronDown, MessageCircleMore } from 'lucide-react';
import type { Chapter } from '../lib/book';
import { isRightBubble, type DialogRatio } from '../lib/dialogRatio';

type Props = { chapter: Chapter; chapterIndex: number; precedingParagraphs: number; ratio: DialogRatio };

// A paragraph never becomes a fabricated prompt or answer: only its placement changes.
export function ConversationChapter({ chapter, chapterIndex, precedingParagraphs, ratio }: Props) {
  return (
    <section className="conversation-chapter" data-chapter-index={chapterIndex} aria-label={`对话片段 ${chapterIndex + 1}`}>
      <div className="thought-module" aria-label="思考模块">
        <div className="thought-label"><MessageCircleMore size={15} aria-hidden="true" /><span>思考过程</span><ChevronDown size={14} aria-hidden="true" /></div>
        <h2 className="thought-title">{chapter.title}</h2>
      </div>
      <div className="conversation-messages" data-testid="original-text">
        {chapter.paragraphs.map((paragraph, index) => (
          <div className={`conversation-row conversation-row--${isRightBubble(index + precedingParagraphs, ratio) ? 'mine' : 'reply'}`} key={`${chapterIndex}-${index}`} data-paragraph-index={index}>
            <p className="conversation-bubble">{paragraph}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
