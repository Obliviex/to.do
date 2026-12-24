import { useDailyQuote } from '../lib/quotes';

export function DailyQuote() {
  const [text, author] = useDailyQuote();
  return (
    <figure className="mb-6 pl-4 border-l-2 border-accent max-w-2xl">
      <blockquote className="text-text text-pretty">“{text}”</blockquote>
      <figcaption className="mt-1 text-sm text-text-muted">{author}</figcaption>
    </figure>
  );
}
