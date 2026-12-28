// Something drawn after the last line of the note, such as who links to it.
import { Extension, StateField } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, WidgetType } from "@codemirror/view";

export type DrawFooter = (resized: () => void) => HTMLElement;

class Footer extends WidgetType {
  constructor(readonly draw: DrawFooter) { super(); }
  eq(other: Footer) { return other.draw === this.draw; }
  toDOM(view: EditorView) { return this.draw(() => view.requestMeasure()); }
  ignoreEvent() { return true; }
}

export function noteFooter(draw: DrawFooter): Extension {
  const widget = Decoration.widget({ widget: new Footer(draw), block: true, side: 1 });
  const at = (length: number): DecorationSet => Decoration.set(widget.range(length));
  return StateField.define<DecorationSet>({
    create: (state) => at(state.doc.length),
    update: (value, tr) => (tr.docChanged ? at(tr.state.doc.length) : value),
    provide: (field) => EditorView.decorations.from(field),
  });
}
