import type { Book } from './book';

export function conversationName(book: Book): string {
  return book.conversationName?.trim() || '新对话';
}

export function nameLegacyConversations(books: Book[]): Book[] {
  const used = new Set(books.map((book) => book.conversationName?.trim()).filter((name): name is string => Boolean(name)));
  let number = 1;
  return books.map((book) => {
    if (book.conversationName?.trim()) return book;
    while (used.has(`对话 ${String(number).padStart(2, '0')}`)) number++;
    const name = `对话 ${String(number++).padStart(2, '0')}`;
    used.add(name);
    return { ...book, conversationName: name };
  });
}

export function nextConversationName(books: Book[]): string {
  const used = new Set(books.map(conversationName));
  let number = 1;
  while (used.has(`对话 ${String(number).padStart(2, '0')}`)) number++;
  return `对话 ${String(number).padStart(2, '0')}`;
}
