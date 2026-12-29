import type { ActivatePlugin } from "../../core/plugins/api";
import { showCalendar } from "./view";
import "./style.css";

export const activate: ActivatePlugin = () => ({
  commands: [{ label: "Calendario", keys: "Ctrl+Shift+C", run: (app) => void showCalendar(app) }],
});
