// Words being learnt: a note with `tipo: vocabulario`, one `word :: meaning` card for each,
// and a list of things one could not say yet.
export interface Word { word: string; meaning: string; example: string }

export const NEW_VOCABULARY = "---\ntipo: vocabulario\n---\n\n## Palabras\n\n## Me faltan\n";
const WORDS = "Palabras", MISSING = "Me faltan";

const front = /^---\r?\n([\s\S]*?)\r?\n---(?=\r?\n|$)/;
export const isVocabulary = (text: string) => /^tipo:[ \t]*vocabulario[ \t]*\r?$/m.test(front.exec(text)?.[1] ?? "");

/** Gives a note the property that makes its cards go both ways. */
export function asVocabulary(text: string) {
  if (isVocabulary(text)) return text;
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  const found = front.exec(text);
  return found
    ? `---${nl}tipo: vocabulario${nl}${text.slice(3).replace(/^\r?\n/, "").replace(/^tipo:.*\r?\n/m, "")}`
    : `---${nl}tipo: vocabulario${nl}---${nl}${nl}${text}`;
}

const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/** Adds `entry` at the end of a section, making the section if the note lacks it. */
function append(text: string, title: string, entry: string[], gap: boolean) {
  const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  let head = lines.findIndex((line) => line.trim() === `## ${title}`);
  if (head < 0) head = lines.push("", `## ${title}`) - 1;
  let at = lines.findIndex((line, i) => i > head && /^#{1,2}\s/.test(line));
  if (at < 0) at = lines.length;
  while (at > head + 1 && !lines[at - 1].trim()) at--;
  const block = gap || at === head + 1 ? ["", ...entry] : entry;
  const rest = lines.slice(at).join("\n").replace(/^\n+/, "");
  const out = `${[...lines.slice(0, at), ...block].join("\n")}\n${rest ? `\n${rest}\n` : ""}`;
  return text.includes("\r\n") ? out.replace(/\n/g, "\r\n") : out;
}

/** `source` is a link to where the example was read. `resolves` leaves the missing list. */
export function addWord(text: string, { word, meaning, example }: Word, source = "", resolves = "") {
  const without = resolves
    ? text.split("\n").filter((line) => line.replace(/\r$/, "") !== `- ${resolves}`).join("\n")
    : text;
  const quote = flat(`${flat(example).replace(/ :: /g, ": ")} ${source}`);
  // A `::` inside the word would split the card in the wrong place.
  const entry = [`${flat(word).replace(/ :: /g, " ")} :: ${flat(meaning)}`, ...(quote ? [`> ${quote}`] : [])];
  return append(without, WORDS, entry, true);
}

export const addMissing = (text: string, phrase: string) =>
  append(text, MISSING, [`- ${flat(phrase).replace(/ :: /g, ": ")}`], false);

export function missingOf(text: string): string[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const head = lines.findIndex((line) => line.trim() === `## ${MISSING}`);
  if (head < 0) return [];
  const end = lines.findIndex((line, i) => i > head && /^#{1,2}\s/.test(line));
  return lines.slice(head + 1, end < 0 ? lines.length : end)
    .flatMap((line) => (line.startsWith("- ") && line.slice(2).trim() ? [line.slice(2)] : []));
}

/** The sentence of `text` around what goes from `from` to `to`. */
export function sentenceAround(text: string, from: number, to: number) {
  let start = 0, end = text.length;
  for (const match of text.matchAll(/[.!?…]["'”’)\]]*(?=\s|$)/g)) {
    const after = match.index + match[0].length;
    if (after <= from) start = after;
    else if (match.index >= to - 1) { end = after; break; }
  }
  return flat(text.slice(start, end)).replace(/^(?:>\s*|[-*+]\s+|#{1,6}\s+)/, "");
}

const bare = (text: string) =>
  flat(text.toLowerCase().replace(/[’]/g, "'").replace(/[.,;:!?"“”]+$/g, "")).replace(/^(to|a|an|the) /, "");

/** Whether what was typed is the word; `colour / color` accepts either. */
export const isRight = (typed: string, word: string) =>
  [word, ...word.split("/")].some((option) => !!bare(typed) && bare(option) === bare(typed));

/** The example with the word blanked out, or nothing if it cannot be found in it. */
export function mask(example: string, word: string) {
  const forms = word.split("/").map(bare).filter(Boolean)
    .map((form) => form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!forms.length) return "";
  const pattern = new RegExp(`(?<![\\p{L}])(?:${forms.join("|")})[\\p{L}]{0,3}(?![\\p{L}])`, "giu");
  const out = example.replace(pattern, "_____");
  return out === example ? "" : out;
}
