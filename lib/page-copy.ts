import pagesData from "@/data/pages.json";
import { PricePatchError } from "@/lib/admin/prices";

/** Un texte modifiable : dénomination + description. */
export interface CopyItem {
  id: string;
  title: string;
  text: string;
}

export interface PageCopyModel {
  poseProjects: CopyItem[];
  poseActivities: CopyItem[];
  poseFences: CopyItem[];
  materiel: CopyItem[];
}

interface CopyOverride {
  title?: string;
  text?: string;
}

export interface PageCopyFile {
  poseProjects?: Record<string, CopyOverride>;
  poseActivities?: Record<string, CopyOverride>;
  poseFences?: Record<string, CopyOverride>;
  materiel?: Record<string, CopyOverride>;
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
  if (!title && !text) return null;
  return {
    ...(title ? { title } : {}),
    ...(text ? { text } : {}),
  };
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

export function parsePageCopy(raw: unknown): PageCopyFile {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const file: PageCopyFile = {};
  const poseProjects = cleanGroup(source.poseProjects, KNOWN.poseProjects);
  const poseActivities = cleanGroup(source.poseActivities, KNOWN.poseActivities);
  const poseFences = cleanGroup(source.poseFences);
  const materiel = cleanGroup(source.materiel, KNOWN.materiel);
  if (poseProjects) file.poseProjects = poseProjects;
  if (poseActivities) file.poseActivities = poseActivities;
  if (poseFences) file.poseFences = poseFences;
  if (materiel) file.materiel = materiel;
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
  return merge(POSE_PROJECTS, readPageCopy().poseProjects);
}

export function getPoseActivities(): CopyItem[] {
  return merge(POSE_ACTIVITIES, readPageCopy().poseActivities);
}

export function getMaterielMachines(): CopyItem[] {
  return merge(MATERIEL_MACHINES, readPageCopy().materiel);
}

export function pageCopyModel(file: PageCopyFile, fences: CopyItem[]): PageCopyModel {
  return {
    poseProjects: merge(POSE_PROJECTS, file.poseProjects),
    poseActivities: merge(POSE_ACTIVITIES, file.poseActivities),
    poseFences: merge(fences, file.poseFences),
    materiel: merge(MATERIEL_MACHINES, file.materiel),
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

/** Ne garde que les textes réellement différents du site d'origine. */
export function toPageCopyFile(model: PageCopyModel, fences: CopyItem[]): PageCopyFile {
  const file: PageCopyFile = {};
  const poseProjects = diffGroup(model.poseProjects, POSE_PROJECTS);
  const poseActivities = diffGroup(model.poseActivities, POSE_ACTIVITIES);
  const poseFences = diffGroup(model.poseFences, fences);
  const materiel = diffGroup(model.materiel, MATERIEL_MACHINES);
  if (poseProjects) file.poseProjects = poseProjects;
  if (poseActivities) file.poseActivities = poseActivities;
  if (poseFences) file.poseFences = poseFences;
  if (materiel) file.materiel = materiel;
  return file;
}

export function serializePageCopy(file: PageCopyFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}
