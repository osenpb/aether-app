// Which parts of the window are visible.
import { byId } from "../dom";

const flag = (key: string) => !!localStorage.getItem(key);
const setFlag = (key: string, on: boolean) => localStorage.setItem(key, on ? "1" : "");

export function createLayout(resized: () => void) {
  function apply() {
    document.body.classList.toggle("no-sidebar", flag("noSidebar"));
    document.documentElement.style.setProperty("--note-width", flag("narrow") ? "780px" : "none");
    byId("width").classList.toggle("active", flag("narrow"));
    resized();
  }
  const toggle = (key: string) => {
    setFlag(key, !flag(key));
    apply();
  };
  byId("toggle").onclick = () => toggle("noSidebar");
  byId("width").onclick = () => toggle("narrow");
  apply();

  return {
    toggleSidebar: () => toggle("noSidebar"),
    /** The sidebar shows either the file tree or the search. */
    showView(view: "files" | "search") {
      setFlag("noSidebar", false);
      apply();
      document.body.dataset.view = view;
      byId("view-files").classList.toggle("active", view === "files");
      byId("view-search").classList.toggle("active", view === "search");
    },
  };
}
