/** Réduit une photo pour l'envoi : 1400 px maximum, JPEG. */
export async function compressPhoto(file: File): Promise<{ preview: string; content: string }> {
  const bitmap = await createImageBitmap(file);
  try {
    const max = 1400;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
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
    const preview = canvas.toDataURL("image/jpeg", 0.8);
    const content = preview.split(",")[1] ?? "";
    if (content.length < 32 || content.length > 800_000) {
      throw new Error("size");
    }
    return { preview, content };
  } finally {
    bitmap.close();
  }
}

export function photoFileName(name: string): string {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  return base.slice(0, 80) || "Photo";
}
