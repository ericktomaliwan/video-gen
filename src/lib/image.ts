/** Browser-only helpers for preparing images before upload. */

// Every model accepts images whose sides are at least 300px; staying above
// that keeps uploads valid everywhere.
const MIN_SIDE = 360;
const MAX_REFERENCE_SIDE = 2048;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(new Error("This image couldn't be read. Try a JPEG or PNG."));
    image.src = src;
  });
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Export failed."))),
      "image/jpeg",
      0.92,
    ),
  );
}

/**
 * Prepares a reference image: no crop, but scaled into the size range the
 * models accept. Rejects shapes outside Seedance's 0.4–2.5 aspect limit.
 */
export async function prepareReference(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const { naturalWidth: w, naturalHeight: h } = image;
    const ratio = w / h;
    if (ratio < 0.4 || ratio > 2.5) {
      throw new Error(
        "Reference images can't be wider than 5:2 or taller than 2:5.",
      );
    }
    const shortSide = Math.min(w, h);
    const longSide = Math.max(w, h);
    let scale = 1;
    if (longSide > MAX_REFERENCE_SIDE) scale = MAX_REFERENCE_SIDE / longSide;
    if (shortSide * scale < MIN_SIDE) scale = MIN_SIDE / shortSide;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return toJpeg(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}
