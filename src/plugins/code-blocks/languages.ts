import { LanguageDescription, LanguageSupport, StreamLanguage } from "@codemirror/language";

// Each grammar is downloaded from the bundle the first time a note needs it.
const language = (name: string, alias: string[], load: () => Promise<LanguageSupport>) =>
  LanguageDescription.of({ name, alias, load });

export const languages: LanguageDescription[] = [
  language("java", [], async () => (await import("@codemirror/lang-java")).java()),
  language("sql", ["plsql", "postgresql", "mysql"], async () => (await import("@codemirror/lang-sql")).sql()),
  language("javascript", ["js", "jsx"], async () => (await import("@codemirror/lang-javascript")).javascript({ jsx: true })),
  language("typescript", ["ts", "tsx"], async () =>
    (await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: true })),
  language("json", [], async () => (await import("@codemirror/lang-json")).json()),
  language("yaml", ["yml"], async () => (await import("@codemirror/lang-yaml")).yaml()),
  language("python", ["py"], async () => (await import("@codemirror/lang-python")).python()),
  language("rust", ["rs"], async () => (await import("@codemirror/lang-rust")).rust()),
  language("html", ["xml"], async () => (await import("@codemirror/lang-html")).html()),
  language("css", [], async () => (await import("@codemirror/lang-css")).css()),
  language("shell", ["bash", "sh", "zsh"], async () =>
    new LanguageSupport(StreamLanguage.define((await import("@codemirror/legacy-modes/mode/shell")).shell))),
];
