// The plugins Aether ships. Adding one is adding its manifest here.
import type { PluginManifest } from "../core/plugins/api";
import { assets } from "./assets/manifest";
import { calendar } from "./calendar/manifest";
import { cards } from "./cards/manifest";
import { dictionary } from "./dictionary/manifest";
import { codeBlocks } from "./code-blocks/manifest";
import { decisions } from "./decisions/manifest";
import { d2 } from "./d2/manifest";
import { database } from "./database/manifest";
import { library } from "./library/manifest";
import { mermaid } from "./mermaid/manifest";
import { resources } from "./resources/manifest";
import { templates } from "./templates/manifest";

export const plugins: PluginManifest[] = [codeBlocks, database, resources, assets, templates, mermaid, d2, decisions, calendar, cards, library, dictionary];
