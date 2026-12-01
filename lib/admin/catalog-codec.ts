import type { Catalog } from "@/lib/types";

/** Décode le champ `content` (base64) de l'API GitHub Contents. */
export function decodeCatalogContent(content: string): Catalog {
  const json = Buffer.from(content.replace(/\n/g, ""), "base64").toString("utf8");
  return JSON.parse(json) as Catalog;
}
