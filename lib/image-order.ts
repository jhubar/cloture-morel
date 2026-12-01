import orderData from "@/data/image-order.json";

export interface ImageOrderFile {
  galleries: Record<string, string[]>;
}

export function savedImageOrder(): Record<string, string[]> {
  const galleries = (orderData as ImageOrderFile).galleries;
  return galleries && typeof galleries === "object" ? galleries : {};
}

/** Réordonne les photos. Une photo absente de l'ordre enregistré reste à la fin. */
export function orderImages<T extends { src: string | null }>(
  images: T[],
  order: string[] | undefined,
): T[] {
  if (!order || order.length === 0) return images;
  const used = new Set<T>();
  const next: T[] = [];
  for (const src of order) {
    const slot = images.find((image) => image.src === src && !used.has(image));
    if (!slot) continue;
    used.add(slot);
    next.push(slot);
  }
  for (const image of images) {
    if (!used.has(image)) next.push(image);
  }
  return next;
}

export function sameImageOrder(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((src, index) => src === right[index]);
}

export function parseImageOrder(json: string): Record<string, string[]> {
  const parsed = JSON.parse(json) as { galleries?: unknown };
  if (!parsed || typeof parsed !== "object" || !parsed.galleries || typeof parsed.galleries !== "object") {
    return {};
  }
  const galleries: Record<string, string[]> = {};
  for (const [id, srcs] of Object.entries(parsed.galleries)) {
    if (!Array.isArray(srcs) || srcs.some((src) => typeof src !== "string")) continue;
    galleries[id] = srcs;
  }
  return galleries;
}

export function serializeImageOrder(galleries: Record<string, string[]>): string {
  const ordered: Record<string, string[]> = {};
  for (const id of Object.keys(galleries).sort()) ordered[id] = galleries[id];
  return `${JSON.stringify({ galleries: ordered }, null, 2)}\n`;
}
