/** Réduit une photo pour l'envoi : JPEG, assez légère pour en publier plusieurs ensemble. */
export async function compressPhoto(
  file: File,
  options?: { maxEdge?: number },
): Promise<{ preview: string; content: string }> {
  const bitmap = await createImageBitmap(file);
  try {
    let maxEdge = Math.min(1600, Math.max(1, options?.maxEdge ?? 1400));
    let quality = 0.8;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("photo");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      const preview = canvas.toDataURL("image/jpeg", quality);
      const content = preview.split(",")[1] ?? "";
      if (content.length >= 32 && content.length <= 400_000) return { preview, content };
      quality = Math.max(0.45, quality - 0.12);
      maxEdge = Math.round(maxEdge * 0.8);
    }
    throw new Error("size");
  } finally {
    bitmap.close();
  }
}

export function photoFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return base.slice(0, 80) || "Photo";
}
