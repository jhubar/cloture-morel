import pagesData from "@/data/pages.json";
import { isPriceLabel, parseBelgianAmount, PricePatchError } from "@/lib/admin/prices";
import { formatEUR } from "@/lib/format";
import { poseJourneyModel, toPoseJourneyFile, type PoseJourneyFile, type PoseJourneyModel, parsePoseJourney } from "@/lib/pose-journey";
import { parsePdfDocuments, pdfDocumentsModel, toPdfDocumentsFile, type PdfDocumentsFile, type PdfDocumentsModel } from "@/lib/pdf-documents";

/** Un texte modifiable : dénomination + description. */
export interface CopyItem {
  id: string;
  title: string;
  text: string;
}

/** Un point affiché sous la description d'une fiche Matériel. */
export interface MaterielItem {
  name: string;
  detail: string;
}

/** Une fiche de la page Matériel. `price` vide : aucun prix affiché. */
export interface MaterielMachine {
  id: string;
  title: string;
  text: string;
  price: string;
  items: MaterielItem[];
  builtin: boolean;
}

export const MAX_MATERIEL_ITEMS = 12;
export const MAX_MATERIEL_ITEM_NAME = 120;
export const MAX_MATERIEL_ITEM_DETAIL = 240;

export interface MaterielPageCopy {
  introTitle: string;
  introText: string;
  ctaEyebrow: string;
  ctaTitle: string;
  ctaText: string;
}

export interface MaterielSubsection {
  id: string;
  title: string;
  text: string;
}

export interface MaterielGroup {
  id: string;
  machineId: string;
  title: string;
  subsections: MaterielSubsection[];
}

export interface PosePageCopy {
  heroTitle: string;
  heroText: string;
  galleryTitle: string;
  galleryText: string;
}

export interface PageCopyModel {
  poseProjects: CopyItem[];
  poseActivities: CopyItem[];
  poseFences: CopyItem[];
  posePage: PosePageCopy;
  materiel: MaterielMachine[];
  materielHidden: MaterielMachine[];
  materielPage: MaterielPageCopy;
  materielGroups: MaterielGroup[];
  poseJourney: PoseJourneyModel;
  pdfDocuments: PdfDocumentsModel;
}

interface CopyOverride {
  title?: string;
  text?: string;
  price?: string;
}

interface MaterielOverride extends CopyOverride {
  items?: MaterielItem[];
}

export interface MaterielExtra {
  id: string;
  title: string;
  text: string;
  price?: string;
  items?: MaterielItem[];
}

interface MaterielGroupOverride {
  title?: string;
  subsections?: Record<string, { title?: string; text?: string }>;
}

export interface PageCopyFile {
  poseProjects?: Record<string, CopyOverride>;
  poseActivities?: Record<string, CopyOverride>;
  poseFences?: Record<string, CopyOverride>;
  posePage?: Partial<PosePageCopy>;
  materiel?: Record<string, MaterielOverride>;
  materielHidden?: string[];
  materielExtra?: MaterielExtra[];
  materielPage?: Partial<MaterielPageCopy>;
  materielGroups?: Record<string, MaterielGroupOverride>;
  /** Ordre d'affichage. Absent quand il reste celui d'origine. */
  materielOrder?: string[];
  poseJourney?: PoseJourneyFile;
  pdfDocuments?: PdfDocumentsFile;
  /** Ordre d'affichage des cartes Pose. Absent quand il reste celui d'origine. */
  poseProjectsOrder?: string[];
  poseActivitiesOrder?: string[];
}

export const POSE_PROJECTS: CopyItem[] = [
  {
    id: "grillage",
    title: "Grillage agricole & forestier",
    text: "Clôtures pour bovins, ovins, caprins, équidés, prairies, pistes avicoles. Grillage à mailles progressives ou identiques.",
  },
  {
    id: "anti-gibier",
    title: "Anti-gibier sauvage",
    text: "Clôtures contre sangliers, cervidés, castors, blaireaux, loups. Parcs animaliers et animaux atypiques.",
  },
  {
    id: "equestre",
    title: "Clôture équestre en bois",
    text: "Post and rail en robinier, Nobifix ou bois exotique. Toutes configurations de mortaises et lisses.",
  },
  {
    id: "electrique",
    title: "Clôture électrique",
    text: "Installation de clôtures électriques adaptées à vos animaux et à votre terrain.",
  },
  {
    id: "barbeles",
    title: "Fils barbelés & ganivelles",
    text: "Pose de fils barbelés et de clôtures en ganivelles ou échalas pour délimiter vos parcelles.",
  },
  {
    id: "barrieres",
    title: "Barrières & portails",
    text: "Barrières anglaises, galvanisées, acier métallisé/poudré, portillons en ganivelles, passages canadiens.",
  },
  {
    id: "pieux",
    title: "Enfoncement de pieux",
    text: "Enfoncement hydraulique pour vignobles, vergers. Création de terrasses et pontons.",
  },
  {
    id: "abris",
    title: "Abris de prairies",
    text: "Construction d'abris ouverts pour chevaux et bétail, adaptés à vos parcelles.",
  },
];

