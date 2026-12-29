<p align="center">
  <img src="assets/icon.svg" alt="Aether logo" width="128">
</p>

<h1 align="center">Aether</h1>

<p align="center">
  A desktop app for writing and organising technical notes.<br>
  Your notes are plain Markdown files in a folder on your computer: no account, no server, no lock-in.
</p>

It is built for the things a developer writes every day: project notes, architecture decisions, diagrams, snippets and a daily log.

> **Status:** early development, used and tested on Windows. The interface is currently in Spanish.

![Editor with a folding table of contents and the note outline](docs/screenshots/editor.png)

## Features

**Writing**
- Live Markdown preview: the markup shows only where the cursor is.
- `/` menu to insert headings, tables, callouts, code blocks, diagrams and a table of contents.
- Folding table of contents and an outline panel.
- One shortcut to tidy up spacing (`Shift+Alt+F`).

**Organising**
- Links between notes, backlinks and tags.
- Command palette (`Ctrl+K`), search with the matching line, pinned and recent notes.
- Folder icons and colours, templates for new projects and decisions, a daily log.
- Database views (table and kanban) built from the properties of your notes.

**Diagrams and drawings**
- [D2](https://d2lang.com) and [Mermaid](https://mermaid.js.org) code blocks.
- Excalidraw drawings (read only).

**Making it yours**
- Five themes, plus your own colours, fonts, size and zoom.
- Features live in plugins that can be switched off.

### Diagrams as code

![A D2 diagram inside a note](docs/screenshots/diagrams.png)

### Decision log

Every `DEC-…` note in a folder, in one table with its status and summary.

![Table of architecture decisions](docs/screenshots/decisions.png)

### Command palette

![Command palette listing notes and actions](docs/screenshots/palette.png)

## Running it

You need [Node.js](https://nodejs.org) 20.19 or later, [Rust](https://rustup.rs) and the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run tauri dev      # development
npm run tauri build    # release binary in src-tauri/target/release
npm test               # tests
```

On first start, choose the folder that holds your notes. Aether keeps its settings in a `.aether` directory inside it.

## Built with

[Tauri](https://tauri.app) (Rust) for the desktop shell and file access, TypeScript for the interface and [CodeMirror 6](https://codemirror.net) for the editor.

```
src/core      editor, views and app wiring
src/lib       logic without UI, with its tests
src/plugins   optional features
src-tauri     Rust: files and windows
```
