import type { ActivatePlugin } from "../../core/plugins/api";
import { renderAssets } from "./view";
import "../resources/style.css";
import "./style.css";

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-assets": renderAssets },
});