export const POSE_ACTIVITIES: CopyItem[] = [
  {
    id: "ferronnerie",
    title: "Ferronnerie & soudure",
    text: "Atelier de ferronnerie, conception sur mesure et réparations.",
  },
  {
    id: "broyage",
    title: "Broyage & élagage",
    text: "Broyeur à branches, gyrobroyeur, broyeur forestier sur pelle, abattage et élagage.",
  },
  {
    id: "terrassement",
    title: "Terrassement",
    text: "Terrassement, déneigement et nettoyage/préparation de chantiers.",
  },
  {
    id: "transport",
    title: "Transport & livraison",
    text: "Transport et livraison de matériaux et d'équipements sur vos chantiers.",
  },
  {
    id: "flexibles",
    title: "Flexibles hydrauliques",
    text: "Fabrication et remplacement de flexibles hydrauliques pour engins de chantier.",
  },
];

export const MATERIEL_MACHINES: CopyItem[] = [
  {
    id: "autoporteur",
    title: "Autoporteur Protech Evo",
    text: "Notre autoporteur hydraulique est la machine phare pour l'enfoncement de pieux en terrain difficile. Puissant, précis et autonome, il intervient sur les grands chantiers agricoles et forestiers là où les machines classiques peinent à accéder.",
  },
  {
    id: "pelle-foresterie",
    title: "Pelle forestière",
    text: "Pelle mécanique professionnelle équipée pour les travaux forestiers et la préparation de chantier. Blindée et protégée pour intervenir en milieu exigeant, y compris sur terrains sensibles.",
  },
  {
    id: "enfonce-pieux-hydraulique",
    title: "Enfonce-pieux hydraulique",
    text: "Enfonce les piquets en vibrant dans le sol — une technologie qui permet d'enfoncer les pieux dans tout type de sol, y compris les terrains compacts, rocheux ou humides, là où une enfonceuse classique ne suffit pas.",
  },
  {
    id: "derouleuses",
    title: "Dérouleuses de grillage",
    text: "Dérouleuses professionnelles pour tendre et dérouler le grillage sans effort ni pli. Grande tension, longueur de grillage de 50 à 500 mètres, hauteur de 0 à 3 m — adaptées aux chantiers de toutes envergures.",
  },
  {
    id: "stockade",
    title: "Agrafeuse Stockade ST 215I",
    text: "Machine à agrafer le grillage Stockade ST 215I — agrafage professionnel et rapide pour grillage à mailles progressives ou identiques. Un outil indispensable pour une pose de qualité en série.",
  },
  {
    id: "transport",
    title: "Transport & logistique",
    text: "Flotte de véhicules et engins de manutention pour le transport de matériaux et de machines sur vos chantiers — en Belgique et pays limitrophes.",
  },
  {
    id: "preparation-chantier",
    title: "Travaux préparatoires de chantier",
    text: "Avant la pose de clôture, nous préparons votre terrain : dégagement, nivellement et création du couloir nécessaire à l'installation (5 à 6 m de largeur).",
  },
  {
    id: "deneigement",
    title: "Déneigement & salage",
    text: "Service de déneigement et de salage pour entreprises, communes et particuliers. Intervention rapide pour sécuriser vos accès en période hivernale.",
  },
  {
    id: "location",
    title: "Location de machines & matériel",
    text: "Mise à disposition de matériel professionnel avec ou sans opérateur. Idéal pour vos chantiers ponctuels ou vos projets en autonomie.",
  },
  {
    id: "atelier",
    title: "Atelier de soudure, réparation & ferronnerie",
    text: "Atelier équipé pour la fabrication sur mesure, la réparation d'engins et la conception en ferronnerie. Intervention en atelier ou sur place selon vos besoins.",
  },
];

