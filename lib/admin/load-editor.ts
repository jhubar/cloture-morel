import "server-only";

import catalogData from "@/data/catalog.json";
import { listAdminGalleries, registerCatalogSelectionGalleries } from "@/lib/assets";
import { buildEquestreAdmin } from "@/lib/admin/equestre-model";
import { readEquestreFile } from "@/lib/equestre-config";
import type { Catalog } from "@/lib/types";
import { MissingGitHubConfigError, readRemoteCatalog, readRemoteEquestre, readRemoteImageOrder, readRemotePages } from "@/lib/admin/github-catalog";
import { FENCE_TYPES } from "@/lib/fence-types";
import { buildPageCopyModel, pageCopyModel, type CopyItem } from "@/lib/page-copy";
import { savedImageLibrary } from "@/lib/image-order";
import { toAdminCategories, toAdminDescriptions, toAdminRows, type AdminEditorData } from "@/lib/admin/rows";

export type AdminEditorLoad =
  | { ok: true; data: AdminEditorData }
  | { ok: false; message: string };

function catalogPhotoProducts(catalog: Catalog): { categoryId: string; reference: string; photoKey?: string }[] {
  return catalog.categories.flatMap((category) =>
    category.products.map((product) => ({
      categoryId: category.id,
      reference: product.reference?.trim() || product.details?.taille?.trim() || "",
      photoKey: product.photoKey,
    })),
  );
}

const fenceDefaults: CopyItem[] = FENCE_TYPES.map((type) => ({
  id: type.id,
  title: type.label,
  text: type.helper,
}));

export async function loadAdminEditor(): Promise<AdminEditorLoad> {
  try {
    const remote = await readRemoteCatalog();
    const imageOrder = await readRemoteImageOrder();
    const equestre = await readRemoteEquestre();
    const pages = await readRemotePages();
    registerCatalogSelectionGalleries(remote.catalog);
    return {
      ok: true,
      data: {
        baseSha: remote.sha,
        canPublish: true,
        notice: null,
        rows: toAdminRows(remote.catalog, equestre.file),
        categories: toAdminCategories(remote.catalog),
        descriptions: toAdminDescriptions(remote.catalog),
        galleries: listAdminGalleries(imageOrder.library, catalogPhotoProducts(remote.catalog)),
        imageOrderSha: imageOrder.sha ?? "",
        equestre: buildEquestreAdmin(equestre.file),
        equestreSha: equestre.sha ?? "",
        pages: pageCopyModel(pages.file, fenceDefaults),
        pagesSha: pages.sha ?? "",
      },
    };
  } catch (error) {
    if (error instanceof MissingGitHubConfigError) {
      const localCatalog = catalogData as Catalog;
      registerCatalogSelectionGalleries(localCatalog);
      return {
        ok: true,
        data: {
          baseSha: "",
          canPublish: false,
          notice:
            "La publication n’est pas encore configurée. Les prix affichés sont ceux du site actuel, sans enregistrement possible.",
          rows: toAdminRows(localCatalog, readEquestreFile()),
          categories: toAdminCategories(localCatalog),
          descriptions: toAdminDescriptions(localCatalog),
          galleries: listAdminGalleries(savedImageLibrary(), catalogPhotoProducts(localCatalog)),
          imageOrderSha: "",
          equestre: buildEquestreAdmin(readEquestreFile()),
          equestreSha: "",
          pages: buildPageCopyModel(fenceDefaults),
          pagesSha: "",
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
