/**
 * Image slots — chemins vers les photos optimisées dans public/images/site/
 * Toutes les images ont été converties en WebP via doc/scripts/optimize_images.py
 * L'ordre affiché peut être surchargé par data/image-order.json (page admin).
 */

import catalogData from "@/data/catalog.json";
import { isEquestreOptionGallery } from "@/lib/equestre-photos";
import {
  composeGallery,
  familyGalleryId,
  familyIdFromGalleryId,
  isAdminUploadSrc,
  isFamilyGalleryId,
  savedImageLibrary,
  type ImageLibrary,
} from "@/lib/image-order";
import { getFamilies, getFamilyById } from "@/lib/families";
import {
  builtinPoseFenceGalleries,
  isPoseFenceGallery,
  poseFenceCanonicalSrcs,
  poseFenceCatalogueGalleryId,
  poseFenceGalleryId,
} from "@/lib/pose-journey";
import { isMaterielSubsectionId, MATERIEL_GROUPS, materielSubsectionGalleryKey } from "@/lib/page-copy";
import type { Catalog, Product } from "@/lib/types";

export type ImageSlot = {
  /** Public URL path, e.g. "/images/site/...webp". Null = placeholder shown. */
  src: string | null;
  alt: string;
  /** Filename or folder hint for the client. */
  hint: string;
};

const REAL = "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir";
const MAT  = "/images/site/photos-materiaux";

// ── Helpers internes ──────────────────────────────────────────────────────────

function slots(paths: [string, string][]): ImageSlot[] {
  return paths.map(([src, alt]) => ({ src, alt, hint: src }));
}

function seq(base: string, alt: string, ns: number[]): ImageSlot[] {
  return ns.map((n) => ({ src: `${base}/${n}.webp`, alt: `${alt} — vue ${n}`, hint: `${base}/${n}.webp` }));
}

function img(src: string, alt: string): ImageSlot {
  return { src, alt, hint: src };
}

/** Galerie par modèle : photo produit, récap, dessin technique. */
function modelGallery(produit: string, recap: string, dessin: string, label: string): ImageSlot[] {
  return [
    img(produit, `${label} — photo produit`),
    img(recap, `${label} — récapitulatif`),
    img(dessin, `${label} — dessin technique`),
  ];
}

function modelGalleryRecap(produit: string, recap: string, label: string): ImageSlot[] {
  return [
    img(produit, `${label} — photo produit`),
    img(recap, `${label} — récapitulatif`),
  ];
}

const GI = `${MAT}/grillage-et-barbele/grillage-a-mailles-identiques`;
const GI_P = `${GI}/produit`;
const GP = `${MAT}/grillage-et-barbele/grillage-a-mailles-progressives`;
const GP_P = `${GP}/produit`;
const GV_P = `${MAT}/ganivelles/ganivelles/produit`;
const GV_RECAP = `${MAT}/ganivelles/ganivelles/recap.webp`;
const PG = `${MAT}/ganivelles/portillons-en-ganivelles`;
const BR = `${MAT}/brise-vue-naturels/brandes-de-bruyeres`;
const BR_RECAP = `${BR}/recap.webp`;
const BG_7T = `${MAT}/barrieres-galvanisees/7-tubes-fixes`;
const BG_EXT = `${MAT}/barrieres-galvanisees/extensibles-5-tubes`;
const BG_DEMI = `${MAT}/barrieres-galvanisees/demi-grillagees`;
const BG_ENT = `${MAT}/barrieres-galvanisees/entierement-grillagees`;
const BG_TUBES_RECAP = `${MAT}/barrieres-galvanisees/recap-tubes-demi-extensibles.webp`;
const BG_DEMI_RECAP = `${BG_DEMI}/recap.webp`;
const BG_ENT_RECAP = `${BG_ENT}/recap.webp`;

// ── Hero & réalisations ───────────────────────────────────────────────────────

/** Homepage hero (right column) — première réalisation. */
export const heroImage: ImageSlot = {
  src: `${REAL}/1.webp`,
  alt: "Réalisation de clôture par Clôtures Morel",
  hint: `${REAL}/1.webp`,
};

/** Pose page — galerie des 42 réalisations numérotées par le client. */
export const poseGalleryImages: ImageSlot[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  11, 12, 13, 15, 16, 17, 18, 19, 20, 21,
  22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
  32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42,
].map((n) => ({
  src: `${REAL}/${n}.webp`,
  alt: `Réalisation de clôture Clôtures Morel — chantier ${n}`,
  hint: `${REAL}/${n}.webp`,
}));

// ── Galeries par catégorie du catalogue ───────────────────────────────────────
//
// Chaque clé correspond exactement à l'id de catégorie retourné par getCategoryTree().
// Toutes les photos du sous-dossier correspondant sont listées.

