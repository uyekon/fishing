import { describe, expect, it } from 'vitest';
import type { Book } from './book';
import { conversationName, nameLegacyConversations, nextConversationName } from './conversations';

const book = (id: string, conversationName?: string): Book => ({ id, title: `隐蔽书名${id}`, source: `${id}.txt`, chapters: [], currentIndex: 0, importedAt: 0, conversationName });

describe('neutral conversation names', () => {
  it('migrates old books without altering their content or identity', () => {
    const original = [book('a'), book('b', '对话 01'), book('c', '工作讨论')];
    const named = nameLegacyConversations(original);
    expect(named.map(conversationName)).toEqual(['对话 02', '对话 01', '工作讨论']);
    expect(named.map(({ id, title, source }) => ({ id, title, source }))).toEqual(original.map(({ id, title, source }) => ({ id, title, source })));
    expect(nameLegacyConversations(named)).toEqual(named);
  });

  it('fills gaps for a new conversation and avoids the book title', () => {
    expect(nextConversationName([book('a', '对话 01'), book('b', '对话 03')])).toBe('对话 02');
    expect(conversationName(book('c'))).toBe('新对话');
  });
});
