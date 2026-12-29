import type { ActivatePlugin } from "../../core/plugins/api";
import { review } from "./view";
import "./style.css";

export const activate: ActivatePlugin = () => ({
  commands: [{ label: "Repasar tarjetas", keys: "Ctrl+Shift+R", run: (app) => void review(app) }],
});
