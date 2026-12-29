// Typing "/" on an empty line offers blocks to insert.
import { autocompletion, Completion, CompletionContext, pickedCompletion } from "@codemirror/autocomplete";
import type { EditorView } from "@codemirror/view";
import { contents } from "../../lib/toc";

/** `$` marks where the cursor ends up. */
const BLOCKS: [name: string, detail: string, text: string][] = [
  ["Título", "grande", "# $"],
  ["Subtítulo", "mediano", "## $"],
  ["Apartado", "pequeño", "### $"],
  ["Lista", "viñetas", "- $"],
  ["Casilla", "tarea", "- [ ] $"],
  ["Índice", "tabla de contenidos (toc)", "## Índice\n\n- [[#$]]"],
  ["Tabla", "2 columnas", "| $ |  |\n|---|---|\n|  |  |"],
  ["Destacado", "nota", "> [!note] $"],
  ["Aviso", "cuidado", "> [!warning] $"],
  ["Cita", "", "> $"],
  ["Tarea con fecha", "calendario", "- [ ] $ 📅 {hoy}"],
  ["Tarjeta", "repaso", "$ :: "],
  ["Código", "bloque", "```$\n\n```"],
  ["Mermaid", "diagrama", "```mermaid\nflowchart LR\n  A$ --> B\n```\n"],
  ["D2", "diagrama", "```d2\na$ -> b\n```\n"],
  ["Resources", "enlaces", "```aether-resources\n```\n$"],
  ["Separador", "línea", "---\n$"],
  ["Fecha", "de hoy", ""],
];

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function expand(text: string) {
  const at = text.indexOf("$");
  return { insert: text.replace("$", ""), cursor: at < 0 ? text.length : at };
}

/** The index is filled with the headings the note already has. */
function filled(name: string, template: string, doc: string) {
  if (name === "Fecha") return expand(`${new Date().toLocaleDateString("sv")}$`);
  const list = name === "Índice" ? contents(doc) : null;
  template = template.replace("{hoy}", new Date().toLocaleDateString("sv"));
  if (!list) return expand(template);
  const insert = `## Índice\n\n${list}\n`;
  return { insert, cursor: insert.length };
}

function insert(name: string, template: string) {
  return (view: EditorView, completion: Completion, from: number, to: number) => {
    const { insert, cursor } = filled(name, template, view.state.doc.toString());
    view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + cursor }, annotations: pickedCompletion.of(completion) });
  };
}

export function slashSource(context: CompletionContext) {
  const found = context.matchBefore(/\/[\p{L}0-9]*/u);
  if (!found || context.state.doc.lineAt(found.from).from !== found.from) return null;
  const wanted = plain(found.text.slice(1));
  return {
    from: found.from,
    filter: false,
    options: BLOCKS.filter(([name, detail]) => plain(`${name} ${detail}`).includes(wanted))
      .map(([label, detail, text]) => ({ label, detail, apply: insert(label, text) })),
  };
}

export const slashMenu = autocompletion({ override: [slashSource], icons: false });
