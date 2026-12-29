// A drawing on screen: the wheel zooms, dragging moves it. It only reads.
import { el } from "../dom";

export function drawingViewer(render: () => Promise<SVGSVGElement>): HTMLElement {
  const root = el("div", "drawing");
  const sheet = el("div", "drawing-sheet");
  root.append(el("p", "drawing-note", "Cargando dibujo…"));
  let scale = 1, x = 0, y = 0;
  const place = () => (sheet.style.transform = `translate(${x}px, ${y}px) scale(${scale})`);

  void render().then((svg) => {
    const width = Number(svg.getAttribute("width")) || 800, height = Number(svg.getAttribute("height")) || 600;
    sheet.append(svg);
    const fit = () => {
      scale = Math.min(1.5, root.clientWidth / width, root.clientHeight / height) || 1;
      x = (root.clientWidth - width * scale) / 2;
      y = (root.clientHeight - height * scale) / 2;
      place();
    };
    const button = el("button", "drawing-fit", "Ajustar");
    button.onclick = fit;
    root.replaceChildren(sheet, button, el("p", "drawing-note", "Solo lectura · rueda para acercar, arrastra para mover"));
    fit();
  }, (error) => root.replaceChildren(el("p", "drawing-note", `No se pudo abrir el dibujo: ${error}`)));

  root.onwheel = (event) => {
    event.preventDefault();
    const box = root.getBoundingClientRect();
    const px = event.clientX - box.left, py = event.clientY - box.top;
    const next = Math.min(8, Math.max(0.05, scale * Math.exp(-event.deltaY / 500)));
    // The point under the cursor stays where it is.
    x = px - ((px - x) * next) / scale;
    y = py - ((py - y) * next) / scale;
    scale = next;
    place();
  };
  root.onpointerdown = (event) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
    event.preventDefault();
    root.setPointerCapture(event.pointerId);
  };
  root.onpointermove = (event) => {
    if (!root.hasPointerCapture(event.pointerId)) return;
    x += event.movementX;
    y += event.movementY;
    place();
  };
  return root;
}
