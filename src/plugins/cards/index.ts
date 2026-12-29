import type { ActivatePlugin } from "../../core/plugins/api";
import { capture } from "./capture";
import { cardBlocks } from "./editor";
import { review } from "./view";
import "./style.css";

export const activate: ActivatePlugin = () => ({
  editor: cardBlocks,
  commands: [{
    label: "Añadir al vocabulario",
    keys: "Ctrl+Shift+A",
    icon: "M4 5h9M4 10h9M4 15h6M17 13v8M13 17h8",
    onSelection: "+ Vocabulario",
    run: (app) => void capture(app),
  }, { label: "Repasar tarjetas", keys: "Ctrl+Shift+R", icon: "M8 8h12v12H8zM5 16H4V4h12v1", run: (app) => void review(app) }],
});
