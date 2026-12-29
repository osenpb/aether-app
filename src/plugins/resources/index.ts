import type { ActivatePlugin } from "../../core/plugins/api";
import { renderResources } from "./view";
import "./style.css";

export const activate: ActivatePlugin = () => ({
  blocks: { "aether-resources": renderResources },
});
