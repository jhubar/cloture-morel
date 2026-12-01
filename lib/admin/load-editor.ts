import "server-only";

import catalogData from "@/data/catalog.json";
import type { Catalog } from "@/lib/types";
import { MissingGitHubConfigError, readRemoteCatalog } from "@/lib/admin/github-catalog";
import { toAdminRows, type AdminEditorData } from "@/lib/admin/rows";

export type AdminEditorLoad =
  | { ok: true; data: AdminEditorData }
  | { ok: false; message: string };

export async function loadAdminEditor(): Promise<AdminEditorLoad> {
  try {
    const remote = await readRemoteCatalog();
    return {
      ok: true,
      data: {
        baseSha: remote.sha,
        canPublish: true,
        notice: null,
        rows: toAdminRows(remote.catalog),
      },
    };
  } catch (error) {
    if (error instanceof MissingGitHubConfigError) {
      return {
        ok: true,
        data: {
          baseSha: "",
          canPublish: false,
          notice:
            "La publication n’est pas encore configurée. Les prix affichés sont ceux du site actuel, sans enregistrement possible.",
          rows: toAdminRows(catalogData as Catalog),
        },
      };
    }
    console.error(
      "loadAdminEditor",
      error instanceof Error ? error.message : "erreur de lecture",
    );
    return { ok: false, message: "Impossible de lire le catalogue. Réessayez." };
  }
}