export const categoryImages: Record<string, ImageSlot[]> = {

  // Piquets en robinier faux acacia (9 photos, fichier 6 absent)
  "piquets-en-robiniers-faux-acacia-ronds": seq(
    `${MAT}/piquets-en-robiniers-faux-acacia`,
    "Piquet en robinier faux acacia",
    [1, 2, 3, 4, 5, 7, 8, 9],
  ),

  // Grillage à mailles progressives — galerie par modèle via categoryImagesBySelectionKey
  "grillage-a-mailles-progressives": seq(
    `${GP_P}`,
    "Grillage à mailles progressives",
    [1, 2, 3, 4, 5],
  ),

  // Grillage à mailles identiques — galerie par modèle via categoryImagesBySelectionKey
  "grillage-a-mailles-identiques": seq(
    `${GI_P}`,
    "Grillage à mailles identiques",
    [1, 2, 3, 4, 5, 6],
  ),

  // Barbelés Morel Barbed
  "barbeles-morel-barbed": seq(
    `${MAT}/grillage-et-barbele/barbeles`,
    "Barbelés Morel Barbed",
    [1, 2, 3, 4, 5],
  ),

  // Fil galvanisé Morel Wire (high-tensile + low-tensile)
  "fil-galvanise-morel-wire": slots([
    [`${MAT}/grillage-et-barbele/fil-lisses/high-tensile/1.webp`, "Fil galvanisé high-tensile"],
    [`${MAT}/grillage-et-barbele/fil-lisses/low-tensile/1.webp`,  "Fil galvanisé low-tensile"],
  ]),

  // Barrières galvanisées — galerie par dimension via categoryImagesBySelectionKey
  "barrieres-fixes-en-7-tubes-h-120-cm": seq(
    BG_7T,
    "Barrière galvanisée 7 tubes fixe",
    [1, 2, 3, 4],
  ),

  // Barrières galvanisées — extensibles 5 tubes
  "barrieres-extensibles-en-5-tubes-h-120-cm": seq(
    BG_EXT,
    "Barrière galvanisée extensible 5 tubes",
    [1, 2, 3, 4],
  ),

  // Barrières demi-grillagées — photos produit (#2–6), récap séparé
  "barrieres-demi-grillagees-h-120-cm": seq(
    BG_DEMI,
    "Barrière demi-grillagée",
    [2, 3, 4, 5, 6],
  ),

  // Barrières entièrement grillagées — photos produit (#2–6), récap séparé
  "barrieres-entierement-grillagees-h-150-cm-et-h-180-cm": seq(
    BG_ENT,
    "Barrière entièrement grillagée",
    [2, 3, 4, 5, 6],
  ),

  // Poteaux galvanisés — galerie par modèle (récepteur / support), voir categoryImagesBySelectionKey
  "poteaux-galvanises-pour-barrieres": [],

  // Quincailleries barrières galvanisées — galerie par article, voir categoryImagesBySelectionKey
  "quincailleries-pour-barrieres-galvanisees": [],

  // Passage canadien — galerie par dimension, voir categoryImagesBySelectionKey
  "passage-canadien": seq(
    `${MAT}/barrieres-galvanisees/passages-canadiens`,
    "Passage canadien (cattle grid)",
    [1, 2],
  ),

  // Fabrication sur mesure — galerie par article, voir categoryImagesBySelectionKey
  "fabrication-sur-mesure-barrieres-galvanisees": [
    {
      src: null,
      alt: "Fabrication sur mesure — barrières galvanisées",
      hint: `${MAT}/barrieres-galvanisees/fabrication-sur-mesure/`,
    },
  ],

  // Barrières anglaises en bois exotique (sans portillons ganivelles)
  "barrieres-anglaises-en-bois-exotique-h-120-cm": seq(
    `${MAT}/barrieres-en-bois/barrieres-anglaises`,
    "Barrière anglaise en bois exotique",
    [1, 2, 3, 4, 5, 6, 7, 8],
  ),

  // Poteaux en bois exotique pour barrières anglaises
  "poteaux-en-bois-exotique-pour-barrieres-anglaises": seq(
    `${MAT}/barrieres-en-bois/poteaux-en-bois-exotique-pour-barrieres-anglaises`,
    "Poteau en bois exotique pour barrière anglaise",
    [1, 2, 3],
  ),

  // Quincailleries barrières anglaises — galerie par article, voir categoryImagesBySelectionKey
  "quincailleries-pour-barrieres-anglaises": [],

  // Brande de bruyère — galerie par hauteur via categoryImagesBySelectionKey
  "brande-de-bruyere-epaisse-100-opaque": seq(
    BR,
    "Brande de bruyère épaisse 100 % opaque",
    [1, 2, 3],
  ),

  // Outillage & accessoires — galerie par référence, voir categoryImagesBySelectionKey
  "outillage-et-accessoires-clotures": [],

  // Matériel électrique — galerie par référence, voir categoryImagesBySelectionKey
  "materiel-electrique": [],

  // Abris et boxes — galerie par référence, voir categoryImagesBySelectionKey
  "abris-et-boxes": [],

  // Ganivelles — galerie par modèle via categoryImagesBySelectionKey
  "ganivelles-en-robiniers-faux-acacia": [
    ...seq(`${GV_P}`, "Ganivelle en robinier faux acacia", [1, 2, 3, 4, 5, 6]),
    ...seq(`${PG}`, "Portillon en ganivelles", [1, 2, 3, 4, 5, 6, 7, 8]),
  ],

  // ── Clôture équestre — clés alignées sur les catégories feuilles ────────────
  // Chaque clé = id de catégorie feuille (cf. split dans excel_to_md.py).

  // Post & rail en robinier faux acacia
  "post-and-rail-poteaux": seq(
    `${MAT}/cloture-equestre-en-bois/post-and-rail-en-robiniers-faux-acacia/poteaux`,
    "Poteau rectangulaire acacia",
    [1, 2, 3, 4, 5],
  ),
  "post-and-rail-poteaux-ronds": seq(
    `${MAT}/cloture-equestre-en-bois/post-and-rail-en-robiniers-faux-acacia/poteaux`,
    "Poteau rond acacia",
    [1, 2, 3, 4, 5],
  ),
  "post-and-rail-lisses-fendues": seq(
    `${MAT}/cloture-equestre-en-bois/post-and-rail-en-robiniers-faux-acacia/lisses-fendues`,
    "Lisse fendue acacia",
    [1, 2, 3],
  ),

  // Pin traité Nobifix
  "nobifix-poteaux-carres": seq(
    `${MAT}/cloture-equestre-en-bois/pin-traite-nobifix/poteaux-carres/poteaux-carres-tete-diamant-avec-mortaises`,
    "Poteau carré Nobifix tête diamant avec mortaises",
    [1, 2, 3, 4, 6],
  ),
  "nobifix-lisses": seq(
    `${MAT}/cloture-equestre-en-bois/pin-traite-nobifix/poteaux-carres/lisses`,
    "Lisse rectangulaire Nobifix",
    [1, 2, 3, 4, 5],
  ),
  "nobifix-poteaux-ronds": seq(
    `${MAT}/cloture-equestre-en-bois/pin-traite-nobifix/poteaux-ronds/poteaux`,
    "Poteau rond fraisé Nobifix",
    [1, 2, 3, 4],
  ),
  "nobifix-demi-rondins": seq(
    `${MAT}/cloture-equestre-en-bois/pin-traite-nobifix/poteaux-ronds/demi-rondins`,
    "Demi-rondin Nobifix",
    [1, 2, 3, 4, 5],
  ),

  // Bois exotique (références à venir — galeries déjà disponibles)
  "bois-exotique-poteaux": seq(
    `${MAT}/cloture-equestre-en-bois/bois-exotique/poteaux`,
    "Poteau bois exotique équestre",
    [1, 2, 3, 4],
  ),
  "bois-exotique-lisses-en-bois-exotique": seq(
    `${MAT}/cloture-equestre-en-bois/bois-exotique/lisses-en-bois-exotique`,
    "Lisse en bois exotique",
    [1, 2, 3],
  ),
  "bois-exotique-lisses-en-bois-autoclavees-classe-4": seq(
    `${MAT}/cloture-equestre-en-bois/bois-exotique/lisses-en-bois-autoclavees-classe-4`,
    "Lisse autoclavée classe IV",
    [1, 2, 3],
  ),
};

/** Galeries photo liées à une option de configuration (ex. modèle récepteur / support). */
const categoryImagesBySelectionKey: Record<
  string,
  {
    axisKey: string;
    lookupKeys?: string[];
    galleries: Record<string, ImageSlot[]>;
  }
