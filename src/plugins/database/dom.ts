export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** A text box for a short answer: Enter accepts, Escape or leaving it empty cancels. */
export function ask(initial: string, placeholder: string, accept: (value: string) => void, cancel: () => void) {
  const input = el("input", "ask");
  input.value = initial;
  input.placeholder = placeholder;
  input.spellcheck = false;
  let done = false;
  const finish = (keep: boolean) => {
    if (done) return;
    done = true;
    const value = input.value.trim();
    if (keep && value && value !== initial) accept(value);
    else cancel();
  };
  input.onkeydown = (event) => {
    if (event.key === "Enter") finish(true);
    if (event.key === "Escape") finish(false);
  };
  input.onblur = () => finish(true);
  requestAnimationFrame(() => {
    input.focus();
    input.select();
  });
  return input;
}
