// Which parts of the window are visible.
import { byId } from "../dom";

const flag = (key: string) => !!localStorage.getItem(key);
const setFlag = (key: string, on: boolean) => localStorage.setItem(key, on ? "1" : "");

const WIDTH = "sidebarWidth";

/** Dragging the edge of the sidebar sets its width; a double click forgets it. */
function bindResize(resized: () => void) {
  const handle = byId("resize"), aside = document.querySelector("aside")!;
  const set = (width: number | null) => {
    if (width === null) document.body.style.removeProperty("--sidebar-width");
    else document.body.style.setProperty("--sidebar-width", `${Math.round(Math.max(200, Math.min(560, width)))}px`);
    resized();
  };
  const saved = Number(localStorage.getItem(WIDTH));
  if (saved) set(saved);
  handle.onpointerdown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    handle.classList.add("dragging");
  };
  handle.onpointermove = (event) => {
    if (handle.hasPointerCapture(event.pointerId)) set(event.clientX - aside.getBoundingClientRect().left);
  };
  handle.onlostpointercapture = () => {
    handle.classList.remove("dragging");
    // What is stored is what was asked for, not what a narrow window allowed.
    localStorage.setItem(WIDTH, String(parseInt(document.body.style.getPropertyValue("--sidebar-width")) || ""));
  };
  handle.ondblclick = () => {
    localStorage.removeItem(WIDTH);
    set(null);
  };
}

export function createLayout(resized: () => void) {
  bindResize(resized);
  function apply() {
    document.body.classList.toggle("no-sidebar", flag("noSidebar"));
    resized();
  }
  const toggle = (key: string) => {
    setFlag(key, !flag(key));
    apply();
  };
  byId("toggle").onclick = byId("show-sidebar").onclick = () => toggle("noSidebar");
  const toc = () => {
    const off = flag("noOutline");
    document.body.classList.toggle("no-outline", off);
    byId("toc").classList.toggle("active", !off);
  };
  byId("toc").onclick = () => {
    setFlag("noOutline", !flag("noOutline"));
    toc();
    resized();
  };
  toc();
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