/** Points d'origine affichés sous chaque fiche Matériel. */
export const MATERIEL_ITEMS: Record<string, MaterielItem[]> = {
  autoporteur: [
    { name: "Autoporteur Protech Evo", detail: "Enfoncement hydraulique, tous terrains" },
    { name: "Grands chantiers", detail: "Idéal pour les longues lignes de clôture" },
  ],
  "pelle-foresterie": [
    { name: "Blindage de patin anti-déchaînement", detail: "Protection renforcée des chenilles" },
    { name: "Patins en caoutchouc", detail: "Préservation des sols et des revêtements" },
    { name: "Accessoires forestiers", detail: "Sillage, broyage, abattage et élagage" },
  ],
  "enfonce-pieux-hydraulique": [
    { name: "Enfoncement par vibration", detail: "Efficace sur sols variés et difficiles" },
    { name: "Pieux ronds, carrés et cornières", detail: "Adapté à tous types de clôtures" },
  ],
  derouleuses: [
    { name: "Grande tension", detail: "Pose nette et durable du grillage" },
    { name: "Longueur 50 à 500 m", detail: "Pour les petites clôtures comme les grandes lignes" },
    { name: "Hauteur 0 à 3 m", detail: "Compatible avec tous les modèles de grillage" },
  ],
  stockade: [
    { name: "Stockade ST 215I", detail: "Agrafage automatique du grillage" },
    { name: "Consommables Stockade", detail: "Agrafes et pièces de rechange disponibles" },
  ],
  transport: [
    { name: "Manitou Clark", detail: "Manutention et levage sur chantier" },
    { name: "Fasttrack tracteur-camion", detail: "Transport lourd et livraison de matériaux" },
  ],
  "preparation-chantier": [
    { name: "Abattage & élagage", detail: "Dégagement mécanique de la végétation" },
    { name: "Sillage sur pelle", detail: "Jusqu'à 30 cm de diamètre" },
    { name: "Broyage & élagage", detail: "Nettoyage et broyage des branches et souches" },
    { name: "Terrassement", detail: "Petits terrassements, nivellement, mare d'eau" },
  ],
  deneigement: [
    { name: "Déneigement mécanique", detail: "Parkings, voies d'accès et cours" },
    { name: "Salage", detail: "Traitement préventif et curatif des surfaces" },
  ],
  location: [
    { name: "Pelle avec opérateur", detail: "Location avec conducteur qualifié" },
    { name: "Pelle avec tous les accessoires", detail: "Équipement complet pour votre chantier" },
    { name: "Agrafeuse Stockade", detail: "Location à la journée ou à la semaine" },
    { name: "Enfonce-pieux thermique", detail: "Enfonceuse 50 CC, légère et maniable" },
    { name: "Tracteur avec opérateur", detail: "Tracteur équipé, prêt à l'emploi" },
  ],
  atelier: [
    { name: "Flexibles hydrauliques", detail: "Fabrication sur mesure et remplacement rapide" },
    { name: "Plieuse industrielle", detail: "Formage de tôles et pièces métalliques" },
    { name: "Table de soudure", detail: "Soudure MIG/MAG et assemblages sur mesure" },
    { name: "Conception ferronnerie", detail: "Portails, grilles, garde-corps et ouvrages métalliques" },
  ],
};

export function defaultMaterielItems(id: string): MaterielItem[] {
  return (MATERIEL_ITEMS[id] ?? []).map((item) => ({ ...item }));
}

export const MATERIEL_PAGE: MaterielPageCopy = {
  introTitle: "Un parc machines professionnel à votre disposition",
  introText:
    "Clôtures Morel met à disposition un équipement lourd et spécialisé pour vos chantiers de clôtures et travaux extérieurs — autoporteurs, pelles forestières, enfonce-pieux, dérouleuses, transport, préparation de terrain, déneigement et atelier de soudure. Machines disponibles en location avec ou sans opérateur.",
  ctaEyebrow: "Vous avez un projet ?",
  ctaTitle: "Notre matériel professionnel est à votre service",
  ctaText:
    "Pose de clôture, préparation de terrain, location de machines avec opérateur ou dépannage en atelier — contactez-nous pour discuter de votre projet.",
};

export const POSE_PAGE: PosePageCopy = {
  heroTitle: "Pose professionnelle de clôtures et aménagements extérieurs",
  heroText:
    "Clôtures Morel intervient sur tous types de projets : clôtures agricoles, équestres, anti-gibier, portails, terrasses et bien plus — en Belgique et dans les pays limitrophes.",
  galleryTitle: "Quelques réalisations",
  galleryText: "Aperçu de nos chantiers — clôtures agricoles, équestres, anti-gibier et aménagements extérieurs.",
};

export const MATERIEL_GROUPS: MaterielGroup[] = [
  {
    id: "ferronnerie",
    machineId: "atelier",
    title: "Ferronnerie",
    subsections: [
      {
        id: "bacs-corten",
        title: "Réalisation de bacs en corten",
        text: "Fabrication sur mesure de bacs en acier corten pour jardinières, potagers et aménagements extérieurs. L'acier corten développe une patine protectrice naturellement, sans traitement. Dimensions, hauteurs et compartiments adaptés à votre projet.",
      },
      {
        id: "couvre-mur-corten",
        title: "Couvre-mur en corten",
        text: "Fabrication sur mesure de couvre-murs en acier corten pour protéger et habiller murets, soubassements et jardinières. La patine naturelle de l'acier corten assure une finition durable sans entretien. Longueurs, retombées et pentes adaptées à votre ouvrage.",
      },
      {
        id: "equilibrage-rotors",
        title: "Équilibrage de rotors à axe horizontal",
        text: "Description à compléter.",
      },
    ],
  },
];

export function materielSubsectionGalleryKey(subsectionId: string): string {
  return `atelier-${subsectionId}`;
}

const KNOWN = {
  poseProjects: new Set(POSE_PROJECTS.map((item) => item.id)),
  poseActivities: new Set(POSE_ACTIVITIES.map((item) => item.id)),
  materiel: new Set(MATERIEL_MACHINES.map((item) => item.id)),
};

function cleanOverride(value: unknown): CopyOverride | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const title = typeof record.title === "string" ? record.title.trim() : "";
  const text = typeof record.text === "string" ? record.text.trim() : "";
  let price = "";
  if (typeof record.price === "string") {
    try {
      price = normalizeMaterielPrice(record.price);
    } catch {
      price = "";
    }
  }
  if (!title && !text && !price) return null;
  return {
    ...(title ? { title } : {}),
    ...(text ? { text } : {}),
    ...(price ? { price } : {}),
  };
}

