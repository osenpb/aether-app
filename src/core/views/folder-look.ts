// Picking the icon and colour of a folder.
import type { FolderLook } from "../../lib/settings";
import { el } from "../dom";
import { TONES } from "./tree";

const ICONS = ["📚", "🧠", "💻", "⚙️", "🗄️", "☁️", "🔒", "🌐", "📊", "🧮", "⚖️", "🎨", "🚀", "💼", "💰", "✍️", "🎓", "🗺️", "🐧", "🤖", "📦", "📝", "🎬", "❤️"];

export function folderLookDialog(name: string, current: FolderLook, change: (look: FolderLook) => void) {
  const dialog = el("dialog", "look");
  const look = { ...current };
  const draw = () => {
    const colors = el("div", "look-colors");
    colors.append(...TONES.map((tone) => {
      const button = el("button", look.color === tone ? "active" : "");
      button.style.background = tone;
      button.title = tone;
      button.onclick = () => set({ color: tone });
      return button;
    }));
    const icons = el("div", "look-icons");
    icons.append(...ICONS.map((icon) => {
      const button = el("button", look.icon === icon ? "active" : "", icon);
      button.onclick = () => set({ icon });
      return button;
    }));
    const reset = el("button", "plain", "Volver a la inicial");
    reset.onclick = () => {
      delete look.icon;
      delete look.color;
      change({ ...look });
      draw();
    };
    const done = el("button", "plain", "Listo");
    done.onclick = () => dialog.close();
    const actions = el("div", "actions");
    actions.append(reset, done);
    dialog.replaceChildren(el("h3", "", name), colors, icons, actions);
  };
  const set = (part: FolderLook) => {
    Object.assign(look, part);
    change({ ...look });
    draw();
  };
  dialog.onclose = () => dialog.remove();
  dialog.onmousedown = (event) => { if (event.target === dialog) dialog.close(); };
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
