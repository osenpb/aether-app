// Cards drawn in the note itself: click to turn one over, the pencil to change it.
import { EditorState, Range, StateEffect, StateField } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView, WidgetType } from "@codemirror/view";
import { cardSpans } from "../../lib/cards";

class CardWidget extends WidgetType {
  constructor(readonly question: string, readonly answer: string) { super(); }
  eq(other: CardWidget) { return other.question === this.question && other.answer === this.answer; }

  toDOM(view: EditorView) {
    const wrap = document.createElement("div");
    wrap.className = "cm-flip";
    const card = document.createElement("button");
    card.type = "button";
    card.className = "cm-flip-card";
    card.title = "Voltear";
    const face = (className: string, label: string, text: string) => {
      const side = document.createElement("span");
      side.className = className;
      const small = document.createElement("small");
      small.textContent = label;
      side.append(small, text);
      return side;
    };
    card.append(face("front", "Pregunta", this.question), face("back", "Respuesta", this.answer));
    card.onclick = () => card.classList.toggle("turned");
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "cm-flip-edit";
    edit.title = "Editar la tarjeta";
    edit.textContent = "✎";
    edit.onclick = () => {
      view.dispatch({ selection: { anchor: view.posAtDOM(wrap) } });
      view.focus();
    };
    wrap.append(card, edit);
    return wrap;
  }

  ignoreEvent() { return true; }
}

const focus = StateEffect.define<boolean>();

function draw(state: EditorState, focused: boolean): DecorationSet {
  const out: Range<Decoration>[] = [];
  let end = -1;
  for (const span of cardSpans(state.doc.toString())) {
    if (span.from <= end) continue;
    end = span.to;
    const from = state.doc.line(span.from + 1).from, to = state.doc.line(span.to + 1).to;
    // While it is being written, the card stays as text.
    if (focused && state.selection.ranges.some((range) => range.from <= to && range.to >= from)) continue;
    out.push(Decoration.replace({ widget: new CardWidget(span.question, span.answer), block: true }).range(from, to));
  }
  return Decoration.set(out);
}

const field = StateField.define<{ focused: boolean; set: DecorationSet }>({
  create: (state) => ({ focused: false, set: draw(state, false) }),
  update(value, tr) {
    let focused = value.focused;
    for (const effect of tr.effects) if (effect.is(focus)) focused = effect.value;
    if (!tr.docChanged && !tr.selection && focused === value.focused) return value;
    return { focused, set: draw(tr.state, focused) };
  },
  provide: (f) => EditorView.decorations.from(f, (value) => value.set),
});

export const cardBlocks = [field, EditorView.focusChangeEffect.of((_, focusing) => focus.of(focusing))];
