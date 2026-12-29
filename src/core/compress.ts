// Turns a picture into WebP when that makes it lighter.
import type { Quality } from "../lib/pictures";

/** GIF and SVG are left alone: they would lose their movement or their sharpness. */
const CONVERTIBLE = /\.(png|jpe?g|bmp)$/i;

export async function compress(name: string, bytes: ArrayBuffer, quality: Quality) {
  const same = { name, bytes };
  if (quality === "original" || !CONVERTIBLE.test(name)) return same;
  try {
    const image = await createImageBitmap(new Blob([bytes]));
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    image.close();
    // At quality 1 the browser writes WebP without loss.
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", quality === "sin pérdida" ? 1 : 0.9));
    if (!blob || blob.type !== "image/webp" || blob.size >= bytes.byteLength) return same;
    return { name: name.replace(CONVERTIBLE, ".webp"), bytes: await blob.arrayBuffer() };
  } catch {
    // A file that is not really a picture is kept as it came.
    return same;
  }
}
