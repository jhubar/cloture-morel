import { z } from "zod";
import { AVAILABILITY_VALUES, PRICE_LABELS } from "@/lib/admin/prices";
import {
  MAX_MATERIEL_HIDDEN_SUBSECTIONS,
  MAX_MATERIEL_ITEM_DETAIL,
  MAX_MATERIEL_ITEM_NAME,
  MAX_MATERIEL_ITEMS,
  MAX_MATERIEL_SUBSECTIONS,
} from "@/lib/page-copy";
import { isAtelierGalleryId, MAX_ATELIER_GALLERY_PHOTOS } from "@/lib/atelier-gallery";
import {
  isHomeCarouselImageSrc,
  MAX_HOME_CAROUSEL_ALT,
  MAX_HOME_CAROUSEL_SLIDES,
  MAX_HOME_CAROUSEL_SRC,
  MIN_HOME_CAROUSEL_SLIDES,
} from "@/lib/home-carousel";
import { isValidBelgianVat } from "@/lib/vat";

/**
 * Shared validation schemas (used by API route handlers as the authoritative
 * check, and re-used client-side for lightweight inline validation).
 */

const requiredString = (label: string) =>
  z.string().trim().min(1, `${label} est requis.`);

const optionalVatNumber = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || isValidBelgianVat(v), {
    message: "Numéro de TVA belge invalide (ex. BE 0123.456.789).",
  });

export const materialsQuoteSchema = z.object({
  customer: z.object({
    firstName: requiredString("Le prénom"),
    lastName: requiredString("Le nom"),
    company: z.string().trim().optional(),
    vatNumber: optionalVatNumber,
    email: z.string().trim().email("Adresse e-mail invalide."),
    phone: requiredString("Le téléphone"),
    address: requiredString("L'adresse"),
    message: z.string().trim().max(2000).optional(),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive().max(100000),
        packUnit: z.enum(["sachet", "carton"]).optional(),
      }),
    )
    .min(1, "Votre sélection est vide."),
  _hp: z.string().optional(),
});

export type MaterialsQuoteInput = z.infer<typeof materialsQuoteSchema>;

export const projectLineSchema = z
  .object({
    fenceTypeId: z.string().min(1),
    typeLabel: z.string().min(1),
    measureKind: z.enum(["linear", "quantity"]),
    amount: z.number().positive().max(100_000),
    asksHeight: z.boolean().optional(),
    height: z.number().positive().max(1000).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((line, context) => {
    if (line.asksHeight && !(line.height && line.height > 0)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Indiquez la hauteur du grillage.",
        path: ["height"],
      });
    }
  });

export type ProjectLineInput = z.infer<typeof projectLineSchema>;

const photoSchema = z.object({
  name: z.string(),
  data: z.string(),
  type: z.string(),
  kind: z.enum(["aerienne", "terrain"]),
});

export const installationQuoteSchema = z.object({
  // Contact
  firstName: requiredString("Le prénom"),
  lastName: requiredString("Le nom"),
  company: z.string().trim().optional(),
  vatNumber: optionalVatNumber,
  email: z.string().trim().email("Adresse e-mail invalide."),
  phone: requiredString("Le téléphone"),
  // Project
  projectAddress: requiredString("L'adresse du chantier"),
  projectLines: z
    .array(projectLineSchema)
    .min(1, "Ajoutez au moins une clôture."),
  fenceRole: z.string().trim().optional(),
  // Site conditions
  hasBarriers: z.string().trim().max(40).optional(),
  barriersDetails: z.string().trim().optional(),
  siteAccess: z.string().trim().max(40).optional(),
  terrainCleared: z.string().trim().max(40).optional(),
  slope: z.string().trim().max(40).optional(),
  undergroundHazards: z.string().trim().max(1000).optional(),
  // Photos (base64 data) — at least one aerial view and one terrain photo
  photos: z
    .array(photoSchema)
    .max(6, "Maximum 6 photos.")
    .refine((photos) => photos.some((p) => p.kind === "aerienne"), {
      message: "Ajoutez au moins une vue aérienne.",
    })
    .refine((photos) => photos.some((p) => p.kind === "terrain"), {
      message: "Ajoutez au moins une photo du terrain.",
    }),
  // Scheduling & notes
  timing: z.string().trim().optional(),
  message: z.string().trim().max(2000).optional(),
  // Legal
  disclaimerAccepted: z.literal(true, {
    errorMap: () => ({ message: "Vous devez accepter les conditions de responsabilité." }),
  }),
  _hp: z.string().optional(),
});

