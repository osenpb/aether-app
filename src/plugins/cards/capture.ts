// Keeping a word while reading or writing: what is selected, the sentence around it and where.
import type { AppAccess } from "../../core/plugins/api";
import { cardSpans } from "../../lib/cards";
import { noteName } from "../../lib/links";
import { addMissing, addWord, asVocabulary, missingOf, NEW_VOCABULARY, sentenceAround } from "../../lib/vocabulary";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** As `textContent`, but a line break of a PDF page counts as a space. */
const textOf = (node: Node): string =>
  node instanceof Text ? node.data : node instanceof HTMLBRElement ? " " : [...node.childNodes].map(textOf).join("");

/** The word, its sentence and a link to where it is, from the selection. */
function picked(app: AppAccess, vocabulary: string) {
  const selection = getSelection();
  const chosen = selection?.toString().replace(/\s+/g, " ").trim() ?? "";
  if (!chosen || !selection!.rangeCount) return { word: "", example: "", source: "" };
  const range = selection!.getRangeAt(0);
  const start = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement;
  const block = start?.closest<HTMLElement>(".textLayer, .cm-line");
  let example = "", source = "";
  if (block) {
    const before = document.createRange();
    before.setStart(block, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const text = textOf(block), from = textOf(before.cloneContents()).length;
    example = sentenceAround(text, from, from + range.toString().length);
    const page = block.closest<HTMLElement>("[data-page]")?.dataset.page;
    const pdf = block.closest<HTMLElement>("[data-pdf]")?.dataset.pdf;
    const note = app.current();
    if (pdf && page) source = `[[${pdf}#page=${page}|p. ${page}]]`;
    else if (note && note !== vocabulary) source = `[[${noteName(note)}]]`;
  }
  // A whole phrase selected is rather the example than the word.
  if (chosen.length > 60) return { word: "", example: chosen, source };
  return { word: chosen.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ""), example: example === chosen ? "" : example, source };
}

/** The note of the words: in the folder called English, made the first time. */
function vocabularyPath(app: AppAccess) {
  const folder = app.folders().filter((path) => /(^|\/)english$/i.test(path)).sort((a, b) => a.length - b.length)[0] ?? "English";
  return { folder, path: `${folder}/Vocabulario.md` };
}

async function change(app: AppAccess, edit: (text: string) => string) {
  const { folder, path } = vocabularyPath(app);
  if (!app.folders().includes(folder)) await app.createFolder(folder);
  if (!app.notes().includes(path)) await app.create(path, NEW_VOCABULARY);
  const apply = (text: string) => edit(asVocabulary(text));
  if (app.editNote(path, apply)) return;
  const text = await app.read(path);
  await app.write(path, apply(text), text);
}

