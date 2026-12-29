// What each day holds: notes dated by their name or properties, and tasks with a date.
import { noteName } from "./links";

export interface DayItem { kind: "note" | "task" | "done"; label: string; path: string }

const DATE = /(\d{4}-\d{2}-\d{2})/;
/** `- [ ] text 📅 2026-12-30`, also written `@2026-12-30`. */
const TASK = /^\s*(?:>\s*)*[-*+]\s+\[(.)\]\s+(.*?)\s*(?:📅|@)\s*(\d{4}-\d{2}-\d{2})\s*(.*)$/u;

export function datedItems(path: string, text: string, into = new Map<string, DayItem[]>()) {
  const add = (date: string, item: DayItem) => into.set(date, [...(into.get(date) ?? []), item]);
  const lines = text.replace(/\r/g, "").split("\n");
  const name = noteName(path);
  let date = /excalidraw/i.test(name) ? undefined : DATE.exec(name)?.[1];
  let fence = false, front = lines[0]?.trim() === "---";
  lines.forEach((line, i) => {
    if (front) {
      if (i && line.trim() === "---") front = false;
      else date ??= /^(?:fecha|date):\s*["']?(\d{4}-\d{2}-\d{2})/.exec(line)?.[1];
      return;
    }
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const task = !fence && TASK.exec(line);
    if (task) add(task[3], { kind: task[1] === " " ? "task" : "done", label: `${task[2]} ${task[4]}`.trim() || name, path });
  });
  if (date) add(date, { kind: "note", label: name, path });
  return into;
}

/** Six weeks starting on Monday that cover the month. */
export function monthDays(year: number, month: number): Date[] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i));
}