export type InstallationQuoteInput = z.infer<typeof installationQuoteSchema>;

export const contactSchema = z.object({
  firstName: requiredString("Le prénom"),
  lastName: requiredString("Le nom"),
  email: z.string().trim().email("Adresse e-mail invalide."),
  phone: z.string().trim().optional(),
  message: requiredString("Le message"),
  _hp: z.string().optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;

const priceLabelSchema = z.enum(PRICE_LABELS);

const positivePriceSchema = z.number().positive().max(100_000);

export const priceChangeSchema = z
  .object({
    productId: z.string().trim().min(1),
    label: z.string().trim().min(1, "L'intitulé est requis.").max(160, "L'intitulé est trop long."),
    reference: z.string().trim().max(160).optional(),
    piecesPerPalette: z.number().int().min(1).max(500).optional(),
    quantitePack: z.number().int().min(1).max(500).optional(),
    quantiteCarton: z.number().int().min(1).max(500).nullable().optional(),
    prixUnitaireHTVA: z.union([positivePriceSchema, priceLabelSchema]),
    prixCamionCompletHTVA: positivePriceSchema.optional(),
    disponibilite: z.enum(AVAILABILITY_VALUES).nullable().optional(),
    packagingMode: z.enum(["unit", "pack", "descriptive"]).optional(),
    conditionnement: z.string().trim().max(200).nullable().optional(),
    contenu: z.string().trim().max(200).nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const dimensionCombinationSchema = z
  .object({
    productId: z.string().trim().regex(/^[a-z0-9-]{3,140}$/),
    longueur: z.string().trim().min(1).max(20),
    diametre: z.string().trim().min(1).max(20),
    templateProductId: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{3,140}$/)
      .optional(),
    pieces: z.number().int().min(1).max(500).optional(),
  })
  .strict();

export const dimensionChangeSchema = z
  .object({
    categoryId: z.string().trim().min(1),
    article: z.string().trim().min(1).max(160),
    combinations: z.array(dimensionCombinationSchema).min(1).max(80),
  })
  .strict();

export const descriptionChangeSchema = z
  .object({
    categoryId: z.string().trim().min(1),
    notes: z.array(z.string().trim().min(1).max(1000)).max(30),
  })
  .strict();

export const articleRemovalSchema = z
  .object({
    categoryId: z.string().trim().regex(/^[a-z0-9-]{3,80}$/),
    productId: z.string().trim().min(1).max(160),
  })
  .strict();

export const articleAdditionSchema = z
  .object({
    categoryId: z.string().trim().regex(/^[a-z0-9-]{3,80}$/),
    article: z.string().trim().min(1).max(120),
    reference: z.string().trim().min(1).max(160),
    prixUnitaireHTVA: z.union([positivePriceSchema, priceLabelSchema]),
    prixCamionCompletHTVA: positivePriceSchema.optional(),
    metresParRlx: z.string().trim().min(1).max(40).optional(),
    disponibilite: z.enum(AVAILABILITY_VALUES).nullable().optional(),
    packagingMode: z.enum(["unit", "pack", "descriptive"]).optional(),
    conditionnement: z.string().trim().max(200).optional(),
    contenu: z.string().trim().max(200).optional(),
    quantitePack: z.number().int().min(2).max(500).optional(),
    quantiteCarton: z.number().int().min(2).max(500).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

const pageCopyFieldSchema = z
  .object({
    title: z.string().trim().min(1).max(180).optional(),
    text: z.string().trim().min(1).max(1200).optional(),
  })
  .strict();

const materielPriceSchema = z
  .string()
  .trim()
  .max(40)
  .refine((value) => value === "Sur demande" || value === "À convenir" || /^\d+\.\d{2}$/.test(value), {
    message: "Prix invalide.",
  });

const materielItemSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_MATERIEL_ITEM_NAME),
    detail: z.string().trim().max(MAX_MATERIEL_ITEM_DETAIL),
  })
  .strict();

const materielFieldSchema = z
  .object({
    title: z.string().trim().min(1).max(180).optional(),
    text: z.string().trim().min(1).max(1200).optional(),
    price: materielPriceSchema.optional(),
    items: z.array(materielItemSchema).max(MAX_MATERIEL_ITEMS).optional(),
  })
  .strict();

const pageTextSchema = z.string().trim().min(1).max(1200);
const materielPageSchema = z
  .object({
    introTitle: z.string().trim().min(1).max(180).optional(),
    introText: pageTextSchema.optional(),
    ctaEyebrow: z.string().trim().min(1).max(80).optional(),
    ctaTitle: z.string().trim().min(1).max(180).optional(),
    ctaText: pageTextSchema.optional(),
  })
  .strict();
const posePageSchema = z
  .object({
    heroTitle: z.string().trim().min(1).max(180).optional(),
    heroText: pageTextSchema.optional(),
    galleryTitle: z.string().trim().min(1).max(180).optional(),
    galleryText: pageTextSchema.optional(),
  })
  .strict();
const materielSubsectionSchema = z
  .object({
    id: z.string().trim().regex(/^ferronnerie-[a-z0-9-]{2,60}$/),
    title: z.string().trim().min(1).max(180),
    text: pageTextSchema,
    items: z.array(materielItemSchema).max(MAX_MATERIEL_ITEMS).optional(),
  })
  .strict();
const materielGroupsSchema = z.record(
  z.string().trim().regex(/^[a-z0-9-]{2,80}$/),
  z
    .object({
      title: z.string().trim().min(1).max(180).optional(),
      subsections: z
        .record(
          z.string().trim().regex(/^[a-z0-9-]{2,80}$/),
          z
            .object({
              title: z.string().trim().min(1).max(180).optional(),
              text: pageTextSchema.optional(),
              items: z.array(materielItemSchema).max(MAX_MATERIEL_ITEMS).optional(),
            })
            .strict(),
        )
        .optional(),
      subsectionsHidden: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(MAX_MATERIEL_HIDDEN_SUBSECTIONS).optional(),
      subsectionsExtra: z.array(materielSubsectionSchema).max(MAX_MATERIEL_SUBSECTIONS).optional(),
      subsectionsOrder: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(MAX_MATERIEL_SUBSECTIONS).optional(),
    })
    .strict(),
);

const pageCopyGroupSchema = z.record(z.string().trim().regex(/^[a-z0-9-]{2,80}$/), pageCopyFieldSchema);
const materielGroupSchema = z.record(z.string().trim().regex(/^[a-z0-9-]{2,80}$/), materielFieldSchema);

const pdfFieldSchema = z
  .object({
    id: z.string().trim().regex(/^[a-z0-9-]{2,40}$/),
    label: z.string().trim().max(80).optional(),
    enabled: z.boolean().optional(),
  })
  .strict();
const pdfZoneSchema = z
  .object({
    id: z.string().trim().regex(/^[a-z0-9-]{2,40}$/),
    fields: z.array(pdfFieldSchema).max(20),
  })
  .strict();

export const pageCopySchema = z
  .object({
    poseProjects: pageCopyGroupSchema.optional(),
    poseActivities: pageCopyGroupSchema.optional(),
    poseProjectsHidden: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(40).optional(),
    poseActivitiesHidden: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(40).optional(),
    poseFences: pageCopyGroupSchema.optional(),
    posePage: posePageSchema.optional(),
    poseProjectsOrder: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(40).optional(),
    poseActivitiesOrder: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(40).optional(),
    materiel: materielGroupSchema.optional(),
    materielHidden: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(40).optional(),
    materielPage: materielPageSchema.optional(),
    materielGroups: materielGroupsSchema.optional(),
    materielOrder: z.array(z.string().trim().regex(/^[a-z0-9-]{2,80}$/)).max(40).optional(),
    poseJourney: z.record(z.string().trim().max(40), z.unknown()).optional(),
    pdfDocuments: z
      .object({
        catalogue: z.array(pdfZoneSchema).max(8).optional(),
        pose: z.array(pdfZoneSchema).max(8).optional(),
      })
      .strict()
      .optional(),
    materielExtra: z
      .array(
        z
          .object({
            id: z.string().trim().regex(/^materiel-[a-z0-9-]{2,60}$/),
            title: z.string().trim().min(1).max(180),
            text: z.string().trim().min(1).max(1200),
            price: materielPriceSchema.optional(),
            items: z.array(materielItemSchema).max(MAX_MATERIEL_ITEMS).optional(),
          })
          .strict(),
      )
      .max(20)
      .optional(),
  })
  .strict();

const homeCarouselSrcSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_HOME_CAROUSEL_SRC)
  .refine((src) => isHomeCarouselImageSrc(src), { message: "Chemin de photo invalide." });

const homeCarouselSlideSchema = z
  .object({
    id: z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/),
    alt: z.string().trim().min(1).max(MAX_HOME_CAROUSEL_ALT),
    imageDesktop: homeCarouselSrcSchema,
    imageTablet: homeCarouselSrcSchema.optional(),
    imageMobile: homeCarouselSrcSchema.optional(),
  })
  .strict();

