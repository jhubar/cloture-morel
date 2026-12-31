import "server-only";

import catalogData from "@/data/catalog.json";
import { familyPhotoChoices, listAdminGalleries, registerCatalogSelectionGalleries } from "@/lib/assets";
import { buildEquestreAdmin } from "@/lib/admin/equestre-model";
import { readEquestreFile } from "@/lib/equestre-config";
import type { Catalog } from "@/lib/types";
import {
  MissingGitHubConfigError,
  readRemoteCatalog,
  readRemoteEquestre,
  readRemoteHomeCarousel,
  readRemoteImageOrder,
  readRemotePages,
} from "@/lib/admin/github-catalog";
import { FENCE_TYPES } from "@/lib/fence-types";
import { getFamilies } from "@/lib/families";
import { buildPageCopyModel, pageCopyModel, type CopyItem } from "@/lib/page-copy";
import { savedImageLibrary, type ImageLibrary } from "@/lib/image-order";
import { readHomeCarousel, type HomeCarouselSlide } from "@/lib/home-carousel";
import {
  toAdminCategories,
  toAdminDescriptions,
  toAdminRows,
  type AdminEditorData,
  type AdminFamilyOption,
} from "@/lib/admin/rows";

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

function materielSubsectionIds(groups: { subsections: { id: string }[]; hiddenSubsections?: { id: string }[] }[]): string[] {
  return groups.flatMap((group) =>
    [...group.subsections, ...(group.hiddenSubsections ?? [])].map((item) => item.id),
  );
}

function adminFamilies(): AdminFamilyOption[] {
  return getFamilies().map((family) => ({
    id: family.id,
    label: family.label,
    categoryIds: family.categories.map((category) => category.id),
  }));
}

function adminFamilyChoices(library: ImageLibrary): Record<string, { src: string; alt: string }[]> {
  return Object.fromEntries(getFamilies().map((family) => [family.id, familyPhotoChoices(family.id, library)]));
}

function editorPayload(input: {
  baseSha: string;
  canPublish: boolean;
  notice: string | null;
  catalog: Catalog;
  equestreFile: ReturnType<typeof readEquestreFile>;
  library: ImageLibrary;
  imageOrderSha: string;
  equestreSha: string;
  pages: AdminEditorData["pages"];
  pagesSha: string;
  homeCarousel: HomeCarouselSlide[];
  homeCarouselSha: string;
}): AdminEditorData {
  const pagesModel = input.pages;
  return {
    baseSha: input.baseSha,
    canPublish: input.canPublish,
    notice: input.notice,
    rows: toAdminRows(input.catalog, input.equestreFile),
    categories: toAdminCategories(input.catalog),
    descriptions: toAdminDescriptions(input.catalog),
    galleries: listAdminGalleries(
      input.library,
      catalogPhotoProducts(input.catalog),
      materielSubsectionIds(pagesModel.materielGroups),
    ),
    imageOrderSha: input.imageOrderSha,
    equestre: buildEquestreAdmin(input.equestreFile),
    equestreSha: input.equestreSha,
    pages: pagesModel,
    pagesSha: input.pagesSha,
    families: adminFamilies(),
    familyChoices: adminFamilyChoices(input.library),
    homeCarousel: input.homeCarousel,
    homeCarouselSha: input.homeCarouselSha,
  };
}

export async function loadAdminEditor(): Promise<AdminEditorLoad> {
  try {
    const remote = await readRemoteCatalog();
    const imageOrder = await readRemoteImageOrder();
    const equestre = await readRemoteEquestre();
    const pages = await readRemotePages();
    const homeCarousel = await readRemoteHomeCarousel();
    registerCatalogSelectionGalleries(remote.catalog);
    const pagesModel = pageCopyModel(pages.file, fenceDefaults);
    return {
      ok: true,
      data: editorPayload({
        baseSha: remote.sha,
        canPublish: true,
        notice: null,
        catalog: remote.catalog,
        equestreFile: equestre.file,
        library: imageOrder.library,
        imageOrderSha: imageOrder.sha ?? "",
        equestreSha: equestre.sha ?? "",
        pages: pagesModel,
        pagesSha: pages.sha ?? "",
        homeCarousel: homeCarousel.slides,
        homeCarouselSha: homeCarousel.sha ?? "",
      }),
    };
  } catch (error) {
    if (error instanceof MissingGitHubConfigError) {
      const localCatalog = catalogData as Catalog;
      registerCatalogSelectionGalleries(localCatalog);
      const pagesModel = buildPageCopyModel(fenceDefaults);
      const library = savedImageLibrary();
      return {
        ok: true,
        data: editorPayload({
          baseSha: "",
          canPublish: false,
          notice:
            "La publication n’est pas encore configurée. Les prix affichés sont ceux du site actuel, sans enregistrement possible.",
          catalog: localCatalog,
          equestreFile: readEquestreFile(),
          library,
          imageOrderSha: "",
          equestreSha: "",
          pages: pagesModel,
          pagesSha: "",
          homeCarousel: readHomeCarousel(),
          homeCarouselSha: "",
        }),
      };
    }
    console.error(
      "loadAdminEditor",
      error instanceof Error ? error.message : "erreur de lecture",
    );
    return { ok: false, message: "Impossible de lire le catalogue. Réessayez." };
  }
}
