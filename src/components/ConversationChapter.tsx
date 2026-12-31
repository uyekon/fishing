import { ChevronDown, ChevronRight, MessageCircleMore } from 'lucide-react';
import { useState } from 'react';
import type { Chapter } from '../lib/book';
import { isRightBubble, type DialogRatio } from '../lib/dialogRatio';
import type { Highlight } from '../lib/highlights';
import { HighlightText } from './HighlightText';

type Props = {
  chapter: Chapter;
  chapterIndex: number;
  precedingParagraphs: number;
  ratio: DialogRatio;
  highlights?: Highlight[];
  onSelectMark?: (highlight: Highlight, anchor: HTMLElement) => void;
};

// A paragraph never becomes a fabricated prompt or answer: only its placement changes.
export function ConversationChapter({ chapter, chapterIndex, precedingParagraphs, ratio, highlights, onSelectMark }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <section className="conversation-chapter" data-chapter-index={chapterIndex} aria-label={`对话片段 ${chapterIndex + 1}`}>
      <div className="thought-module" aria-label="思考模块">
        <button type="button" className="thought-label" aria-expanded={!collapsed} onClick={() => setCollapsed((value) => !value)}>
          <MessageCircleMore size={15} aria-hidden="true" />
          <span>思考过程</span>
          {collapsed ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
        </button>
        {!collapsed && <h2 className="thought-title">{chapter.title}</h2>}
      </div>
      <div className="conversation-messages" data-testid="original-text">
        {chapter.paragraphs.map((paragraph, index) => (
          <div className={`conversation-row conversation-row--${isRightBubble(index + precedingParagraphs, ratio) ? 'mine' : 'reply'}`} key={`${chapterIndex}-${index}`} data-paragraph-index={index}>
            <p className="conversation-bubble">
              <HighlightText
                text={paragraph}
                highlights={highlights?.filter((item) => item.paragraphIndex === index)}
                onSelectMark={onSelectMark}
              />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