export const homeCarouselPublishSchema = z
  .object({
    slides: z.array(homeCarouselSlideSchema).min(MIN_HOME_CAROUSEL_SLIDES).max(MAX_HOME_CAROUSEL_SLIDES),
  })
  .strict()
  .superRefine((value, ctx) => {
    const ids = new Set<string>();
    for (const slide of value.slides) {
      if (ids.has(slide.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Deux diapositives ont le même identifiant.",
          path: ["slides"],
        });
        return;
      }
      ids.add(slide.id);
    }
  });

export const publishPricesSchema = z
  .object({
    baseSha: z.string().trim().min(1),
    changes: z.array(priceChangeSchema).max(200),
    descriptions: z.array(descriptionChangeSchema).max(40).optional(),
    dimensions: z.array(dimensionChangeSchema).max(20).optional(),
    articles: z.array(articleAdditionSchema).max(20).optional(),
    removals: z.array(articleRemovalSchema).max(200).optional(),
    productOrders: z
      .array(
        z
          .object({
            categoryId: z.string().trim().regex(/^[a-z0-9-]{3,80}$/),
            items: z
              .array(
                z
                  .object({
                    productId: z.string().trim().min(1).max(160).optional(),
                    article: z.string().trim().min(1).max(120).optional(),
                    reference: z.string().trim().min(1).max(160).optional(),
                  })
                  .strict()
                  .refine((item) => Boolean(item.productId) || Boolean(item.article && item.reference), {
                    message: "Article à ordonner incomplet.",
                  }),
              )
              .max(200),
          })
          .strict(),
      )
      .max(8)
      .optional(),
    imageOrders: z
      .array(
        z
          .object({
            id: z.string().trim().min(1).max(200),
            srcs: z.array(z.string().trim().min(1).max(300)).max(40),
            added: z
              .array(
                z
                  .object({
                    src: z.string().trim().min(1).max(200),
                    alt: z.string().trim().min(1).max(240),
                  })
                  .strict(),
              )
              .max(MAX_ATELIER_GALLERY_PHOTOS)
              .optional(),
            captions: z
              .array(
                z
                  .object({
                    src: z.string().trim().min(1).max(300),
                    alt: z.string().trim().min(1).max(240),
                  })
                  .strict(),
              )
              .max(40)
              .optional(),
          })
          .strict()
          .superRefine((order, ctx) => {
            const atelier = isAtelierGalleryId(order.id);
            const maxPhotos = atelier ? MAX_ATELIER_GALLERY_PHOTOS : 40;
            const maxAdded = atelier ? MAX_ATELIER_GALLERY_PHOTOS : 20;
            if (order.id.startsWith("famille::") && order.srcs.length > 1) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Une famille ne peut avoir qu'une photo.",
                path: ["srcs"],
              });
            }
            if (order.srcs.length > maxPhotos) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: atelier
                  ? "Une galerie de l'atelier peut contenir au maximum 35 photos."
                  : "Une galerie peut contenir au maximum 40 photos.",
                path: ["srcs"],
              });
            }
            if ((order.added?.length ?? 0) > maxAdded) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: atelier
                  ? "Une galerie de l'atelier peut contenir au maximum 35 photos."
                  : "Une galerie peut contenir au maximum 20 photos ajoutées.",
                path: ["added"],
              });
            }
            if ((order.captions?.length ?? 0) > maxPhotos) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: atelier
                  ? "Une galerie de l'atelier peut contenir au maximum 35 photos."
                  : "Une galerie peut contenir au maximum 40 légendes.",
                path: ["captions"],
              });
            }
          }),
      )
      .max(80)
      .optional(),
    uploads: z
      .array(
        z
          .object({
            src: z.string().trim().min(1).max(200),
            content: z.string().trim().min(32).max(900_000),
          })
          .strict(),
      )
      .max(32)
      .optional(),
    imageOrderSha: z.string().max(100).optional(),
    equestreSha: z.string().max(100).optional(),
    pages: pageCopySchema.optional(),
    pagesSha: z.string().max(100).optional(),
    homeCarousel: homeCarouselPublishSchema.optional(),
    homeCarouselSha: z.string().max(100).optional(),
    equestre: z
      .object({
        essences: z
          .array(
            z
              .object({
                key: z.string().trim().regex(/^[a-z0-9-]{2,80}$/),
                label: z.string().trim().min(2).max(80),
                builtin: z.boolean(),
                treatments: z
                  .array(
                    z
                      .object({
                        id: z.string().trim().regex(/^[a-z0-9-]{1,80}$/),
                        label: z.string().trim().min(2).max(80),
                      })
                      .strict(),
                  )
                  .max(12),
                posts: z
                  .array(
                    z
                      .object({
                        key: z.string().trim().min(3).max(220),
                        label: z.string().trim().min(2).max(80),
                        categoryId: z.string().trim().min(3).max(140),
                        article: z.string().trim().min(1).max(120),
                        builtin: z.boolean(),
                        sectionLabel: z.string().trim().min(2).max(40),
                        heightLabel: z.string().trim().min(2).max(40),
                        tetes: z.array(z.string().trim().min(1).max(40)).min(1).max(24),
                        sections: z.array(z.string().trim().min(1).max(40)).min(1).max(24),
                        hauteurs: z.array(z.string().trim().min(1).max(40)).min(1).max(24),
                        galleryId: z.string().trim().min(1).max(200).nullable(),
                      })
                      .strict(),
                  )
                  .max(20),
                rails: z
                  .array(
                    z
                      .object({
                        key: z.string().trim().min(3).max(220),
                        label: z.string().trim().min(2).max(80),
                        categoryId: z.string().trim().min(3).max(140),
                        article: z.string().trim().min(1).max(120),
                        builtin: z.boolean(),
                        lengths: z.array(z.string().trim().min(1).max(40)).min(1).max(24),
                        railCounts: z.array(z.number().int().min(1).max(8)).min(1).max(8),
                        galleryId: z.string().trim().min(1).max(200).nullable(),
                      })
                      .strict(),
                  )
                  .max(20),
              })
              .strict(),
          )
          .min(1)
          .max(12),
      })
      .strict()
      .optional(),
  })
    .strict()
    .superRefine((value, ctx) => {
      const ids = new Set<string>();
      for (const change of value.changes) {
        if (ids.has(change.productId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Le même article est modifié deux fois.",
            path: ["changes"],
          });
          return;
        }
        ids.add(change.productId);
      }
      const categories = new Set<string>();
      for (const description of value.descriptions ?? []) {
        if (categories.has(description.categoryId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "La même gamme est modifiée deux fois.",
            path: ["descriptions"],
          });
          return;
        }
        categories.add(description.categoryId);
      }
      const seenArticles = new Set<string>();
      for (const item of value.articles ?? []) {
        const fold = (text: string) => text.replace(/\s+/g, " ").trim().toLocaleLowerCase("fr");
        const key = `${item.categoryId}:${fold(item.article)}:${fold(item.reference)}`;
        if (seenArticles.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Cet article est ajouté deux fois.",
            path: ["articles"],
          });
          return;
        }
        seenArticles.add(key);
      }
      const removedIds = new Set<string>();
      for (const removal of value.removals ?? []) {
        if (removedIds.has(removal.productId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Le même article est retiré deux fois.",
            path: ["removals"],
          });
          return;
        }
        removedIds.add(removal.productId);
      }
      if (
        value.changes.length === 0 &&
        (value.descriptions?.length ?? 0) === 0 &&
        (value.dimensions?.length ?? 0) === 0 &&
        (value.articles?.length ?? 0) === 0 &&
        (value.removals?.length ?? 0) === 0 &&
        (value.productOrders?.length ?? 0) === 0 &&
        (value.imageOrders?.length ?? 0) === 0 &&
        value.equestre == null &&
        value.pages == null &&
        value.homeCarousel == null
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Aucune modification.",
          path: ["changes"],
        });
      }
    });

export type PublishPricesInput = z.infer<typeof publishPricesSchema>;
