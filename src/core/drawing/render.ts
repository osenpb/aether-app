// Turns a drawing into an SVG. Loaded only when there is one to show.
import { exportToSvg } from "@excalidraw/excalidraw";
import { parseDrawing } from "../../lib/excalidraw";

(window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = "/";

const dataUrl = async (url: string) => {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export async function drawingSvg(text: string, image: (name: string) => Promise<string> | null): Promise<SVGSVGElement> {
  const drawing = parseDrawing(text);
  const files: Record<string, unknown> = {};
  for (const [id, name] of drawing.embedded) {
    const url = image(name);
    if (url) files[id] = { id, dataURL: await dataUrl(await url), mimeType: "image/png", created: 0 };
  }
  const elements = (drawing.elements as { isDeleted?: boolean }[]).filter((e) => !e.isDeleted);
  return exportToSvg({
    elements: elements as never,
    files: files as never,
    exportPadding: 24,
    appState: {
      ...drawing.appState,
      exportBackground: false,
      exportWithDarkMode: document.documentElement.dataset.theme !== "papel",
    } as never,
  });
}
