import { useEffect, useState } from 'react';

// Each one is from the author's own writing or speeches. Popular lines with a doubtful author are left out.
const QUOTES: [text: string, author: string][] = [
  ['The journey of a thousand miles begins with a single step.', 'Lao Tzu'],
  ['Nothing great was ever achieved without enthusiasm.', 'Ralph Waldo Emerson'],
  ['Our doubts are traitors, and make us lose the good we oft might win, by fearing to attempt.', 'William Shakespeare'],
  ['We suffer more often in imagination than in reality.', 'Seneca'],
  ['If there is no struggle, there is no progress.', 'Frederick Douglass'],
  ['We never know how high we are till we are called to rise.', 'Emily Dickinson'],
  ['Great works are performed, not by strength, but perseverance.', 'Samuel Johnson'],
  ["I'm not afraid of storms, for I'm learning how to sail my ship.", 'Louisa May Alcott'],
  ['First say to yourself what you would be; and then do what you have to do.', 'Epictetus'],
  ['Dost thou love life? Then do not squander time, for that is the stuff life is made of.', 'Benjamin Franklin'],
  ['The only limit to our realization of tomorrow will be our doubts of today.', 'Franklin D. Roosevelt'],
  ['To strive, to seek, to find, and not to yield.', 'Alfred, Lord Tennyson'],
  ['They can because they think they can.', 'Virgil'],
  ['If you have built castles in the air, your work need not be lost; that is where they should be. Now put the foundations under them.', 'Henry David Thoreau'],
  ['Always bear in mind that your own resolution to succeed is more important than any other one thing.', 'Abraham Lincoln'],
  ['The soul is dyed by the thoughts.', 'Marcus Aurelius'],
  ['Well begun is half done. Dare to be wise; begin!', 'Horace'],
  ['I am the master of my fate, I am the captain of my soul.', 'William Ernest Henley'],
  ["Things won are done; joy's soul lies in the doing.", 'William Shakespeare'],
  ['Chance favors only the prepared mind.', 'Louis Pasteur'],
  ['Always do what you are afraid to do.', 'Ralph Waldo Emerson'],
  ['While we are postponing, life speeds by.', 'Seneca'],
  ['Success is to be measured not so much by the position that one has reached in life as by the obstacles which he has overcome while trying to succeed.', 'Booker T. Washington'],
  ['Let us, then, be up and doing, with a heart for any fate.', 'Henry Wadsworth Longfellow'],
  ['No great thing is created suddenly, any more than a bunch of grapes or a fig.', 'Epictetus'],
  ['The only thing we have to fear is fear itself.', 'Franklin D. Roosevelt'],
  ["Ah, but a man's reach should exceed his grasp, or what's a heaven for?", 'Robert Browning'],
  ['Never leave that till tomorrow, which you can do today.', 'Benjamin Franklin'],
  ['I am no bird; and no net ensnares me.', 'Charlotte Brontë'],
  ['Only that day dawns to which we are awake.', 'Henry David Thoreau'],
  ['Fortune favors the bold.', 'Virgil'],
  ['The reward of a thing well done is to have done it.', 'Ralph Waldo Emerson'],
  ['Do not act as if thou wert going to live ten thousand years.', 'Marcus Aurelius'],
  ['Better three hours too soon than a minute too late.', 'William Shakespeare'],
  ['What do we live for, if it is not to make life less difficult to each other?', 'George Eliot'],
  ['If we have our own why of life, we shall get along with almost any how.', 'Friedrich Nietzsche'],
  ['It is not that we have a short space of time, but that we waste much of it.', 'Seneca'],
  ['Diligence is the mother of good luck.', 'Benjamin Franklin'],
];

// Counts days on this device's own calendar, so the quote changes at midnight here.
export const quoteFor = (date: Date) =>
  QUOTES[Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000) % QUOTES.length];

export function useDailyQuote() {
  const [quote, setQuote] = useState(() => quoteFor(new Date()));
  useEffect(() => {
    // The app can stay open past midnight, or sleep through it.
    const timer = setInterval(() => setQuote(quoteFor(new Date())), 30_000);
    return () => clearInterval(timer);
  }, []);
  return quote;
}
