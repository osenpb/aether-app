// Files the libraries read at run time, served by the app itself. Excalidraw's Chinese font
// (13 MB) is left out.
import { cpSync, existsSync } from "node:fs";

const copy = (from, to, filter) => existsSync(to) || cpSync(from, to, { recursive: true, filter });

copy("node_modules/@excalidraw/excalidraw/dist/prod/fonts", "public/fonts", (path) => !path.includes("Xiaolai"));
// What PDF.js needs for documents that do not carry their fonts or use special encodings.
for (const folder of ["cmaps", "standard_fonts", "wasm"]) copy(`node_modules/pdfjs-dist/${folder}`, `public/pdf/${folder}`);