function cleanMaterielItems(value: unknown): MaterielItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: MaterielItem[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const detail = typeof record.detail === "string" ? record.detail.trim() : "";
    if (!name || name.length > MAX_MATERIEL_ITEM_NAME || detail.length > MAX_MATERIEL_ITEM_DETAIL) continue;
    items.push({ name, detail });
  }
  if (value.length > 0 && items.length === 0) return undefined;
  return items.slice(0, MAX_MATERIEL_ITEMS);
}

function sameMaterielItems(left: MaterielItem[], right: MaterielItem[]): boolean {
  return (
    left.length === right.length &&
    left.every((item, index) => item.name === right[index]?.name && item.detail === right[index]?.detail)
  );
}

/** Valide les points d'une fiche avant publication. */
export function normalizeMaterielItems(items: MaterielItem[]): MaterielItem[] {
  if (items.length > MAX_MATERIEL_ITEMS) {
    throw new PricePatchError(`Une fiche peut avoir au plus ${MAX_MATERIEL_ITEMS} points.`);
  }
  return items.map((item) => {
    const name = item.name.trim();
    const detail = item.detail.trim();
    if (!name) throw new PricePatchError("Chaque point de la fiche doit avoir un intitulé.");
    if (name.length > MAX_MATERIEL_ITEM_NAME) throw new PricePatchError("L'intitulé d'un point est trop long.");
    if (detail.length > MAX_MATERIEL_ITEM_DETAIL) throw new PricePatchError("La précision d'un point est trop longue.");
    return { name, detail };
  });
}

function cleanMaterielOverride(value: unknown): MaterielOverride | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const base = cleanOverride(value);
  const items = cleanMaterielItems(record.items);
  if (!base && items === undefined) return null;
  return {
    ...(base ?? {}),
    ...(items !== undefined ? { items } : {}),
  };
}

/** Montant « 150 » ou « 150,00 », ou un libellé fermé. Chaîne vide si aucun prix. */
export function normalizeMaterielPrice(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (isPriceLabel(value)) return value;
  const amount = parseBelgianAmount(value);
  if (amount == null) throw new PricePatchError("Écrivez un prix comme 150 ou 150,00.");
  return amount.toFixed(2);
}

export function formatMaterielPrice(price: string): string {
  if (!price) return "";
  if (isPriceLabel(price)) return price;
  const amount = Number(price);
  if (!Number.isFinite(amount)) return price;
  return `${formatEUR(amount)} HTVA`;
}

function cleanGroup(value: unknown, allowed?: Set<string>): Record<string, CopyOverride> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const group: Record<string, CopyOverride> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (allowed && !allowed.has(id)) continue;
    if (!/^[a-z0-9-]{2,80}$/.test(id)) continue;
    const override = cleanOverride(raw);
    if (override) group[id] = override;
  }
  return Object.keys(group).length > 0 ? group : undefined;
}

function cleanTextField(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  if (!text || text.length > max) return undefined;
  return text;
}

function cleanMaterielPage(value: unknown): Partial<MaterielPageCopy> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const page: Partial<MaterielPageCopy> = {};
  const introTitle = cleanTextField(record.introTitle, 180);
  const introText = cleanTextField(record.introText, 1200);
  const ctaEyebrow = cleanTextField(record.ctaEyebrow, 80);
  const ctaTitle = cleanTextField(record.ctaTitle, 180);
  const ctaText = cleanTextField(record.ctaText, 1200);
  if (introTitle) page.introTitle = introTitle;
  if (introText) page.introText = introText;
  if (ctaEyebrow) page.ctaEyebrow = ctaEyebrow;
  if (ctaTitle) page.ctaTitle = ctaTitle;
  if (ctaText) page.ctaText = ctaText;
  return Object.keys(page).length > 0 ? page : undefined;
}

function cleanPosePage(value: unknown): Partial<PosePageCopy> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const page: Partial<PosePageCopy> = {};
  const heroTitle = cleanTextField(record.heroTitle, 180);
  const heroText = cleanTextField(record.heroText, 1200);
  const galleryTitle = cleanTextField(record.galleryTitle, 180);
  const galleryText = cleanTextField(record.galleryText, 1200);
  if (heroTitle) page.heroTitle = heroTitle;
  if (heroText) page.heroText = heroText;
  if (galleryTitle) page.galleryTitle = galleryTitle;
  if (galleryText) page.galleryText = galleryText;
  return Object.keys(page).length > 0 ? page : undefined;
}

