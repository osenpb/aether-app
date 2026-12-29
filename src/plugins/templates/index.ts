import type { ActivatePlugin, AppAccess } from "../../core/plugins/api";
import { freeName, join, parent } from "../../lib/names";
import { noteName } from "../../lib/links";
import { headings } from "../../lib/outline";
import { decisionText, fillTemplate, NEW_TEMPLATE, nextDecision, PROJECT_NOTES, templateFolder } from "../../lib/templates";

const taken = (app: AppAccess) => app.notes().map(parent);
const folderName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

interface Template {
  id: string;
  label: string;
  description: string;
  chips: string[];
  /** Creates the files and returns the note to open. */
  create(folder: string, app: AppAccess): Promise<string>;
}

const TEMPLATES: Template[] = [
  {
    id: "project", label: "Proyecto", description: "Una carpeta con las notas de partida.",
    chips: [...PROJECT_NOTES.map(([name]) => name), "Decisiones"],
    async create(folder, app) {
      const path = freeName(folder, "Nuevo proyecto", "", taken(app));
      await app.createFolder(path);
      for (const [name, text] of PROJECT_NOTES) await app.create(join(path, `${name}.md`), text);
      await app.createFolder(join(path, "Decisiones"));
      return join(path, `${PROJECT_NOTES[0][0]}.md`);
    },
  },
  {
    id: "decision", label: "Decisión", description: "Numerada según las que ya tiene el proyecto.",
    chips: ["Contexto", "Decisión", "Por qué", "Alternativas"],
    async create(folder, app) {
      const notes = app.notes();
      const next = nextDecision(folder, notes, app.folders());
      const path = freeName(next.folder, `${next.id} - Sin título`, ".md", notes);
      await app.create(path, decisionText(next.id, new Date().toLocaleDateString("sv")));
      return path;
    },
  },
  {
    id: "resources", label: "Resources", description: "Enlaces con su descripción.", chips: ["Enlaces"],
    async create(folder, app) {
      const path = freeName(folder, "resources", ".md", app.notes());
      await app.create(path, "```aether-resources\n```\n");
      return path;
    },
  },
  {
    id: "assets", label: "Carpeta de assets", description: "Galería de archivos y enlaces.", chips: ["Imágenes", "Archivos", "Enlaces"],
    async create(folder, app) {
      const path = freeName(folder, "assets", "", taken(app));
      await app.createFolder(path);
      const note = join(path, `${folderName(path)}.md`);
      await app.create(note, "```aether-assets\n```\n");
      return note;
    },
  },
];

/** The notes of the templates folder, as choices next to the built-in ones. */
async function ownTemplates(app: AppAccess): Promise<Template[]> {
  const root = templateFolder(app.folders());
  const paths = app.notes().filter((path) => path.startsWith(`${root}/`)).sort((a, b) => a.localeCompare(b, "es"));
  return Promise.all(paths.map(async (source) => {
    const name = noteName(source);
    const text = await app.read(source).catch(() => "");
    return {
      id: `own:${source}`, label: name, description: "Plantilla tuya",
      chips: headings(text).map((heading) => heading.text).filter((name) => !name.includes("{{")).slice(0, 4),
      async create(folder: string, app: AppAccess) {
        // Never inside the templates themselves.
        const target = folder === root || folder.startsWith(`${root}/`) ? "" : folder;
        const path = freeName(target, name, ".md", app.notes());
        await app.create(path, fillTemplate(await app.read(source), noteName(path), new Date()));
        return path;
      },
    };
  }));
}

const NEW_OWN: Template = {
  id: "new-template", label: "＋ Crear mi plantilla", description: "Una nota en Plantillas que podrás reutilizar.",
  chips: ["{{titulo}}", "{{fecha}}", "{{hora}}"],
  async create(_folder, app) {
    const root = templateFolder(app.folders());
    if (!app.folders().includes(root)) await app.createFolder(root);
    const path = freeName(root, "Mi plantilla", ".md", app.notes());
    await app.create(path, NEW_TEMPLATE);
    return path;
  },
};

async function fromTemplate(folder: string, app: AppAccess) {
  const all = [...TEMPLATES, ...(await ownTemplates(app)), NEW_OWN];
  const chosen = await app.choose("Nueva desde plantilla", all);
  const template = all.find((t) => t.id === chosen);
  if (!template) return;
  try {
    app.open(await template.create(folder, app));
  } catch (error) {
    app.error(String(error) === "exists" ? "Ya existe algo con ese nombre" : String(error));
  }
}

export const activate: ActivatePlugin = () => ({
  newItems: [{ label: "Nueva desde plantilla…", run: (folder, app) => void fromTemplate(folder, app) }],
});
