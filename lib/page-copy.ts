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

/** Une fiche de la page Matériel. `price` vide : aucun prix affiché. */
export interface MaterielMachine {
  id: string;
  title: string;
  text: string;
  price: string;
  builtin: boolean;
}

export interface PageCopyModel {
  poseProjects: CopyItem[];
  poseActivities: CopyItem[];
  poseFences: CopyItem[];
  materiel: MaterielMachine[];
  materielHidden: MaterielMachine[];
  poseJourney: PoseJourneyModel;
  pdfDocuments: PdfDocumentsModel;
}

interface CopyOverride {
  title?: string;
  text?: string;
  price?: string;
}

export interface MaterielExtra {
  id: string;
  title: string;
  text: string;
  price?: string;
}

export interface PageCopyFile {
  poseProjects?: Record<string, CopyOverride>;
  poseActivities?: Record<string, CopyOverride>;
  poseFences?: Record<string, CopyOverride>;
  materiel?: Record<string, CopyOverride>;
  materielHidden?: string[];
  materielExtra?: MaterielExtra[];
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
    extras.push({ id, title, text, ...(price ? { price } : {}) });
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
  const materiel = cleanGroup(source.materiel, KNOWN.materiel);
  const materielHidden = cleanHidden(source.materielHidden);
  const materielExtra = cleanExtra(source.materielExtra);
  const materielOrder = cleanOrder(source.materielOrder);
  const poseProjectsOrder = cleanOrder(source.poseProjectsOrder);
  const poseActivitiesOrder = cleanOrder(source.poseActivitiesOrder);
  if (poseProjects) file.poseProjects = poseProjects;
  if (poseActivities) file.poseActivities = poseActivities;
  if (poseFences) file.poseFences = poseFences;
  if (materiel) file.materiel = materiel;
  if (materielHidden) file.materielHidden = materielHidden;
  if (materielExtra) file.materielExtra = materielExtra;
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

function machineFromBase(base: CopyItem, override?: CopyOverride): MaterielMachine {
  return {
    id: base.id,
    title: override?.title || base.title,
    text: override?.text || base.text,
    price: override?.price || "",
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

export function pageCopyModel(file: PageCopyFile, fences: CopyItem[]): PageCopyModel {
  return {
    poseProjects: applyCopyOrder(merge(POSE_PROJECTS, file.poseProjects), file.poseProjectsOrder),
    poseActivities: applyCopyOrder(merge(POSE_ACTIVITIES, file.poseActivities), file.poseActivitiesOrder),
    poseFences: merge(fences, file.poseFences),
    ...splitMateriel(file),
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

function diffMateriel(
  model: PageCopyModel,
): Pick<PageCopyFile, "materiel" | "materielHidden" | "materielExtra" | "materielOrder"> {
  const file: Pick<PageCopyFile, "materiel" | "materielHidden" | "materielExtra" | "materielOrder"> = {};
  const overrides: Record<string, CopyOverride> = {};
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
    if (!title || title.length > 180) throw new PricePatchError("La dénomination est invalide.");
    if (!text || text.length > 1200) throw new PricePatchError("La description est invalide.");
    const override: CopyOverride = {
      ...(title !== base.title ? { title } : {}),
      ...(text !== base.text ? { text } : {}),
      ...(price ? { price } : {}),
    };
    if (Object.keys(override).length > 0) overrides[machine.id] = override;
  }
  const extras: MaterielExtra[] = [];
  for (const machine of model.materiel.filter((item) => !item.builtin)) {
    const title = machine.title.trim();
    const text = machine.text.trim();
    const price = normalizeMaterielPrice(machine.price);
    if (!/^materiel-[a-z0-9-]{2,60}$/.test(machine.id)) throw new PricePatchError("Élément inconnu.");
    if (!title || title.length > 180) throw new PricePatchError("La dénomination est invalide.");
    if (!text || text.length > 1200) throw new PricePatchError("La description est invalide.");
    extras.push({ id: machine.id, title, text, ...(price ? { price } : {}) });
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
