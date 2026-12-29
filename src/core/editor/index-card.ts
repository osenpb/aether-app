// The index of a note as a compact card: sections shown, their parts folded. The file stays a list.
import { EditorView, WidgetType } from "@codemirror/view";
import type { IndexItem } from "../../lib/toc";

/** Sections left open, kept while the editor builds the card again. */
const open = new Set<string>();

function button(className: string, text: string, run: () => void) {
  const node = document.createElement("button");
  node.className = className;
  node.textContent = text;
  node.onclick = run;
  return node;
}

export class IndexCard extends WidgetType {
  private readonly key: string;
  constructor(readonly items: IndexItem[]) {
    super();
    this.key = JSON.stringify(items);
  }
  eq(other: IndexCard) { return other.key === this.key; }

  toDOM(view: EditorView) {
    const card = document.createElement("div");
    card.className = "cm-index";
    const draw = () => {
      const rows: HTMLElement[] = [];
      let shown = true, section = "";
      this.items.forEach((item, i) => {
        const parts = item.depth === 0 && (this.items[i + 1]?.depth ?? 0) > 0;
        if (item.depth === 0) {
          section = item.target;
          shown = open.has(section);
        } else if (!shown) return;
        const row = document.createElement("div");
        row.className = `cm-index-row depth-${Math.min(item.depth, 3)}`;
        if (item.depth === 0) {
          const target = item.target;
          const fold = button("cm-index-fold", parts ? "›" : "", () => {
            if (!open.delete(target)) open.add(target);
            draw();
          });
          fold.classList.toggle("open", open.has(target));
          fold.disabled = !parts;
          row.append(fold);
        }
        // The editor follows links of this class, so the card needs no handler of its own.
        const link = document.createElement("span");
        link.className = "cm-wikilink";
        link.dataset.target = item.target;
        link.textContent = item.label;
        row.append(link);
        rows.push(row);
      });

      const sections = this.items.filter((item, i) => item.depth === 0 && (this.items[i + 1]?.depth ?? 0) > 0);
      const all = sections.every((item) => open.has(item.target));
      const bar = document.createElement("div");
      bar.className = "cm-index-bar";
      if (sections.length) bar.append(button("", all ? "Plegar todo" : "Mostrar todo", () => {
        for (const item of sections) all ? open.delete(item.target) : open.add(item.target);
        draw();
      }));
      bar.append(button("", "Editar", () => {
        const line = view.state.doc.lineAt(view.posAtDOM(card));
        view.dispatch({ selection: { anchor: line.to } });
        view.focus();
      }));
      card.replaceChildren(...rows, bar);
      view.requestMeasure();
    };
    draw();
    return card;
  }

  ignoreEvent(event: Event) { return !(event.target as HTMLElement).closest(".cm-wikilink"); }
}
