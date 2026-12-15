import { PricePatchError } from "@/lib/admin/prices";

const MAX_BYTES = 700_000;
const MAX_EDGE = 1600;

/** Refuse tout fichier qui n'est pas un JPEG déjà réduit. */
export function assertJpegPhoto(base64: string): void {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) {
    throw new PricePatchError("Seules les photos JPEG sont acceptées.");
  }
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length < 32 || bytes.length > MAX_BYTES) {
    throw new PricePatchError("Cette photo est trop lourde.");
  }
  const edges = jpegEdges(bytes);
  if (!edges) throw new PricePatchError("Seules les photos JPEG sont acceptées.");
  if (edges.width < 1 || edges.height < 1 || edges.width > MAX_EDGE || edges.height > MAX_EDGE) {
    throw new PricePatchError("La photo doit déjà être réduite.");
  }
}

function jpegEdges(bytes: Buffer): { width: number; height: number } | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
    if (offset >= bytes.length) return null;
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd9 || marker === 0xda) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
    if (offset + 1 >= bytes.length) return null;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return null;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      if (length < 8) return null;
      return {
        height: bytes.readUInt16BE(offset + 3),
        width: bytes.readUInt16BE(offset + 5),
      };
    }
    offset += length;
  }
  return null;
}
