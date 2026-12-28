// Menus, confirmations and notices, styled like the rest of the app.

export interface MenuItem { label: string; hint?: string; danger?: boolean; run: () => void }

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") => {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
};

let closeOpenMenu = () => {};

export function menu(x: number, y: number, items: (MenuItem | null)[]) {
  closeOpenMenu();
  const box = make("div", "menu");
  const close = () => {
    box.remove();
    window.removeEventListener("mousedown", outside, true);
    window.removeEventListener("keydown", keys, true);
    window.removeEventListener("blur", close);
  };
  const outside = (event: Event) => { if (!box.contains(event.target as Node)) close(); };
  const keys = (event: KeyboardEvent) => {
    const buttons = [...box.querySelectorAll("button")];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Escape") close();
    else if (event.key === "ArrowDown") buttons[(at + 1) % buttons.length].focus();
    else if (event.key === "ArrowUp") buttons[(at <= 0 ? buttons.length : at) - 1].focus();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  for (const item of items) {
    if (!item) { box.append(make("hr", "")); continue; }
    const button = make("button", item.danger ? "danger" : "");
    button.append(make("span", "", item.label), make("small", "", item.hint ?? ""));
    button.onclick = () => { close(); item.run(); };
    box.append(button);
  }
  document.body.append(box);
  // Keep it inside the window.
  box.style.left = `${Math.min(x, innerWidth - box.offsetWidth - 8)}px`;
  box.style.top = `${Math.min(y, innerHeight - box.offsetHeight - 8)}px`;
  window.addEventListener("mousedown", outside, true);
  window.addEventListener("keydown", keys, true);
  window.addEventListener("blur", close);
  closeOpenMenu = close;
}

export function confirmDialog(title: string, message: string, action: string): Promise<boolean> {
  const dialog = make("dialog", "confirm");
  const cancel = make("button", "plain", "Cancelar"), ok = make("button", "plain danger", action);
  const buttons = make("div", "actions");
  buttons.append(cancel, ok);
  dialog.append(make("h3", "", title), make("p", "", message), buttons);
  document.body.append(dialog);
  return new Promise((resolve) => {
    cancel.onclick = () => dialog.close();
    ok.onclick = () => dialog.close("ok");
    dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue === "ok"); };
    dialog.showModal();
    cancel.focus();
  });
}

export function shortcutsDialog(shortcuts: [string, string][]) {
  const dialog = make("dialog", "confirm");
  dialog.append(make("h3", "", "Atajos de teclado"));
  for (const [what, keys] of shortcuts) {
    const row = make("div", "shortcut");
    row.append(make("span", "", what), make("kbd", "", keys));
    dialog.append(row);
  }
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
  dialog.showModal();
}

export function toast(message: string, kind: "info" | "error" = "info") {
  const box = document.getElementById("toasts")!;
  const note = make("div", `toast ${kind}`, message);
  box.append(note);
  setTimeout(() => note.remove(), kind === "error" ? 7000 : 3500);
}
