// The settings window: sections on the left, their controls on the right.
import { Appearance, defaults, MONO_FONTS, RANGES, Settings, TEXT_FONTS } from "../../lib/settings";
import { QUALITIES, Quality } from "../../lib/pictures";
import { Theme, themeOf, themes } from "../../lib/themes";
import { byId, el } from "../dom";
import type { PluginManifest } from "../plugins/api";
import { isEnabled, optionsOf } from "../plugins/host";
import type { SettingsStore } from "../settings-store";

type Change = (change: (settings: Settings) => void) => void;

function row(label: string, description: string, control: HTMLElement) {
  const box = el("label", "setting");
  const text = el("div");
  text.append(el("span", "", label), el("small", "", description));
  box.append(text, control);
  return box;
}

function toggle(value: boolean, change: (value: boolean) => void) {
  const input = el("input", "switch");
  input.type = "checkbox";
  input.checked = value;
  input.onchange = () => change(input.checked);
  return input;
}

function color(value: string, change: (value: string) => void) {
  const input = el("input", "color");
  input.type = "color";
  input.value = value;
  input.oninput = () => change(input.value);
  return input;
}

function select(value: string, options: string[], change: (value: string) => void) {
  const input = el("select");
  input.append(...options.map((option) => new Option(option.replace(" Variable", ""), option, false, option === value)));
  input.onchange = () => change(input.value);
  return input;
}

function range(value: number, [min, max, step]: readonly number[], change: (value: number) => void) {
  const box = el("div", "range");
  const input = el("input");
  input.type = "range";
  Object.assign(input, { min: String(min), max: String(max), step: String(step), value: String(value) });
  const shown = el("span", "", String(value));
  input.oninput = () => {
    shown.textContent = input.value;
    change(Number(input.value));
  };
  box.append(input, shown);
  return box;
}

export interface SettingsHost {
  store: SettingsStore;
  plugins: PluginManifest[];
  shortcuts(): [label: string, keys: string][];
}

