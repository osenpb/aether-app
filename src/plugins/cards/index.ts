import type { ActivatePlugin } from "../../core/plugins/api";
import { cardBlocks } from "./editor";
import { review } from "./view";
import "./style.css";

export const activate: ActivatePlugin = () => ({
  editor: cardBlocks,
  commands: [{ label: "Repasar tarjetas", keys: "Ctrl+Shift+R", icon: "M8 8h12v12H8zM5 16H4V4h12v1", run: (app) => void review(app) }],
});