> = {
  "grillage-a-mailles-identiques": {
    axisKey: "reference",
    galleries: {
      "13/122/7,5": modelGallery(`${GI_P}/1.webp`, `${GI}/2.webp`, `${GI}/7.webp`, "Grillage 13/122/7,5"),
      "13/122/5": modelGallery(`${GI_P}/2.webp`, `${GI}/1.webp`, `${GI}/6.webp`, "Grillage 13/122/5"),
      "15/140/7,5": modelGallery(`${GI_P}/3.webp`, `${GI}/3.webp`, `${GI}/8.webp`, "Grillage 15/140/7,5"),
      "16/150/5": modelGallery(`${GI_P}/4.webp`, `${GI}/4.webp`, `${GI}/9.webp`, "Grillage 16/150/5"),
      "19/180/5": modelGallery(`${GI_P}/5.webp`, `${GI}/5.webp`, `${GI}/10.webp`, "Grillage 19/180/5"),
    },
  },
  "grillage-a-mailles-progressives": {
    axisKey: "reference",
    galleries: {
      "8/80/15": modelGallery(`${GP_P}/1.webp`, `${GP}/5.webp`, `${GP}/10.webp`, "Grillage 8/80/15"),
      "10/100/15": modelGallery(`${GP_P}/2.webp`, `${GP}/1.webp`, `${GP}/6.webp`, "Grillage 10/100/15"),
      "11/122/15": modelGallery(`${GP_P}/3.webp`, `${GP}/2.webp`, `${GP}/7.webp`, "Grillage 11/122/15"),
      "13/150/15": modelGallery(`${GP_P}/4.webp`, `${GP}/3.webp`, `${GP}/8.webp`, "Grillage 13/150/15"),
      "17/200/15": modelGallery(`${GP_P}/5.webp`, `${GP}/4.webp`, `${GP}/9.webp`, "Grillage 17/200/15"),
      "20/244/15": [img(`${GP_P}/5.webp`, "Grillage 20/244/15 — photo produit")],
    },
  },
  "brande-de-bruyere-epaisse-100-opaque": {
    axisKey: "reference",
    galleries: {
      "150 cm": modelGalleryRecap(`${BR}/1.webp`, BR_RECAP, "Brande de bruyère 150 cm"),
      "180 cm": modelGalleryRecap(`${BR}/2.webp`, BR_RECAP, "Brande de bruyère 180 cm"),
      "200 cm": modelGalleryRecap(`${BR}/3.webp`, BR_RECAP, "Brande de bruyère 200 cm"),
    },
  },
  "barrieres-fixes-en-7-tubes-h-120-cm": {
    axisKey: "reference",
    galleries: {
      "365 cm": modelGalleryRecap(`${BG_7T}/1.webp`, BG_TUBES_RECAP, "7 tubes fixes 365 cm"),
      "460 cm": modelGalleryRecap(`${BG_7T}/2.webp`, BG_TUBES_RECAP, "7 tubes fixes 460 cm"),
      "600 cm": modelGalleryRecap(`${BG_7T}/3.webp`, BG_TUBES_RECAP, "7 tubes fixes 600 cm"),
    },
  },
  "barrieres-extensibles-en-5-tubes-h-120-cm": {
    axisKey: "reference",
    galleries: {
      "4 => 5 mètres": modelGalleryRecap(`${BG_EXT}/1.webp`, BG_TUBES_RECAP, "Extensible 4 => 5 m"),
      "5 => 6 mètres": modelGalleryRecap(`${BG_EXT}/2.webp`, BG_TUBES_RECAP, "Extensible 5 => 6 m"),
    },
  },
  "barrieres-demi-grillagees-h-120-cm": {
    axisKey: "reference",
    galleries: {
      "120 cm": modelGalleryRecap(`${BG_DEMI}/2.webp`, BG_DEMI_RECAP, "Demi-grillagée 120 cm"),
      "300 cm": modelGalleryRecap(`${BG_DEMI}/3.webp`, BG_DEMI_RECAP, "Demi-grillagée 300 cm"),
      "365 cm": modelGalleryRecap(`${BG_DEMI}/4.webp`, BG_DEMI_RECAP, "Demi-grillagée 365 cm"),
      "460 cm": modelGalleryRecap(`${BG_DEMI}/5.webp`, BG_DEMI_RECAP, "Demi-grillagée 460 cm"),
    },
  },
  "barrieres-entierement-grillagees-h-150-cm-et-h-180-cm": {
    axisKey: "reference",
    galleries: {
      "H.150 x 120 cm": modelGalleryRecap(`${BG_ENT}/2.webp`, BG_ENT_RECAP, "Entièrement grillagée H.150 x 120 cm"),
      "H.150 x 365 cm": modelGalleryRecap(`${BG_ENT}/3.webp`, BG_ENT_RECAP, "Entièrement grillagée H.150 x 365 cm"),
      "H.150 x 460 cm": modelGalleryRecap(`${BG_ENT}/4.webp`, BG_ENT_RECAP, "Entièrement grillagée H.150 x 460 cm"),
      "H.180 x 120 cm": modelGalleryRecap(`${BG_ENT}/5.webp`, BG_ENT_RECAP, "Entièrement grillagée H.180 x 120 cm"),
      "H.180 x 365 cm": modelGalleryRecap(`${BG_ENT}/6.webp`, BG_ENT_RECAP, "Entièrement grillagée H.180 x 365 cm"),
      "H.180 x 460 cm": modelGalleryRecap(`${BG_ENT}/4.webp`, BG_ENT_RECAP, "Entièrement grillagée H.180 x 460 cm"),
    },
  },
  "ganivelles-en-robiniers-faux-acacia": {
    axisKey: "reference",
    lookupKeys: ["taille_rouleau", "reference"],
    galleries: {
      "H.50 cm": modelGalleryRecap(`${GV_P}/1.webp`, GV_RECAP, "Ganivelle H.50 cm"),
      "H.100 cm": modelGalleryRecap(`${GV_P}/2.webp`, GV_RECAP, "Ganivelle H.100 cm"),
      "H.120 cm": modelGalleryRecap(`${GV_P}/3.webp`, GV_RECAP, "Ganivelle H.120 cm"),
      "H.150 cm": modelGalleryRecap(`${GV_P}/4.webp`, GV_RECAP, "Ganivelle H.150 cm"),
      "H.175 cm": modelGalleryRecap(`${GV_P}/5.webp`, GV_RECAP, "Ganivelle H.175 cm"),
      "H.120 cm x 100 cm": modelGalleryRecap(`${PG}/1.webp`, GV_RECAP, "Portillon H.120 x 100 cm"),
      "H.120 cm x 200 cm": modelGalleryRecap(`${PG}/3.webp`, GV_RECAP, "Portillon H.120 x 200 cm"),
    },
  },
  "poteaux-galvanises-pour-barrieres": {
    axisKey: "reference",
    lookupKeys: ["reference", "modele"],
    galleries: {
      Récepteur: seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/recepteurs`,
        "Poteau galvanisé récepteur",
        [1, 2, 3],
      ),
      Support: seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/supports`,
        "Poteau galvanisé support",
        [1, 2, 3],
      ),
      "Support pour barrières H120 cm": seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/supports`,
        "Poteau galvanisé support H120",
        [1, 2, 3],
      ),
      "Récepteur pour barrières H120 cm": seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/recepteurs`,
        "Poteau galvanisé récepteur H120",
        [1, 2, 3],
      ),
      "Support pour barrières H150 cm": seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/supports`,
        "Poteau galvanisé support H150",
        [1, 2, 3],
      ),
      "Récepteur pour barrières H150 cm": seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/recepteurs`,
        "Poteau galvanisé récepteur H150",
        [1, 2, 3],
      ),
      "Support pour barrières H180 cm": seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/supports`,
        "Poteau galvanisé support H180",
        [1, 2, 3],
      ),
      "Récepteur pour barrières H180 cm": seq(
        `${MAT}/barrieres-galvanisees/poteaux-galvanises/recepteurs`,
        "Poteau galvanisé récepteur H180",
        [1, 2, 3],
      ),
    },
  },
  "quincailleries-pour-barrieres-galvanisees": {
    axisKey: "reference",
    galleries: {
      "Paire de gonds": seq(
        `${MAT}/barrieres-galvanisees/quincailleries/paire-de-gonds`,
        "Paire de gonds",
        [1, 2],
      ),
      "Œillets fermeture": seq(
        `${MAT}/barrieres-galvanisees/quincailleries/oeillet-de-fermeture`,
        "Œillet de fermeture",
        [1, 2],
      ),
      "Levier de fermeture": seq(
        `${MAT}/barrieres-galvanisees/quincailleries/levier-de-fermeture`,
        "Levier de fermeture",
        [1, 2],
      ),
      Baionettes: seq(
        `${MAT}/barrieres-galvanisees/quincailleries/baionettes`,
        "Baïonnette",
        [1, 2, 3],
      ),
    },
  },
  "quincailleries-pour-barrieres-anglaises": {
    axisKey: "reference",
    galleries: {
      "Kit charnières réglables": seq(
        `${MAT}/barrieres-en-bois/quincailleries-pour-barrieres-anglaises/kit-charnieres-reglables`,
        "Kit charnières réglables",
        [1, 2],
      ),
      "Fermeture oscillante": seq(
        `${MAT}/barrieres-en-bois/quincailleries-pour-barrieres-anglaises/fermeture-oscillante`,
        "Fermeture oscillante",
        [1, 2, 3, 4],
      ),
      Baionnette: seq(
        `${MAT}/barrieres-en-bois/quincailleries-pour-barrieres-anglaises/baionettes`,
        "Baïonnette",
        [1, 2],
      ),
      "Serrure à ressort": seq(
        `${MAT}/barrieres-en-bois/quincailleries-pour-barrieres-anglaises/fermeture-a-ressort`,
        "Fermeture à ressort",
        [1, 2],
      ),
      "Verrou lourd": seq(
        `${MAT}/barrieres-en-bois/quincailleries-pour-barrieres-anglaises/verrou-lourd`,
        "Verrou lourd",
        [1, 2],
      ),
      "Levier de fermeture": seq(
        `${MAT}/barrieres-en-bois/quincailleries-pour-barrieres-anglaises/levier-de-fermeture`,
        "Levier de fermeture",
        [1, 2],
      ),
    },
  },
  "outillage-et-accessoires-clotures": {
    axisKey: "reference",
    galleries: {
      "Stockade ST315I": seq(
        `${MAT}/outils-et-accessoires/stockade/st-315i`,
        "Stockade ST 315I",
        [1, 2],
      ),
      "Consommable ST 315I": seq(
        `${MAT}/outils-et-accessoires/stockade/consommables`,
        "Consommable Stockade",
        [1, 2],
      ),
      "Clames 33 mm": seq(
        `${MAT}/outils-et-accessoires/stockade/consommables`,
        "Clames Stockade 33 mm",
        [1, 2],
      ),
      "Clames 40 mm": seq(
        `${MAT}/outils-et-accessoires/stockade/consommables`,
        "Clames Stockade 40 mm",
        [1, 2],
      ),
      "Cartouche de gaz": seq(
        `${MAT}/outils-et-accessoires/stockade/consommables`,
        "Cartouche de gaz Stockade",
        [1, 2],
      ),
      "Carton de cartouches de gaz": seq(
        `${MAT}/outils-et-accessoires/stockade/consommables`,
        "Carton de cartouches de gaz Stockade",
        [1, 2],
      ),
      "Easy Petrol Post Driver 50 CC": seq(
        `${MAT}/outils-et-accessoires/enfonce-pieux-thermique/50-cc`,
        "Enfonce-pieux thermique 50 CC",
        [1, 2, 3, 4, 5],
      ),
      "Adaptateur pour cornières métalliques": slots([
        [
          `${MAT}/outils-et-accessoires/enfonce-pieux-thermique/adaptateur-cornieres/1.webp`,
          "Adaptateur cornières",
        ],
      ]),
      "Pour mini pelles et autres": seq(
        `${MAT}/outils-et-accessoires/derouleuses-de-grillage`,
        "Dérouleuse de grillage",
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      ),
      "Cloche de battage pour brise roche": seq(
        `${MAT}/outils-et-accessoires/cloche-pour-brise-roche`,
        "Cloche pour brise-roche",
        [1, 2],
      ),
      "Protech Evo": seq(
        `${MAT}/outils-et-accessoires/autoporteur-protech-evo`,
        "Autoporteur Protech Evo",
        [1, 2, 3, 4, 5, 6, 7, 8],
      ),
      "Gripple plus médium": seq(
        `${MAT}/outils-et-accessoires/gripple/gripple-plus-medium`,
        "Gripple Plus Medium",
        [1, 2, 4, 5, 6],
      ),
      "Gripple T-clip 1": seq(
        `${MAT}/outils-et-accessoires/gripple/gripple-t-clip-1`,
        "Gripple T-Clip",
        [1, 2, 3, 4],
      ),
      "Gripple Barbed": seq(
        `${MAT}/outils-et-accessoires/gripple/barbed`,
        "Gripple Barbed",
        [1, 2, 3, 4],
      ),
      "Pince de tension métallique": seq(
        `${MAT}/outils-et-accessoires/gripple/pince-de-tension`,
        "Pince de tension Gripple",
        [1, 2],
      ),
    },
  },
  "materiel-electrique": {
    axisKey: "reference",
    galleries: {},
  },
  "abris-et-boxes": {
    axisKey: "reference",
    galleries: {},
  },
  "passage-canadien": {
    axisKey: "reference",
    lookupKeys: ["reference", "taille"],
    galleries: {
      "3,65 m x 2,8 m": seq(
        `${MAT}/barrieres-galvanisees/passages-canadiens`,
        "Passage canadien (cattle grid)",
        [1, 2],
      ),
    },
  },
  "fabrication-sur-mesure-barrieres-galvanisees": {
    axisKey: "reference",
    galleries: {
      "Sur mesure": [],
    },
  },
};

type SelectionGalleryConfig = (typeof categoryImagesBySelectionKey)[string];

function selectionLookupKeys(config: SelectionGalleryConfig): string[] {
  return config.lookupKeys ?? [config.axisKey];
}

function productLookupValue(product: Pick<Product, "reference" | "photoKey" | "details">, key: string): string {
  if (key === "reference") return product.photoKey?.trim() || product.reference?.trim() || "";
  return product.details?.[key]?.trim() || "";
}

/**
 * Clé de galerie d'un article : d'abord une galerie déjà connue, sinon l'identité
 * dédiée (référence, taille). Le modèle générique ne sert que sans référence.
 */
function productSelectionGalleryKey(
  config: SelectionGalleryConfig,
  product: Pick<Product, "reference" | "photoKey" | "details">,
): string | null {
  const keys = selectionLookupKeys(config);
  const dedicatedIdentity =
    productLookupValue(product, "reference") || product.details?.taille?.trim() || "";
  for (const key of keys) {
    if (dedicatedIdentity && key === "modele") continue;
    const value = productLookupValue(product, key);
    if (value && Object.prototype.hasOwnProperty.call(config.galleries, value)) return value;
  }
  if (dedicatedIdentity) return dedicatedIdentity;
  for (const key of keys) {
    const value = productLookupValue(product, key);
    if (value) return value;
  }
  return productLookupValue(product, config.axisKey) || null;
}

/** Chaque article d'une gamme à galeries a sa propre clé, même sans photo d'origine. */
function ensureCatalogSelectionGalleries(): void {
  const catalog = catalogData as Catalog;
  for (const category of catalog.categories) {
    const config = categoryImagesBySelectionKey[category.id];
    if (!config) continue;
    for (const product of category.products) {
      const key = productSelectionGalleryKey(config, product);
      if (key && !config.galleries[key]) config.galleries[key] = [];
    }
  }
}

ensureCatalogSelectionGalleries();

/** object-contain pour les photos produit petites (évite le flou au sur-étirement). */
const categoryGalleryFit: Record<string, "cover" | "contain"> = {
  "quincailleries-pour-barrieres-galvanisees": "contain",
  "quincailleries-pour-barrieres-anglaises": "contain",
};

/** Règles de vignette galerie par catégorie (index 0-based). */
const categoryGalleryPreview: Record<
  string,
  {
    /** Vignette pour la sélection par défaut (ex. demi-grillagées). */
    defaultIndex?: number;
    /** Vignette pour une référence / dimension précise. */
    byReference?: Record<string, number>;
  }
> = {};

/** Exclut récapitulatifs et dessins techniques des galeries « famille / catégorie ». */
export function isCatalogRecapOrTechnicalImage(src: string | null): boolean {
  if (!src) return false;
  if (src.endsWith("/recap.webp")) return true;
  if (src.includes("/recap-tubes-demi-extensibles.webp")) return true;
  if (src.includes("/grillage-a-mailles-identiques/") && !src.includes("/produit/")) {
    return true;
  }
  if (
    src.includes("/grillage-a-mailles-progressives/") &&
    !src.includes("/produit/") &&
    !src.includes("/barbeles/") &&
    !src.includes("/fil-lisses/")
  ) {
    return true;
  }
  return false;
}

/** Retourne la galerie d'images d'une catégorie (produit uniquement, sans récap). */
export function getCategoryImages(categoryId: string): ImageSlot[] {
  const images = (categoryImages[categoryId] ?? []).filter(
    (slot) => slot.src && !isCatalogRecapOrTechnicalImage(slot.src),
  );
  return composeGallery(images, savedImageLibrary(), categoryId);
}

function orderedSelectionGallery(categoryId: string, label: string, images: ImageSlot[]): ImageSlot[] {
  const ordered = composeGallery(
    images.filter((slot) => slot.src),
    savedImageLibrary(),
    `${categoryId}::${label}`,
  );
  if (ordered.length > 0) return ordered;
  return [{ src: null, alt: label, hint: label }];
}

function missingSelectionGallery(categoryId: string, label: string): ImageSlot[] {
  return orderedSelectionGallery(categoryId, label, []);
}

/** Vrai si cette gamme a des galeries photo par option. */
export function categoryUsesSelectionGalleries(categoryId: string): boolean {
  return Boolean(categoryImagesBySelectionKey[categoryId]);
}

/** Vrai si cette valeur correspond à une galerie photo de la gamme. */
export function hasSelectionGallery(categoryId: string, value: string): boolean {
  const key = value.trim();
  return Boolean(
    key &&
      categoryImagesBySelectionKey[categoryId] &&
      Object.prototype.hasOwnProperty.call(categoryImagesBySelectionKey[categoryId].galleries, key),
  );
}

/** Crée une galerie vide pour un article dont la clé n'existait pas au démarrage. */
export function registerSelectionGallery(categoryId: string, key: string): boolean {
  const config = categoryImagesBySelectionKey[categoryId];
  const galleryKey = key.trim();
  if (!config || !galleryKey) return false;
  if (!config.galleries[galleryKey]) config.galleries[galleryKey] = [];
  return true;
}

/** Enregistre les galeries des articles du catalogue, y compris ceux ajoutés ensuite. */
export function registerCatalogSelectionGalleries(catalog: Catalog): void {
  for (const category of catalog.categories) {
    const config = categoryImagesBySelectionKey[category.id];
    if (!config) continue;
    for (const product of category.products) {
      const key = productSelectionGalleryKey(config, product);
      if (key) registerSelectionGallery(category.id, key);
    }
  }
}

/**
 * Remplace la référence affichée par la clé photo stable, quand l'article a été renommé.
 * Les autres axes (format, modèle) restent inchangés.
 */
export function selectionForProductPhotos(
  categoryId: string,
  selection: Record<string, string>,
  product?: { photoKey?: string; reference?: string },
): Record<string, string> {
  const photoKey = product?.photoKey?.trim();
  if (!photoKey || !hasSelectionGallery(categoryId, photoKey)) return selection;
  const config = categoryImagesBySelectionKey[categoryId];
  const keys = config?.lookupKeys ?? (config ? [config.axisKey] : []);
  if (!keys.includes("reference")) return selection;
  return { ...selection, reference: photoKey };
}

/**
 * Galerie filtrée selon la configuration choisie (ex. récepteur vs support).
 * Retombe sur getCategoryImages si la catégorie n'a pas de sous-galeries.
 */
export function getCategoryImagesForSelection(
  categoryId: string,
  selection: Record<string, string>,
): ImageSlot[] {
  const config = categoryImagesBySelectionKey[categoryId];
  if (!config) return getCategoryImages(categoryId);

  const keysToTry = config.lookupKeys ?? [config.axisKey];
  const dedicatedIdentity = selection.reference?.trim() || selection.taille?.trim() || "";
  for (const key of keysToTry) {
    if (dedicatedIdentity && key === "modele") continue;
    const value = selection[key]?.trim();
    if (value && Object.prototype.hasOwnProperty.call(config.galleries, value)) {
      return orderedSelectionGallery(categoryId, value, config.galleries[value]);
    }
  }

  if (dedicatedIdentity) {
    if (Object.prototype.hasOwnProperty.call(config.galleries, dedicatedIdentity)) {
      return orderedSelectionGallery(categoryId, dedicatedIdentity, config.galleries[dedicatedIdentity]);
    }
    return missingSelectionGallery(categoryId, dedicatedIdentity);
  }

  const axisValue = selection[config.axisKey]?.trim();
  if (axisValue && Object.prototype.hasOwnProperty.call(config.galleries, axisValue)) {
    return orderedSelectionGallery(categoryId, axisValue, config.galleries[axisValue]);
  }

  const requested = keysToTry.map((key) => selection[key]?.trim()).find(Boolean) || axisValue;
  if (requested) return missingSelectionGallery(categoryId, requested);

  const fallback = Object.entries(config.galleries)[0];
  return fallback ? orderedSelectionGallery(categoryId, fallback[0], fallback[1]) : [];
}

export interface AdminGallery {
  id: string;
  categoryId: string;
  label: string;
  /** Index de la photo utilisée comme vignette. */
  coverIndex: number;
  images: { src: string; alt: string }[];
}

function visibleSlots(slots: ImageSlot[]): { src: string; alt: string }[] {
  return slots.flatMap((slot) => (slot.src ? [{ src: slot.src, alt: slot.alt }] : []));
}

function adminGalleryLabel(
  categoryId: string,
  galleryKey: string,
  products: { categoryId: string; reference: string; photoKey?: string }[],
): string {
  const match = products.find((product) => {
    if (product.categoryId !== categoryId) return false;
    const key = product.photoKey?.trim() || product.reference.trim();
    return key === galleryKey;
  });
  return match?.reference.trim() || galleryKey;
}

function coverIndexFor(categoryId: string, count: number): number {
  return categoryGalleryFit[categoryId] === "contain" && count > 1 ? 1 : 0;
}

function catalogueGalleryImages(
  galleryId: string,
  library: ImageLibrary,
): { src: string; alt: string }[] {
  const canonical = (galleryCanonicalSrcs(galleryId) ?? []).map((src) => ({ src, alt: "Photo", hint: src }));
  return composeGallery(canonical, library, galleryId).flatMap((image) =>
    image.src ? [{ src: image.src, alt: image.alt }] : [],
  );
}

/** Si la photo Pose venait du catalogue et n'y figure plus, reprend la photo actuelle du catalogue. */
export function relinkPosePhotos(
  fenceId: string,
  posePhotos: { src: string; alt: string }[],
  cataloguePhotos: { src: string; alt: string }[],
): { src: string; alt: string }[] {
  const catalogueId = poseFenceCatalogueGalleryId(fenceId);
  if (!catalogueId) return posePhotos;
  if (posePhotos.some((photo) => isAdminUploadSrc(photo.src))) return posePhotos;
  if (posePhotos.length === 0) return [];
  const catalogueSrcs = new Set(cataloguePhotos.map((photo) => photo.src));
  if (posePhotos.some((photo) => catalogueSrcs.has(photo.src))) return posePhotos;
  if (cataloguePhotos.length === 0) return [];
  const categoryId = catalogueId.slice(0, catalogueId.indexOf("::"));
  const cover = cataloguePhotos[coverIndexFor(categoryId, cataloguePhotos.length)] ?? cataloguePhotos[0];
  return cover ? [cover] : [];
}

/** Photos réellement enregistrées pour une proposition Pose, sans reprendre le catalogue. */
export function storedPoseFenceImages(
  fenceId: string,
  label: string,
  library: ImageLibrary = savedImageLibrary(),
): { src: string; alt: string }[] {
  const galleryId = poseFenceGalleryId(fenceId);
  const canonical = (poseFenceCanonicalSrcs(galleryId) ?? []).map((src) => ({ src, alt: label, hint: src }));
  return composeGallery(canonical, library, galleryId).flatMap((image) =>
    image.src ? [{ src: image.src, alt: image.alt }] : [],
  );
}

export function resolvePoseFenceImages(
  fenceId: string,
  label: string,
  library: ImageLibrary = savedImageLibrary(),
): { src: string; alt: string }[] {
  const posePhotos = storedPoseFenceImages(fenceId, label, library);
  const catalogueId = poseFenceCatalogueGalleryId(fenceId);
  if (!catalogueId) return posePhotos;
  return relinkPosePhotos(fenceId, posePhotos, catalogueGalleryImages(catalogueId, library));
}

export function poseFenceImage(fenceId: string, label: string): { src: string | null; alt: string } {
  const image = resolvePoseFenceImages(fenceId, label)[0];
  return { src: image?.src ?? null, alt: image?.alt || label };
}

function familyCanonicalSlots(familyId: string): ImageSlot[] {
  const slot = productFamilyImages[familyId];
  return slot?.src ? [slot] : [];
}

function knownFamilyId(familyId: string): boolean {
  return Boolean(getFamilyById(familyId) ?? productFamilyImages[familyId]);
}

/** Photos dans l'ordre du code, sans la surcharge d'ordre. */
export function galleryCanonicalSrcs(galleryId: string): string[] | null {
  const familyId = familyIdFromGalleryId(galleryId);
  if (familyId) {
    if (!knownFamilyId(familyId)) return null;
    return familyCanonicalSlots(familyId).flatMap((slot) => (slot.src ? [slot.src] : []));
  }
  if (galleryId === POSE_REALISATIONS_GALLERY_ID) {
    return poseGalleryImages.flatMap((slot) => (slot.src ? [slot.src] : []));
  }
  if (galleryId.startsWith("materiel::")) {
    return materielCanonicalSrcs(galleryId.slice("materiel::".length));
  }
  if (isEquestreOptionGallery(galleryId)) return [];
  if (isPoseFenceGallery(galleryId)) return poseFenceCanonicalSrcs(galleryId);
  const separator = galleryId.indexOf("::");
  if (separator === -1) {
    const images = (categoryImages[galleryId] ?? []).filter(
      (slot) => slot.src && !isCatalogRecapOrTechnicalImage(slot.src),
    );
    return images.length > 0 ? images.map((slot) => slot.src as string) : null;
  }
  const categoryId = galleryId.slice(0, separator);
  const label = galleryId.slice(separator + 2);
  const images = categoryImagesBySelectionKey[categoryId]?.galleries[label];
  if (!images) return null;
  return images.flatMap((slot) => (slot.src ? [slot.src] : []));
}

/** Galeries que le client voit, dans l'ordre enregistré. */
export function listAdminGalleries(
  library: ImageLibrary = savedImageLibrary(),
  products: { categoryId: string; reference: string; photoKey?: string }[] = [],
  materielSubsectionIds: string[] = [],
): AdminGallery[] {
  const categoryIds = new Set([
    ...Object.keys(categoryImages),
    ...Object.keys(categoryImagesBySelectionKey),
  ]);
  const galleries: AdminGallery[] = [];

  for (const family of getFamilies()) {
    const id = familyGalleryId(family.id);
    const canonical = familyCanonicalSlots(family.id);
    const images = composeGallery(canonical, library, id).flatMap((image) =>
      image.src ? [{ src: image.src, alt: image.alt }] : [],
    );
    galleries.push({
      id,
      categoryId: "page-catalogue",
      label: family.label,
      coverIndex: 0,
      images,
    });
  }

  for (const categoryId of categoryIds) {
    const config = categoryImagesBySelectionKey[categoryId];
    if (config) {
      for (const [label, slots] of Object.entries(config.galleries)) {
        const canonical = visibleSlots(slots);
        const images = composeGallery(canonical, library, `${categoryId}::${label}`);
        galleries.push({
          id: `${categoryId}::${label}`,
          categoryId,
          label: adminGalleryLabel(categoryId, label, products),
          coverIndex: coverIndexFor(categoryId, images.length),
          images,
        });
      }
      continue;
    }

    const canonical = visibleSlots(
      (categoryImages[categoryId] ?? []).filter(
        (slot) => !isCatalogRecapOrTechnicalImage(slot.src),
      ),
    );
    const images = composeGallery(canonical, library, categoryId);
    if (canonical.length === 0 && images.length === 0) continue;
    galleries.push({
      id: categoryId,
      categoryId,
      label: "Photos",
      coverIndex: coverIndexFor(categoryId, images.length),
      images,
    });
  }

  for (const machineId of MATERIEL_MACHINE_IDS) {
    const id = `materiel::${machineId}`;
    const canonical = materielCanonicalImages(machineId);
    const images = composeGallery(canonical, library, id).flatMap((image) =>
      image.src ? [{ src: image.src, alt: image.alt }] : [],
    );
    if (canonical.length === 0 && images.length === 0) continue;
    galleries.push({
      id,
      categoryId: "page-materiel",
      label: "Photos",
      coverIndex: 0,
      images,
    });
  }

  const subsectionIds = new Set([
    ...MATERIEL_GROUPS.flatMap((group) => group.subsections.map((item) => item.id)),
    ...materielSubsectionIds.filter((id) => isMaterielSubsectionId(id)),
  ]);
  for (const record of [library.added, library.galleries, library.removed, library.captions]) {
    for (const id of Object.keys(record ?? {})) {
      if (!id.startsWith("materiel::atelier-")) continue;
      const subsectionId = id.slice("materiel::atelier-".length);
      if (isMaterielSubsectionId(subsectionId)) subsectionIds.add(subsectionId);
    }
  }
  for (const subsectionId of subsectionIds) {
    const id = `materiel::${materielSubsectionGalleryKey(subsectionId)}`;
    const canonical = materielSubsectionCanonicalImages(subsectionId);
    const images = composeGallery(canonical, library, id).flatMap((image) =>
      image.src ? [{ src: image.src, alt: image.alt }] : [],
    );
    galleries.push({
      id,
      categoryId: "page-materiel",
      label: "Photos",
      coverIndex: 0,
      images,
    });
  }

  {
    const canonical = poseGalleryImages.flatMap((slot) => (slot.src ? [{ src: slot.src, alt: slot.alt }] : []));
    const images = composeGallery(canonical, library, POSE_REALISATIONS_GALLERY_ID).flatMap((image) =>
      image.src ? [{ src: image.src, alt: image.alt }] : [],
    );
    galleries.push({
      id: POSE_REALISATIONS_GALLERY_ID,
      categoryId: "page-pose",
      label: "Réalisations",
      coverIndex: 0,
      images,
    });
  }

  for (const fence of builtinPoseFenceGalleries()) {
    galleries.push({
      id: fence.id,
      categoryId: "page-pose",
      label: "Photos",
      coverIndex: 0,
      images: storedPoseFenceImages(fence.id, fence.label, library),
    });
  }

  const extraGalleryIds = new Set<string>();
  for (const record of [library.added, library.galleries, library.removed]) {
    for (const id of Object.keys(record)) {
      if (id.startsWith("materiel::materiel-") || isEquestreOptionGallery(id) || isPoseFenceGallery(id)) extraGalleryIds.add(id);
    }
  }
  for (const fence of builtinPoseFenceGalleries()) extraGalleryIds.delete(fence.id);
  for (const id of extraGalleryIds) {
    const canonical = isPoseFenceGallery(id)
      ? (poseFenceCanonicalSrcs(id) ?? []).map((src) => ({ src, alt: "Photo", hint: src }))
      : [];
    const images = composeGallery<{ src: string | null; alt: string }>(canonical, library, id).flatMap((image) =>
      image.src ? [{ src: image.src, alt: image.alt }] : [],
    );
    if (images.length === 0) continue;
    const equestre = isEquestreOptionGallery(id);
    const pose = isPoseFenceGallery(id);
    galleries.push({
      id,
      categoryId: pose ? "page-pose" : equestre ? "page-equestre" : "page-materiel",
      label: "Photos",
      coverIndex: 0,
      images,
    });
  }

  return galleries;
}

/** Mode d'affichage de la vignette galerie (cover par défaut). */
export function getCategoryGalleryFit(categoryId: string): "cover" | "contain" {
  return categoryGalleryFit[categoryId] ?? "cover";
}

/**
 * Index de la photo affichée en vignette.
 * Certaines catégories utilisent une autre photo que la 1re pour une dimension donnée ;
 * les autres options conservent la photo 1.
 */
export function getCategoryGalleryPreviewIndex(
  categoryId: string,
  selection: Record<string, string>,
  defaultSelection: Record<string, string>,
): number {
  const images = getCategoryImagesForSelection(categoryId, selection);
  const clamp = (index: number) =>
    images.length > 0 ? Math.min(index, images.length - 1) : 0;

  const config = categoryGalleryPreview[categoryId];

  if (config) {
    const reference = selection.reference?.trim();
    if (reference && config.byReference?.[reference] !== undefined) {
      return clamp(config.byReference[reference]);
    }

    const isDefaultSelection = Object.keys(defaultSelection).every(
      (key) => selection[key] === defaultSelection[key],
    );
    if (isDefaultSelection && config.defaultIndex !== undefined) {
      return clamp(config.defaultIndex);
    }
  }

  // Quincailleries : vignette = photo HD (2e), lightbox = toutes les photos
  if (categoryGalleryFit[categoryId] === "contain" && images.length > 1) {
    return clamp(1);
  }

  return 0;
}

// ── Images représentatives par famille (FamilyGrid) ───────────────────────────
//
// Une seule image soigneusement choisie par famille pour la vignette du catalogue.

export const productFamilyImages: Record<string, ImageSlot> = {
  "piquets-en-robiniers-faux-acacia-ronds": {
    src: `${MAT}/piquets-en-robiniers-faux-acacia/1.webp`,
    alt: "Piquets en robinier faux acacia",
    hint: `${MAT}/piquets-en-robiniers-faux-acacia/1.webp`,
  },
  "morel-wire-grillages-barbeles-et-fils-galvanises": {
    src: `${GP_P}/1.webp`,
    alt: "Grillages & fils galvanisés Morel Wire",
    hint: `${GP_P}/1.webp`,
  },
  "barrieres-galvanisees": {
    src: `${MAT}/barrieres-galvanisees/7-tubes-fixes/1.webp`,
    alt: "Barrières galvanisées 7 tubes",
    hint: `${MAT}/barrieres-galvanisees/7-tubes-fixes/1.webp`,
  },
  "barrieres-anglaises": {
    src: `${MAT}/barrieres-en-bois/barrieres-anglaises/1.webp`,
    alt: "Barrières anglaises en bois exotique",
    hint: `${MAT}/barrieres-en-bois/barrieres-anglaises/1.webp`,
  },
  "brandes-de-bruyere": {
    src: `${BR}/1.webp`,
    alt: "Brandes de bruyère — brise-vue naturel",
    hint: `${BR}/1.webp`,
  },
  "outillage-et-accessoires-clotures": {
    src: `${MAT}/outils-et-accessoires/autoporteur-protech-evo/1.webp`,
    alt: "Outillage & accessoires clôtures",
    hint: `${MAT}/outils-et-accessoires/autoporteur-protech-evo/1.webp`,
  },
  "ganivelles-en-robiniers-faux-acacia": {
    src: `${GV_P}/1.webp`,
    alt: "Ganivelles en robinier faux acacia",
    hint: `${GV_P}/1.webp`,
  },
  "cloture-equestre": {
    src: `${MAT}/cloture-equestre-en-bois/post-and-rail-en-robiniers-faux-acacia/poteaux/1.webp`,
    alt: "Clôture équestre en bois",
    hint: `${MAT}/cloture-equestre-en-bois/post-and-rail-en-robiniers-faux-acacia/poteaux/1.webp`,
  },
};

function composedFamilyCover(
  familyId: string,
  label: string,
  library: ImageLibrary,
): ImageSlot {
  const canonical = familyCanonicalSlots(familyId);
  const composed = composeGallery(canonical, library, familyGalleryId(familyId));
  const first = composed.find((slot) => slot.src);
  if (first?.src) {
    return { src: first.src, alt: first.alt || label, hint: first.src };
  }
  return {
    src: null,
    alt: label,
    hint: `public/images/families/${familyId}.jpg`,
  };
}

function categoryOwnedPhotos(
  categoryId: string,
  library: ImageLibrary,
): { src: string; alt: string }[] {
  const config = categoryImagesBySelectionKey[categoryId];
  if (config) {
    return Object.entries(config.galleries).flatMap(([galleryKey, slots]) =>
      composeGallery(
        visibleSlots(slots).filter((slot) => !isCatalogRecapOrTechnicalImage(slot.src)),
        library,
        `${categoryId}::${galleryKey}`,
      ).flatMap((image) =>
        image.src && !isCatalogRecapOrTechnicalImage(image.src) ? [{ src: image.src, alt: image.alt }] : [],
      ),
    );
  }
  const canonical = visibleSlots(
    (categoryImages[categoryId] ?? []).filter((slot) => !isCatalogRecapOrTechnicalImage(slot.src)),
  );
  return composeGallery(canonical, library, categoryId).flatMap((image) =>
    image.src && !isCatalogRecapOrTechnicalImage(image.src) ? [{ src: image.src, alt: image.alt }] : [],
  );
}

/**
 * Photos parmi lesquelles Nicolas peut choisir la couverture d'une famille.
 * Inclut la photo d'origine, les galeries de la famille et la couverture déjà enregistrée.
 */
export function familyPhotoChoices(
  familyId: string,
  library: ImageLibrary = savedImageLibrary(),
): { src: string; alt: string }[] {
  const family = getFamilyById(familyId);
  if (!family && !productFamilyImages[familyId]) return [];
  const seen = new Set<string>();
  const photos: { src: string; alt: string }[] = [];
  const push = (src: string | null | undefined, alt: string) => {
    if (!src || seen.has(src) || isCatalogRecapOrTechnicalImage(src)) return;
    seen.add(src);
    photos.push({ src, alt });
  };

  const canonical = productFamilyImages[familyId];
  if (canonical?.src) push(canonical.src, canonical.alt);

  for (const category of family?.categories ?? []) {
    for (const photo of categoryOwnedPhotos(category.id, library)) {
      push(photo.src, photo.alt);
    }
  }

  for (const photo of composeGallery(familyCanonicalSlots(familyId), library, familyGalleryId(familyId))) {
    push(photo.src, photo.alt);
  }

  return photos;
}

/** Image slot pour une famille du catalogue (fallback placeholder si id inconnu). */
export function getFamilyImage(
  familyId: string,
  label: string,
  library: ImageLibrary = savedImageLibrary(),
): ImageSlot {
  if (!knownFamilyId(familyId) && !productFamilyImages[familyId]) {
    return {
      src: null,
      alt: label,
      hint: `public/images/families/${familyId}.jpg`,
    };
  }
  return composedFamilyCover(familyId, label, library);
}

export { familyGalleryId, familyIdFromGalleryId, isFamilyGalleryId };

// ── Helpers pour la page Notre matériel ──────────────────────────────────────

const OUTILS = `${MAT}/outils-et-accessoires`;

/** Galerie autoporteur Protech Evo. */
export const materielAutoporteurImages: ImageSlot[] = seq(
  `${OUTILS}/autoporteur-protech-evo`,
  "Autoporteur Protech Evo",
  [1, 2, 3, 4, 5, 6, 7, 8],
);

/** Pelle forestière et accessoires. */
export const materielPelleForesterieImages: ImageSlot[] = seq(
  `${OUTILS}/pelle-foresterie`,
  "Pelle forestière",
  [1, 2, 3, 4, 5, 6],
);

/** Enfonce-pieux hydraulique. */
export const materielEnfoncePieuxHydrauliqueImages: ImageSlot[] = seq(
  `${OUTILS}/enfonce-pieux-hydraulique`,
  "Enfonce-pieux hydraulique",
  [1, 2, 3],
);

/** Enfonceuse thermique 50 CC. */
export const materielEnfonceusesImages: ImageSlot[] = seq(
  `${OUTILS}/enfonce-pieux-thermique/50-cc`,
  "Enfonce-pieux thermique 50 CC",
  [1, 2, 3, 4, 5],
);

/** Stockade ST 315I. */
export const materielStockadeImages: ImageSlot[] = seq(
  `${OUTILS}/stockade/st-315i`,
  "Stockade ST 315I",
  [1, 2],
);

/** Dérouleuses de grillage. */
export const materielDerouleuseImages: ImageSlot[] = seq(
  `${OUTILS}/derouleuses-de-grillage`,
  "Dérouleuse de grillage",
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
);

/** Transport & logistique (Manitou, camions). */
export const materielTransportImages: ImageSlot[] = seq(
  `${OUTILS}/transport-logistique`,
  "Transport et logistique",
  [1, 2, 3, 4, 5, 6, 7, 8],
);

/** Travaux préparatoires de chantier. */
export const materielPreparationChantierImages: ImageSlot[] = seq(
  `${OUTILS}/preparation-chantier`,
  "Préparation de chantier",
  [1, 2, 3, 4, 5, 6, 7, 8],
);

/** Déneigement & salage. */
export const materielDeneigementImages: ImageSlot[] = seq(
  `${OUTILS}/deneigement`,
  "Déneigement",
  [1, 2, 3],
);

/** Atelier soudure & ferronnerie. */
export const materielAtelierImages: ImageSlot[] = seq(
  `${OUTILS}/atelier-soudure`,
  "Atelier de soudure",
  [1, 2, 3, 4, 5, 6, 7, 8],
);

/** Bacs en acier corten (atelier / ferronnerie). */
export const materielBacsCortenImages: ImageSlot[] = seq(
  `${OUTILS}/atelier-soudure/ferronnerie/bacs-corten`,
  "Bac en acier corten",
  [1, 2],
);

export const POSE_REALISATIONS_GALLERY_ID = "pose::realisations";

export function materielSubsectionCanonicalImages(subsectionId: string): { src: string; alt: string }[] {
  if (subsectionId === "bacs-corten") return visibleMachineImages(materielBacsCortenImages);
  return [];
}

const MATERIEL_MACHINE_IDS = [
  "autoporteur",
  "pelle-foresterie",
  "enfonce-pieux-hydraulique",
  "derouleuses",
  "stockade",
  "transport",
  "preparation-chantier",
  "deneigement",
  "location",
  "atelier",
] as const;

function visibleMachineImages(slots: ImageSlot[], extra: ImageSlot[] = []): { src: string; alt: string }[] {
  return [...slots, ...extra].flatMap((slot) => (slot.src ? [{ src: slot.src, alt: slot.alt }] : []));
}

/** Photos d'origine d'une fiche Matériel. Une fiche ajoutée n'en a pas. */
export function materielCanonicalImages(machineId: string): { src: string; alt: string }[] {
  const stockadeExtra: ImageSlot[] = [
    { src: `${MAT}/outils-et-accessoires/stockade/consommables/1.webp`, alt: "Consommables Stockade — vue 1", hint: "" },
    { src: `${MAT}/outils-et-accessoires/stockade/consommables/2.webp`, alt: "Consommables Stockade — vue 2", hint: "" },
  ];
  const table: Record<string, ImageSlot[]> = {
    autoporteur: materielAutoporteurImages,
    "pelle-foresterie": materielPelleForesterieImages,
    "enfonce-pieux-hydraulique": materielEnfoncePieuxHydrauliqueImages,
    derouleuses: materielDerouleuseImages,
    stockade: [...materielStockadeImages, ...stockadeExtra],
    transport: materielTransportImages,
    "preparation-chantier": materielPreparationChantierImages,
    deneigement: materielDeneigementImages,
    location: materielEnfonceusesImages,
    atelier: materielAtelierImages,
  };
  return visibleMachineImages(table[machineId] ?? []);
}

export function materielGalleryId(machineId: string): string {
  return `materiel::${machineId}`;
}

export { isAtelierGalleryId, MAX_ATELIER_GALLERY_PHOTOS } from "@/lib/atelier-gallery";

function materielCanonicalSrcs(machineId: string): string[] | null {
  if (/^materiel-[a-z0-9-]{2,60}$/.test(machineId)) return [];
  if (machineId.startsWith("atelier-")) {
    const subsectionId = machineId.slice("atelier-".length);
    if (!isMaterielSubsectionId(subsectionId)) return null;
    return materielSubsectionCanonicalImages(subsectionId).map((image) => image.src);
  }
  if (!MATERIEL_MACHINE_IDS.includes(machineId as (typeof MATERIEL_MACHINE_IDS)[number])) return null;
  return materielCanonicalImages(machineId).map((image) => image.src);
}
