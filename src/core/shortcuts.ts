// Every keyboard shortcut in one table, used both to run them and to list them.

export interface Shortcut {
  label: string;
  /** As shown to the user, such as "Ctrl+Shift+F". */
  keys: string;
  run(event: KeyboardEvent): void | false;
}

export function matches(keys: string, event: Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "shiftKey">) {
  const parts = keys.split("+");
  const key = parts.pop()!;
  const wanted = { "←": "arrowleft", "→": "arrowright" }[key] ?? key.toLowerCase();
  return event.key.toLowerCase() === wanted
    && event.ctrlKey === parts.includes("Ctrl")
    && event.altKey === parts.includes("Alt")
    && (event.shiftKey === parts.includes("Shift"));
}

/** A shortcut whose `run` returns false leaves the key to whatever has the focus. */
export function bindShortcuts(shortcuts: Shortcut[]) {
  window.addEventListener("keydown", (event) => {
    const found = shortcuts.find((shortcut) => matches(shortcut.keys, event));
    if (found && found.run(event) !== false) event.preventDefault();
  }, true);
}