function cleanMaterielGroups(value: unknown): Record<string, MaterielGroupOverride> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const known = new Map(MATERIEL_GROUPS.map((group) => [group.id, group]));
  const groups: Record<string, MaterielGroupOverride> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    const base = known.get(id);
    if (!base || !raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const override: MaterielGroupOverride = {};
    const title = cleanTextField(record.title, 180);
    if (title) override.title = title;
    if (record.subsections && typeof record.subsections === "object") {
      const allowed = new Set(base.subsections.map((item) => item.id));
      const subsections: Record<string, { title?: string; text?: string }> = {};
      for (const [subId, subRaw] of Object.entries(record.subsections as Record<string, unknown>)) {
        if (!allowed.has(subId) || !subRaw || typeof subRaw !== "object") continue;
        const sub = subRaw as Record<string, unknown>;
        const subTitle = cleanTextField(sub.title, 180);
        const subText = cleanTextField(sub.text, 1200);
        if (!subTitle && !subText) continue;
        subsections[subId] = {
          ...(subTitle ? { title: subTitle } : {}),
          ...(subText ? { text: subText } : {}),
        };
      }
      if (Object.keys(subsections).length > 0) override.subsections = subsections;
    }
    if (override.title || override.subsections) groups[id] = override;
  }
  return Object.keys(groups).length > 0 ? groups : undefined;
}

function mergeMaterielPage(override?: Partial<MaterielPageCopy>): MaterielPageCopy {
  return {
    introTitle: override?.introTitle || MATERIEL_PAGE.introTitle,
    introText: override?.introText || MATERIEL_PAGE.introText,
    ctaEyebrow: override?.ctaEyebrow || MATERIEL_PAGE.ctaEyebrow,
    ctaTitle: override?.ctaTitle || MATERIEL_PAGE.ctaTitle,
    ctaText: override?.ctaText || MATERIEL_PAGE.ctaText,
  };
}

function mergePosePage(override?: Partial<PosePageCopy>): PosePageCopy {
  return {
    heroTitle: override?.heroTitle || POSE_PAGE.heroTitle,
    heroText: override?.heroText || POSE_PAGE.heroText,
    galleryTitle: override?.galleryTitle || POSE_PAGE.galleryTitle,
    galleryText: override?.galleryText || POSE_PAGE.galleryText,
  };
}

function mergeMaterielGroups(overrides?: Record<string, MaterielGroupOverride>): MaterielGroup[] {
  return MATERIEL_GROUPS.map((group) => {
    const override = overrides?.[group.id];
    return {
      ...group,
      title: override?.title || group.title,
      subsections: group.subsections.map((subsection) => ({
        id: subsection.id,
        title: override?.subsections?.[subsection.id]?.title || subsection.title,
        text: override?.subsections?.[subsection.id]?.text || subsection.text,
      })),
    };
  });
}

function cleanMaterielGroup(value: unknown, allowed?: Set<string>): Record<string, MaterielOverride> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const group: Record<string, MaterielOverride> = {};
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    if (allowed && !allowed.has(id)) continue;
    if (!/^[a-z0-9-]{2,80}$/.test(id)) continue;
    const override = cleanMaterielOverride(raw);
    if (override) group[id] = override;
  }
  return Object.keys(group).length > 0 ? group : undefined;
}

function cleanHidden(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids = value.filter((id): id is string => typeof id === "string" && KNOWN.materiel.has(id));
  return ids.length > 0 ? [...new Set(ids)] : undefined;
}

function cleanExtra(value: unknown): MaterielExtra[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const extras: MaterielExtra[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const record = raw as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const title = typeof record.title === "string" ? record.title.trim() : "";
    const text = typeof record.text === "string" ? record.text.trim() : "";
    if (!/^materiel-[a-z0-9-]{2,60}$/.test(id) || !title || title.length > 180 || !text || text.length > 1200) {
      continue;
    }
    let price = "";
    if (typeof record.price === "string") {
      try {
        price = normalizeMaterielPrice(record.price);
      } catch {
        price = "";
      }
    }
    const items = cleanMaterielItems(record.items);
    extras.push({
      id,
      title,
      text,
      ...(price ? { price } : {}),
      ...(items && items.length > 0 ? { items } : {}),
    });
  }
  return extras.length > 0 ? extras.slice(0, 20) : undefined;
}

function cleanOrder(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (typeof raw !== "string" || !/^[a-z0-9-]{2,80}$/.test(raw) || seen.has(raw)) continue;
    seen.add(raw);
    ids.push(raw);
  }
  return ids.length > 0 ? ids.slice(0, 40) : undefined;
}

function applyCopyOrder(items: CopyItem[], order?: string[]): CopyItem[] {
  if (!order || order.length === 0) return items;
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered: CopyItem[] = [];
  const placed = new Set<string>();
  for (const id of order) {
    const item = byId.get(id);
    if (!item || placed.has(id)) continue;
    ordered.push(item);
    placed.add(id);
  }
  for (const item of items) {
    if (!placed.has(item.id)) ordered.push(item);
  }
  return ordered;
}

