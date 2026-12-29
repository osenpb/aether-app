// Study cards written in the notes, and when to see each one again.
import { isVocabulary } from "./vocabulary";

export interface Card {
  id: string;
  question: string;
  answer: string;
  path: string;
  /** The answer is typed, not just recalled. */
  type?: boolean;
  /** The sentence a word was found in. */
  example?: string;
}
export interface Review { due: string; interval: number; ease: number }
export type Grade = "again" | "good" | "easy";

/** A card keeps its history while its question stays the same, wherever the note moves. */
const identify = (question: string) => {
  let hash = 2166136261;
  for (const char of question) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619);
  return (hash >>> 0).toString(36);
};

const prefix = /^\s*(?:>\s*)*(?:(?:[-*+]|\d+\.)\s+(?:\[.\]\s+)?|#{1,6}\s+)?/;

/** Lines outside properties and code; those are left blank. */
function prose(text: string) {
  const lines = text.replace(/\r/g, "").split("\n");
  let fence = "", front = lines[0]?.trim() === "---";
  return lines.map((line, i) => {
    if (front) {
      if (i && line.trim() === "---") front = false;
      return "";
    }
    const mark = /^[\s>]*(```|~~~)/.exec(line)?.[1];
    if (mark) fence = !fence ? mark : mark === fence ? "" : fence;
    return mark || fence ? "" : line;
  });
}

/** `question :: answer` on one line, or both around a line holding only `?`. Lines count from 0. */
export function cardSpans(text: string) {
  const lines = prose(text);
  const found: { question: string; answer: string; from: number; to: number }[] = [];
  const add = (question: string, answer: string, from: number, to: number) => {
    if (question && answer) found.push({ question, answer, from, to });
  };
  lines.forEach((line, i) => {
    if (line.trim() === "?") {
      let from = i, to = i + 1;
      while (from > 0 && lines[from - 1].trim() && !/^#{1,6}\s/.test(lines[from - 1])) from--;
      while (to < lines.length && lines[to].trim() && !/^#{1,6}\s/.test(lines[to])) to++;
      return add(lines.slice(from, i).join("\n").trim(), lines.slice(i + 1, to).join("\n").trim(), from, to - 1);
    }
    // Inline code is masked so that a `::` inside it is not a separator.
    const at = line.replace(/`[^`]*`/g, (code) => "x".repeat(code.length)).indexOf(" :: ");
    if (at > 0) add(line.slice(0, at).replace(prefix, "").trim(), line.slice(at + 4).trim(), i, i);
  });
  return found;
}

/** In a vocabulary note each word is also asked the other way round: from its meaning, typed. */
export function cardsOf(path: string, text: string): Card[] {
  const words = isVocabulary(text), lines = text.split(/\r?\n/);
  const plain: Card[] = [], typed: Card[] = [];
  for (const { question, answer, from, to } of cardSpans(text)) {
    const card: Card = { id: identify(question), question, answer, path };
    plain.push(card);
    if (!words || from !== to) continue;
    const quote = /^>\s*(.*)$/.exec(lines[to + 1] ?? "")?.[1];
    card.example = quote?.replace(/\s*\[\[[^\]]*\]\]\s*$/, "") || undefined;
    typed.push({ ...card, id: identify(`⇄ ${question}`), question: answer, answer: question, type: true });
  }
  return [...plain, ...typed];
}

export const dayOf = (date: Date) => date.toLocaleDateString("sv");
export const isDue = (review: Review | undefined, today: Date) => !review || review.due <= dayOf(today);

export function schedule(previous: Review | undefined, grade: Grade, today: Date): Review {
  const { interval, ease } = previous ?? { interval: 0, ease: 2.3 };
  const next = grade === "again" ? 0
    : grade === "good" ? (interval ? Math.max(interval + 1, Math.round(interval * ease)) : 1)
    : interval ? Math.round(interval * ease * 1.3) : 4;
  const days = Math.min(next, 365);
  const due = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  const change = grade === "again" ? -0.2 : grade === "easy" ? 0.15 : 0;
  return { due: dayOf(due), interval: days, ease: Math.round(Math.max(1.3, ease + change) * 100) / 100 };
}