export async function capture(app: AppAccess) {
  if (document.querySelector("dialog[open]")) return;
  const { path } = vocabularyPath(app);
  // Read before the dialog takes the selection away.
  const found = picked(app, path);
  const note = app.notes().includes(path) ? await app.read(path).catch(() => "") : "";

  const dialog = el("dialog", "vocab"), form = el("form");
  const field = <T extends HTMLInputElement | HTMLTextAreaElement>(label: string, input: T, value = "") => {
    const row = el("label", "", label);
    input.value = value;
    input.spellcheck = false;
    row.append(input);
    return { row, input };
  };
  const word = field("Palabra o expresión", el("input"), found.word);
  const meaning = field("Significado, en inglés", el("textarea"));
  const example = field("Frase de ejemplo (opcional)", el("textarea"), found.example);
  const phrase = field("¿Qué quieres decir? Escríbelo en español", el("input"));
  let missing = false, resolves = "";

  const pending = el("div", "vocab-missing");
  for (const item of missingOf(note)) {
    const chip = el("button", "", item);
    chip.type = "button";
    chip.onclick = () => {
      resolves = resolves === item ? "" : item;
      for (const other of pending.querySelectorAll("button")) other.classList.toggle("on", other.textContent === resolves);
      word.input.focus();
    };
    pending.append(chip);
  }
  if (pending.childElementCount) pending.prepend(el("span", "", "¿Es una de las que te faltaban?"));

  // The dictionary writes the meaning, as long as it has not been written by hand.
  const senses = el("div", "vocab-senses");
  let proposed = "", asked = 0;
  const use = (definition: { word: string; meaning: string }) => {
    word.input.value = definition.word;
    meaning.input.value = proposed = definition.meaning;
    for (const other of senses.querySelectorAll("button")) other.classList.toggle("on", other.dataset.meaning === proposed);
    problem.textContent = "";
    meaning.input.focus();
  };
  const define = async () => {
    const request = ++asked, wanted = word.input.value.trim();
    const found = wanted ? await app.define(wanted).catch((error) => { app.error(String(error)); return null; }) : null;
    if (request !== asked || !dialog.isConnected) return;
    const untouched = !meaning.input.value || meaning.input.value === proposed;
    if (untouched) meaning.input.value = proposed = "";
    senses.replaceChildren(...(found ?? []).map((definition) => {
      const option = el("button");
      option.type = "button";
      option.dataset.meaning = definition.meaning;
      const same = definition.word === wanted.toLowerCase();
      option.append(el("small", "", same ? definition.kind : `${definition.word} · ${definition.kind}`), definition.meaning);
      option.onclick = () => use(definition);
      return option;
    }));
    if (found && !found.length) senses.append(el("span", "", "No está en el diccionario: escribe tú el significado."));
    if (untouched && found?.length) use(found[0]);
  };
  word.input.onchange = () => void define();

  const problem = el("p", "vocab-problem");
  const swap = el("button", "vocab-swap"), cancel = el("button", "", "Cancelar"), save = el("button", "vocab-save", "Guardar");
  swap.type = cancel.type = "button";
  cancel.onclick = () => dialog.close();
  const title = el("h3");
  const show = () => {
    title.textContent = missing ? "Una palabra que me falta" : "Añadir al vocabulario";
    swap.textContent = missing ? "Ya sé cómo se dice" : "No sé cómo se dice";
    for (const row of [word.row, meaning.row, senses, example.row, pending]) row.hidden = missing;
    phrase.row.hidden = !missing;
    problem.textContent = "";
    (missing ? phrase.input : word.input.value ? meaning.input : word.input).focus();
  };
  swap.onclick = () => { missing = !missing; show(); };

  form.onsubmit = async (event) => {
    event.preventDefault();
    const spoken = word.input.value.trim(), said = meaning.input.value.trim(), wanted = phrase.input.value.trim();
    if (missing ? !wanted : !spoken || !said) {
      problem.textContent = missing ? "Escribe lo que quieres decir." : "Hacen falta la palabra y su significado.";
      return;
    }
    if (!missing && cardSpans(note).some((card) => card.question.toLowerCase() === spoken.toLowerCase())) {
      problem.textContent = `«${spoken}» ya está en tu vocabulario.`;
      return;
    }
    save.disabled = true;
    try {
      await change(app, (text) => missing
        ? addMissing(text, wanted)
        : addWord(text, { word: spoken, meaning: said, example: example.input.value }, found.source, resolves));
      dialog.close();
      app.notify(missing ? "Anotada en «Me faltan»" : `«${spoken}» guardada en el vocabulario`);
    } catch (error) {
      save.disabled = false;
      problem.textContent = String(error);
    }
  };
  form.onkeydown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && event.target instanceof HTMLTextAreaElement) {
      event.preventDefault();
      form.requestSubmit();
    }
  };

  const actions = el("div", "vocab-actions");
  actions.append(swap, cancel, save);
  form.append(title, phrase.row, word.row, meaning.row, senses, example.row, pending, problem, actions);
  dialog.append(form);
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  show();
  void define();
}