export function parsePageCopy(raw: unknown): PageCopyFile {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const file: PageCopyFile = {};
  const poseProjects = cleanGroup(source.poseProjects, KNOWN.poseProjects);
  const poseActivities = cleanGroup(source.poseActivities, KNOWN.poseActivities);
  const poseFences = cleanGroup(source.poseFences);
  const posePage = cleanPosePage(source.posePage);
  const materiel = cleanMaterielGroup(source.materiel, KNOWN.materiel);
  const materielHidden = cleanHidden(source.materielHidden);
  const materielExtra = cleanExtra(source.materielExtra);
  const materielPage = cleanMaterielPage(source.materielPage);
  const materielGroups = cleanMaterielGroups(source.materielGroups);
  const materielOrder = cleanOrder(source.materielOrder);
  const poseProjectsOrder = cleanOrder(source.poseProjectsOrder);
  const poseActivitiesOrder = cleanOrder(source.poseActivitiesOrder);
  if (poseProjects) file.poseProjects = poseProjects;
  if (poseActivities) file.poseActivities = poseActivities;
  if (poseFences) file.poseFences = poseFences;
  if (posePage) file.posePage = posePage;
  if (materiel) file.materiel = materiel;
  if (materielHidden) file.materielHidden = materielHidden;
  if (materielExtra) file.materielExtra = materielExtra;
  if (materielPage) file.materielPage = materielPage;
  if (materielGroups) file.materielGroups = materielGroups;
  if (materielOrder) file.materielOrder = materielOrder;
  if (poseProjectsOrder) file.poseProjectsOrder = poseProjectsOrder;
  if (poseActivitiesOrder) file.poseActivitiesOrder = poseActivitiesOrder;
  const poseJourney = parsePoseJourney(source.poseJourney);
  if (Object.keys(poseJourney).length > 0) file.poseJourney = poseJourney;
  const pdfDocuments = parsePdfDocuments(source.pdfDocuments);
  if (Object.keys(pdfDocuments).length > 0) file.pdfDocuments = pdfDocuments;
  return file;
}

export function readPageCopy(): PageCopyFile {
  return parsePageCopy(pagesData);
}

function merge(items: CopyItem[], overrides?: Record<string, CopyOverride>): CopyItem[] {
  return items.map((item) => {
    const override = overrides?.[item.id];
    return {
      id: item.id,
      title: override?.title || item.title,
      text: override?.text || item.text,
    };
  });
}

export function getPoseProjects(): CopyItem[] {
  const file = readPageCopy();
  return applyCopyOrder(merge(POSE_PROJECTS, file.poseProjects), file.poseProjectsOrder);
}

export function getPoseActivities(): CopyItem[] {
  const file = readPageCopy();
  return applyCopyOrder(merge(POSE_ACTIVITIES, file.poseActivities), file.poseActivitiesOrder);
}

function machineFromBase(base: CopyItem, override?: MaterielOverride): MaterielMachine {
  return {
    id: base.id,
    title: override?.title || base.title,
    text: override?.text || base.text,
    price: override?.price || "",
    items: Array.isArray(override?.items) ? override.items.map((item) => ({ ...item })) : defaultMaterielItems(base.id),
    builtin: true,
  };
}

export function splitMateriel(file: PageCopyFile): { materiel: MaterielMachine[]; materielHidden: MaterielMachine[] } {
  const hidden = new Set(file.materielHidden ?? []);
  const builtins = MATERIEL_MACHINES.map((base) => machineFromBase(base, file.materiel?.[base.id]));
  const extras = (file.materielExtra ?? []).map((extra) => ({
    id: extra.id,
    title: extra.title,
    text: extra.text,
    price: extra.price || "",
    items: (extra.items ?? []).map((item) => ({ ...item })),
    builtin: false,
  }));
  const visible = [...builtins.filter((machine) => !hidden.has(machine.id)), ...extras];
  const byId = new Map(visible.map((machine) => [machine.id, machine]));
  const ordered: MaterielMachine[] = [];
  const placed = new Set<string>();
  for (const id of file.materielOrder ?? []) {
    const machine = byId.get(id);
    if (!machine || placed.has(id)) continue;
    ordered.push(machine);
    placed.add(id);
  }
  for (const machine of visible) {
    if (!placed.has(machine.id)) ordered.push(machine);
  }
  return {
    materiel: ordered,
    materielHidden: builtins.filter((machine) => hidden.has(machine.id)),
  };
}

export function getMaterielMachines(): MaterielMachine[] {
  return splitMateriel(readPageCopy()).materiel;
}

export function getMaterielPage(): MaterielPageCopy {
  return mergeMaterielPage(readPageCopy().materielPage);
}

export function getMaterielGroups(): MaterielGroup[] {
  return mergeMaterielGroups(readPageCopy().materielGroups);
}

export function getPosePage(): PosePageCopy {
  return mergePosePage(readPageCopy().posePage);
}

export function pageCopyModel(file: PageCopyFile, fences: CopyItem[]): PageCopyModel {
  return {
    poseProjects: applyCopyOrder(merge(POSE_PROJECTS, file.poseProjects), file.poseProjectsOrder),
    poseActivities: applyCopyOrder(merge(POSE_ACTIVITIES, file.poseActivities), file.poseActivitiesOrder),
    poseFences: merge(fences, file.poseFences),
    posePage: mergePosePage(file.posePage),
    ...splitMateriel(file),
    materielPage: mergeMaterielPage(file.materielPage),
    materielGroups: mergeMaterielGroups(file.materielGroups),
    poseJourney: poseJourneyModel(file.poseJourney),
    pdfDocuments: pdfDocumentsModel(file.pdfDocuments),
  };
}