export function createSettingsWindow(host: SettingsHost) {
  const dialog = byId<HTMLDialogElement>("settings-window");
  let section = "appearance";

  const change: Change = (mutate) => host.store.update(mutate);
  const look = <K extends keyof Appearance>(key: K) => (value: Appearance[K]) =>
    change((s) => (s.appearance[key] = value));

  function themeCard(theme: Theme, active: boolean) {
    const card = el("button", active ? "active" : "");
    card.dataset.theme = theme.id;
    const { values } = theme;
    const preview = el("div", "preview");
    const bar = el("i");
    bar.style.background = values.sidebar;
    const page = el("span", "", "Aa");
    Object.assign(page.style, { flex: "1", background: values.background, color: values.text, fontFamily: `"${values.textFont}"` });
    const link = el("b", "", "enlace");
    link.style.color = values.link;
    page.append(link);
    preview.append(bar, page);
    card.append(preview, el("strong", "", theme.name), el("small", "", theme.description));
    card.onclick = () => {
      change((s) => Object.assign(s.appearance, values, { theme: theme.id }));
      render();
    };
    return card;
  }

  function appearance(): HTMLElement[] {
    const a = host.store.current.appearance;
    const reset = el("button", "plain", "Restablecer");
    reset.onclick = () => {
      change((s) => {
        const { zoom, theme, readableWidth, coloredHeadings } = s.appearance;
        s.appearance = { ...defaults().appearance, ...themeOf(theme).values, zoom, theme, readableWidth, coloredHeadings };
      });
      render();
    };
    const cards = el("div", "themes");
    cards.append(...themes.map((theme) => themeCard(theme, theme.id === a.theme)));
    return [
      cards,
      row("Zoom", "También con Ctrl +, Ctrl − y Ctrl 0.", range(a.zoom, RANGES.zoom, look("zoom"))),
      row("Fondo de la nota", "", color(a.background, look("background"))),
      row("Fondo de las barras", "", color(a.sidebar, look("sidebar"))),
      row("Color del texto", "", color(a.text, look("text"))),
      row("Color de los enlaces", "", color(a.link, look("link"))),
      row("Color del código", "", color(a.code, look("code"))),
      row("Fuente", "Para las notas. La interfaz usa Inter.", select(a.textFont, TEXT_FONTS, look("textFont"))),
      row("Fuente del código", "", select(a.monoFont, MONO_FONTS, look("monoFont"))),
      row("Tamaño del texto", "", range(a.textSize, RANGES.textSize, look("textSize"))),
      row("Interlineado", "", range(a.lineHeight, RANGES.lineHeight, look("lineHeight"))),
      row("Títulos con color", "Cada tema tiene el suyo.", toggle(a.coloredHeadings, look("coloredHeadings"))),
      row("Ancho de lectura", "Limita el ancho de la nota.", toggle(a.readableWidth, look("readableWidth"))),
      row("Valores de partida", "Vuelve a los colores y fuentes del tema elegido.", reset),
    ];
  }

  function editor(): HTMLElement[] {
    const e = host.store.current.editor;
    return [
      row("Título en la nota", "Muestra el nombre sobre el texto; editarlo renombra.",
        toggle(e.showTitle, (v) => change((s) => (s.editor.showTitle = v)))),
      row("Compresión de imágenes", "Al pegar en una nota o añadir a una carpeta de imágenes. Equilibrada pesa mucho menos.",
        select(e.images, QUALITIES, (v) => change((s) => (s.editor.images = v as Quality)))),
      row("Corrector ortográfico", "El de Windows.", toggle(e.spellcheck, (v) => change((s) => (s.editor.spellcheck = v)))),
    ];
  }

  function shortcuts(): HTMLElement[] {
    return host.shortcuts().map(([label, keys]) => row(label, "", el("kbd", "", keys)));
  }

  function pluginList(): HTMLElement[] {
    return host.plugins.map((plugin) => {
      const control = toggle(isEnabled(plugin, host.store.current), (on) => {
        change((s) => {
          s.plugins[plugin.id] = { options: s.plugins[plugin.id]?.options ?? {}, enabled: on };
        });
        render();
      });
      control.dataset.plugin = plugin.id;
      return row(plugin.name, plugin.description, control);
    });
  }

  function pluginOptions(plugin: PluginManifest): HTMLElement[] {
    const values = optionsOf(plugin, host.store.current);
    return plugin.options.map((option) => row(option.label, option.description, toggle(values[option.key], (on) =>
      change((s) => {
        const entry = (s.plugins[plugin.id] ??= { options: {} });
        entry.options[option.key] = on;
      }))));
  }

  function render() {
    const nav = el("nav");
    const item = (id: string, label: string) => {
      const button = el("button", id === section ? "active" : "", label);
      button.dataset.section = id;
      button.onclick = () => {
        section = id;
        render();
      };
      return button;
    };
    const active = host.plugins.filter((p) => p.options.length && isEnabled(p, host.store.current));
    nav.append(item("appearance", "Apariencia"), item("editor", "Editor"), item("shortcuts", "Atajos"), item("plugins", "Plugins"));
    if (active.length) nav.append(el("h4", "", "Plugins activos"), ...active.map((p) => item(p.id, p.name)));

    const titles: Record<string, [string, () => HTMLElement[]]> = {
      appearance: ["Apariencia", appearance],
      editor: ["Editor", editor],
      shortcuts: ["Atajos de teclado", shortcuts],
      plugins: ["Plugins", pluginList],
    };
    const plugin = active.find((p) => p.id === section);
    const [title, content] = plugin ? [plugin.name, () => pluginOptions(plugin)] : (titles[section] ?? titles.appearance);
    const body = el("section");
    const close = el("button", "close", "×");
    close.title = "Cerrar (Esc)";
    close.onclick = () => dialog.close();
    body.append(close, el("h2", "", title), ...content());
    dialog.replaceChildren(nav, body);
  }

  // A click on the dimmed area around the window closes it.
  dialog.onmousedown = (event) => { if (event.target === dialog) dialog.close(); };

  return () => {
    if (dialog.open) return;
    render();
    dialog.showModal();
  };
}
