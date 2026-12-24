const IMAGE_EXTENSION = /\.(jpe?g|png|webp|gif|heic|heif|bmp|tiff?)$/i;
const CAMERA_PREFIX =
  /^(IMG|DSC|DSCN|DSCF|PXL|DCIM|PIC|PICT|PHOTO|IMAGE|WP|MVIMG|SAM|SCREENSHOT|CAPTURE|WHATSAPP IMAGE|WHATSAPP)(?:\s|$)/i;

function compactLegend(legend: string): string {
  return legend.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

function restIsCameraDump(rest: string): boolean {
  if (!rest) return true;
  return rest.split(" ").every((part) => /^\d+$/.test(part));
}

/** True when a photo legend still looks like a filename or camera dump. */
export function legendLooksLikeFilename(legend: string): boolean {
  const raw = legend.trim();
  if (!raw) return false;
  if (IMAGE_EXTENSION.test(raw)) return true;

  const value = compactLegend(raw);
  if (!value) return false;

  if (/^\d{1,8}$/.test(value)) return true;
  if (/^\d{8}(?:\s+\d{4,6})?$/.test(value)) return true;
  if (/^\d{4}\s+\d{2}\s+\d{2}(?:\s+\d{2}){1,3}$/.test(value)) return true;
  if (/^\d+(?:\s+\d+)+$/.test(value)) return true;

  const prefix = value.match(CAMERA_PREFIX);
  if (prefix) {
    return restIsCameraDump(value.slice(prefix[0].length).trim());
  }

  return false;
}