export function buildPageCopyModel(fences: CopyItem[]): PageCopyModel {
  return pageCopyModel(readPageCopy(), fences);
}

export function applyFenceCopy(id: string, label: string, helper: string): { label: string; helper: string } {
  const override = readPageCopy().poseFences?.[id];
  return {
    label: override?.title || label,
    helper: override?.text || helper,
  };
}

function diffGroup(current: CopyItem[], defaults: CopyItem[]): Record<string, CopyOverride> | undefined {
  const group: Record<string, CopyOverride> = {};
  for (const item of current) {
    const base = defaults.find((entry) => entry.id === item.id);
    if (!base) throw new PricePatchError("Élément inconnu.");
    const title = item.title.trim();
    const text = item.text.trim();
    if (!title || title.length > 180) throw new PricePatchError("La dénomination est invalide.");
    if (!text || text.length > 1200) throw new PricePatchError("La description est invalide.");
    if (title === base.title && text === base.text) continue;
    group[item.id] = {
      ...(title !== base.title ? { title } : {}),
      ...(text !== base.text ? { text } : {}),
    };
  }
  return Object.keys(group).length > 0 ? group : undefined;
}

function sameIds(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

function requireText(value: string, max: number, message: string): string {
  const text = value.trim();
  if (!text || text.length > max) throw new PricePatchError(message);
  return text;
}

function diffMaterielPage(page: MaterielPageCopy): Partial<MaterielPageCopy> | undefined {
  const next: Partial<MaterielPageCopy> = {};
  const introTitle = requireText(page.introTitle, 180, "Le titre de la page Matériel est invalide.");
  const introText = requireText(page.introText, 1200, "Le texte d'introduction Matériel est invalide.");
  const ctaEyebrow = requireText(page.ctaEyebrow, 80, "Le bandeau du bas de la page Matériel est invalide.");
  const ctaTitle = requireText(page.ctaTitle, 180, "Le titre du bas de la page Matériel est invalide.");
  const ctaText = requireText(page.ctaText, 1200, "Le texte du bas de la page Matériel est invalide.");
  if (introTitle !== MATERIEL_PAGE.introTitle) next.introTitle = introTitle;
  if (introText !== MATERIEL_PAGE.introText) next.introText = introText;
  if (ctaEyebrow !== MATERIEL_PAGE.ctaEyebrow) next.ctaEyebrow = ctaEyebrow;
  if (ctaTitle !== MATERIEL_PAGE.ctaTitle) next.ctaTitle = ctaTitle;
  if (ctaText !== MATERIEL_PAGE.ctaText) next.ctaText = ctaText;
  return Object.keys(next).length > 0 ? next : undefined;
}

function diffPosePage(page: PosePageCopy): Partial<PosePageCopy> | undefined {
  const next: Partial<PosePageCopy> = {};
  const heroTitle = requireText(page.heroTitle, 180, "Le titre de la page Pose est invalide.");
  const heroText = requireText(page.heroText, 1200, "Le texte d'introduction Pose est invalide.");
  const galleryTitle = requireText(page.galleryTitle, 180, "Le titre de la galerie Pose est invalide.");
  const galleryText = requireText(page.galleryText, 1200, "Le texte de la galerie Pose est invalide.");
  if (heroTitle !== POSE_PAGE.heroTitle) next.heroTitle = heroTitle;
  if (heroText !== POSE_PAGE.heroText) next.heroText = heroText;
  if (galleryTitle !== POSE_PAGE.galleryTitle) next.galleryTitle = galleryTitle;
  if (galleryText !== POSE_PAGE.galleryText) next.galleryText = galleryText;
  return Object.keys(next).length > 0 ? next : undefined;
}

function diffMaterielGroups(groups: MaterielGroup[]): Record<string, MaterielGroupOverride> | undefined {
  const saved: Record<string, MaterielGroupOverride> = {};
  for (const group of groups) {
    const base = MATERIEL_GROUPS.find((item) => item.id === group.id);
    if (!base) throw new PricePatchError("Élément inconnu.");
    const title = requireText(group.title, 180, "Le titre d'un groupe Matériel est invalide.");
    const override: MaterielGroupOverride = {};
    if (title !== base.title) override.title = title;
    const subsections: Record<string, { title?: string; text?: string }> = {};
    for (const subsection of group.subsections) {
      const baseSub = base.subsections.find((item) => item.id === subsection.id);
      if (!baseSub) throw new PricePatchError("Élément inconnu.");
      const subTitle = requireText(subsection.title, 180, "Le titre d'une sous-fiche Matériel est invalide.");
      const subText = requireText(subsection.text, 1200, "La description d'une sous-fiche Matériel est invalide.");
      if (subTitle === baseSub.title && subText === baseSub.text) continue;
      subsections[subsection.id] = {
        ...(subTitle !== baseSub.title ? { title: subTitle } : {}),
        ...(subText !== baseSub.text ? { text: subText } : {}),
      };
    }
    if (Object.keys(subsections).length > 0) override.subsections = subsections;
    if (override.title || override.subsections) saved[group.id] = override;
  }
  return Object.keys(saved).length > 0 ? saved : undefined;
}

function diffMateriel(
  model: PageCopyModel,
): Pick<PageCopyFile, "materiel" | "materielHidden" | "materielExtra" | "materielOrder"> {
  const file: Pick<PageCopyFile, "materiel" | "materielHidden" | "materielExtra" | "materielOrder"> = {};
  const overrides: Record<string, MaterielOverride> = {};
  const builtins = [
    ...model.materiel.filter((machine) => machine.builtin),
    ...model.materielHidden,
  ];
  for (const machine of builtins) {
    const base = MATERIEL_MACHINES.find((item) => item.id === machine.id);
    if (!base) throw new PricePatchError("Élément inconnu.");
    const title = machine.title.trim();
    const text = machine.text.trim();
    const price = normalizeMaterielPrice(machine.price);
    const items = normalizeMaterielItems(machine.items ?? []);
    if (!title || title.length > 180) throw new PricePatchError("La dénomination est invalide.");
    if (!text || text.length > 1200) throw new PricePatchError("La description est invalide.");
    const override: MaterielOverride = {
      ...(title !== base.title ? { title } : {}),
      ...(text !== base.text ? { text } : {}),
      ...(price ? { price } : {}),
      ...(!sameMaterielItems(items, defaultMaterielItems(machine.id)) ? { items } : {}),
    };
    if (Object.keys(override).length > 0) overrides[machine.id] = override;
  }
  const extras: MaterielExtra[] = [];
  for (const machine of model.materiel.filter((item) => !item.builtin)) {
    const title = machine.title.trim();
    const text = machine.text.trim();
    const price = normalizeMaterielPrice(machine.price);
    const items = normalizeMaterielItems(machine.items ?? []);
    if (!/^materiel-[a-z0-9-]{2,60}$/.test(machine.id)) throw new PricePatchError("Élément inconnu.");
    if (!title || title.length > 180) throw new PricePatchError("La dénomination est invalide.");
    if (!text || text.length > 1200) throw new PricePatchError("La description est invalide.");
    extras.push({
      id: machine.id,
      title,
      text,
      ...(price ? { price } : {}),
      ...(items.length > 0 ? { items } : {}),
    });
  }
  const hidden = model.materielHidden.map((machine) => machine.id).filter((id) => KNOWN.materiel.has(id));
  if (Object.keys(overrides).length > 0) file.materiel = overrides;
  if (hidden.length > 0) file.materielHidden = hidden;
  if (extras.length > 0) file.materielExtra = extras;
  const hiddenIds = new Set(hidden);
  const defaultOrder = [
    ...MATERIEL_MACHINES.map((machine) => machine.id).filter((id) => !hiddenIds.has(id)),
    ...extras.map((machine) => machine.id),
  ];
  const visibleOrder = model.materiel.map((machine) => machine.id);
  if (!sameIds(visibleOrder, defaultOrder)) file.materielOrder = visibleOrder;
  return file;
}

/** Ne garde que les textes réellement différents du site d'origine. */
export function toPageCopyFile(model: PageCopyModel, fences: CopyItem[]): PageCopyFile {
  const file: PageCopyFile = {};
  const poseProjects = diffGroup(model.poseProjects, POSE_PROJECTS);
  const poseActivities = diffGroup(model.poseActivities, POSE_ACTIVITIES);
  const poseFences = diffGroup(model.poseFences, fences);
  if (poseProjects) file.poseProjects = poseProjects;
  if (poseActivities) file.poseActivities = poseActivities;
  if (poseFences) file.poseFences = poseFences;
  const posePage = diffPosePage(model.posePage);
  if (posePage) file.posePage = posePage;
  const materielPage = diffMaterielPage(model.materielPage);
  if (materielPage) file.materielPage = materielPage;
  const materielGroups = diffMaterielGroups(model.materielGroups);
  if (materielGroups) file.materielGroups = materielGroups;
  const poseProjectsOrder = model.poseProjects.map((item) => item.id);
  const poseActivitiesOrder = model.poseActivities.map((item) => item.id);
  if (!sameIds(poseProjectsOrder, POSE_PROJECTS.map((item) => item.id))) file.poseProjectsOrder = poseProjectsOrder;
  if (!sameIds(poseActivitiesOrder, POSE_ACTIVITIES.map((item) => item.id))) file.poseActivitiesOrder = poseActivitiesOrder;
  const poseJourney = model.poseJourney ? toPoseJourneyFile(model.poseJourney) : {};
  if (Object.keys(poseJourney).length > 0) file.poseJourney = poseJourney;
  const pdfDocuments = model.pdfDocuments ? toPdfDocumentsFile(model.pdfDocuments) : {};
  if (Object.keys(pdfDocuments).length > 0) file.pdfDocuments = pdfDocuments;
  return { ...file, ...diffMateriel(model) };
}

export function serializePageCopy(file: PageCopyFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}
