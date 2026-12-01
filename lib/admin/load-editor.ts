import "server-only";

import catalogData from "@/data/catalog.json";
import { listAdminGalleries } from "@/lib/assets";
import { buildEquestreAdmin } from "@/lib/admin/equestre-model";
import { readEquestreFile } from "@/lib/equestre-config";
import type { Catalog } from "@/lib/types";
import { MissingGitHubConfigError, readRemoteCatalog, readRemoteEquestre, readRemoteImageOrder } from "@/lib/admin/github-catalog";
import { savedImageOrder } from "@/lib/image-order";
import { toAdminDescriptions, toAdminRows, type AdminEditorData } from "@/lib/admin/rows";

export type AdminEditorLoad =
  | { ok: true; data: AdminEditorData }
  | { ok: false; message: string };

export async function loadAdminEditor(): Promise<AdminEditorLoad> {
  try {
    const remote = await readRemoteCatalog();
    const imageOrder = await readRemoteImageOrder();
    const equestre = await readRemoteEquestre();
    return {
      ok: true,
      data: {
        baseSha: remote.sha,
        canPublish: true,
        notice: null,
        rows: toAdminRows(remote.catalog),
        descriptions: toAdminDescriptions(remote.catalog),
        galleries: listAdminGalleries(imageOrder.galleries),
        imageOrderSha: imageOrder.sha ?? "",
        equestre: buildEquestreAdmin(equestre.file),
        equestreSha: equestre.sha ?? "",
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
          descriptions: toAdminDescriptions(catalogData as Catalog),
          galleries: listAdminGalleries(savedImageOrder()),
          imageOrderSha: "",
          equestre: buildEquestreAdmin(readEquestreFile()),
          equestreSha: "",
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
