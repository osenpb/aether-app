import type { ActivatePlugin } from "../../core/plugins/api";
import { showCalendar } from "./view";
import "./style.css";

export const activate: ActivatePlugin = () => ({
  commands: [{ label: "Calendario", keys: "Ctrl+Shift+C", icon: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5", run: (app) => void showCalendar(app) }],
});
