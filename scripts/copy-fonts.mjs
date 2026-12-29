// The fonts Excalidraw draws with, served by the app itself. The Chinese one (13 MB) is left out.
import { cpSync, existsSync } from "node:fs";

const from = "node_modules/@excalidraw/excalidraw/dist/prod/fonts";
if (!existsSync("public/fonts")) cpSync(from, "public/fonts", { recursive: true, filter: (path) => !path.includes("Xiaolai") });
