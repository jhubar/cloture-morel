import pagesData from "@/data/pages.json";
import { PricePatchError } from "@/lib/admin/prices";

export type PoseMeasure = "linear" | "quantity";

export interface PoseOption {
  value: string;
  label: string;
  builtin: boolean;
}

export interface PoseQuestion {
  id: string;
  legend: string;
  helper: string;
  options: PoseOption[];
}

export interface PoseGoal {
  id: string;
  label: string;
  helper: string;
  needsAnimal: boolean;
  builtin: boolean;
  fenceTypeIds: string[];
  reason: string;
  usageHint: string;
}

export interface PoseAnimal {
  id: string;
  label: string;
  builtin: boolean;
  fenceTypeIds: string[];
  reason: string;
  usageHint: string;
}

export interface PoseFence {
  id: string;
  label: string;
  helper: string;
  forWhom: string;
  materials: string;
  measureKind: PoseMeasure;
  asksHeight: boolean;
  advisory: boolean;
  builtin: boolean;
  image: string | null;
}

export interface PoseStep {
  id: string;
  label: string;
  intro: string;
}

export interface PoseJourneyModel {
  steps: PoseStep[];
  goals: PoseGoal[];
  hiddenGoals: PoseGoal[];
  animals: PoseAnimal[];
  hiddenAnimals: PoseAnimal[];
  fences: PoseFence[];
  hiddenFences: PoseFence[];
  questions: PoseQuestion[];
  photoIntro: string;
  aerialTitle: string;
  aerialText: string;
  terrainTitle: string;
  terrainText: string;
  timingOptions: string[];
  contactIntro: string;
}

export interface PoseJourneyFile {
  steps?: Record<string, { label?: string; intro?: string }>;
  goals?: Record<string, { label?: string; helper?: string; fenceTypeIds?: string[]; reason?: string; usageHint?: string }>;
  hiddenGoalIds?: string[];
  extraGoals?: Omit<PoseGoal, "builtin">[];
  animals?: Record<string, { label?: string; fenceTypeIds?: string[]; reason?: string; usageHint?: string }>;
  hiddenAnimalIds?: string[];
  extraAnimals?: Omit<PoseAnimal, "builtin">[];
  fences?: Record<string, { label?: string; helper?: string; forWhom?: string; materials?: string; measureKind?: PoseMeasure; asksHeight?: boolean }>;
  hiddenFenceIds?: string[];
  extraFences?: Omit<PoseFence, "builtin" | "advisory" | "image">[];
  questions?: Record<
    string,
    {
      legend?: string;
      helper?: string;
      options?: Record<string, string>;
      hiddenOptions?: string[];
      extraOptions?: { value: string; label: string }[];
      optionOrder?: string[];
    }
  >;
  goalOrder?: string[];
  animalOrder?: string[];
  fenceOrder?: string[];
  questionOrder?: string[];
  photoIntro?: string;
  aerialTitle?: string;
  aerialText?: string;
  terrainTitle?: string;
  terrainText?: string;
  timingOptions?: string[];
  contactIntro?: string;
}

const REAL = "/images/site/realisations-de-clotures-par-clotures-et-travaux-morel-photos-a-fournir";
const MAT = "/images/site/photos-materiaux";

const FENCE_DEFAULTS: PoseFence[] = [
  { id: "grillage", label: "Grillage agricole & forestier", helper: "Bovins, ovins, caprins, équidés, prairies et pistes.", forWhom: "Délimiter une prairie, un pré ou un bois, garder vos animaux.", materials: "", measureKind: "linear", asksHeight: true, advisory: false, builtin: true, image: `${REAL}/1.webp` },
  { id: "anti-gibier", label: "Anti-gibier", helper: "Sangliers, cervidés, loups, parcs animaliers.", forWhom: "Protéger des cultures ou une propriété du gros gibier.", materials: "", measureKind: "linear", asksHeight: true, advisory: false, builtin: true, image: `${MAT}/grillage-et-barbele/grillage-a-mailles-progressives/produit/1.webp` },
  { id: "equestre", label: "Clôture équestre en bois", helper: "Post and rail robinier, Nobifix ou bois exotique.", forWhom: "Un paddock ou un pré à chevaux, esthétique et solide.", materials: "", measureKind: "linear", asksHeight: false, advisory: false, builtin: true, image: `${REAL}/9.webp` },
  { id: "electrique", label: "Clôture électrique", helper: "Adaptée à vos animaux et à votre terrain.", forWhom: "Contenir vos animaux avec un fil ou ruban électrifié.", materials: "", measureKind: "linear", asksHeight: false, advisory: false, builtin: true, image: `${REAL}/30.webp` },
  { id: "ganivelles-barbeles", label: "Ganivelles & fils barbelés", helper: "Ganivelles, échalas et fils barbelés.", forWhom: "Un décor naturel en châtaignier ou une clôture agricole simple.", materials: "", measureKind: "linear", asksHeight: false, advisory: false, builtin: true, image: `${MAT}/ganivelles/ganivelles/produit/1.webp` },
  { id: "brise-vue", label: "Brise-vue naturel", helper: "Brande de bruyère 100 % opaque.", forWhom: "Vous cacher du vis-à-vis avec un brise-vue naturel et opaque.", materials: "", measureKind: "linear", asksHeight: false, advisory: false, builtin: true, image: `${MAT}/brise-vue-naturels/brandes-de-bruyeres/1.webp` },
  { id: "barrieres", label: "Barrières & portails", helper: "Barrières anglaises, galvanisées, portillons, passages canadiens.", forWhom: "Un accès : portail, portillon, barrière ou passage canadien.", materials: "", measureKind: "quantity", asksHeight: false, advisory: false, builtin: true, image: `${MAT}/barrieres-galvanisees/7-tubes-fixes/1.webp` },
  { id: "je-ne-sais-pas", label: "Je ne sais pas encore", helper: "Décrivez votre besoin, Nicolas vous conseille la solution adaptée.", forWhom: "Vous connaissez la longueur mais pas la solution ? On vous guide.", materials: "", measureKind: "linear", asksHeight: false, advisory: true, builtin: true, image: null },
];

const GOAL_DEFAULTS: PoseGoal[] = [
  { id: "animaux", label: "Garder / contenir des animaux", helper: "Chevaux, bovins, moutons, volailles…", needsAnimal: true, builtin: true, fenceTypeIds: [], reason: "", usageHint: "" },
  { id: "gibier", label: "Me protéger du gibier sauvage", helper: "Sangliers, cervidés, loups, parcs animaliers.", needsAnimal: false, builtin: true, fenceTypeIds: ["anti-gibier"], reason: "Contre le gibier (sangliers, cervidés…), un grillage anti-gibier haute résistance est indispensable.", usageHint: "Protection contre le gibier sauvage" },
  { id: "delimiter", label: "Délimiter un terrain", helper: "Prairie, bois, parcelle, chemin.", needsAnimal: false, builtin: true, fenceTypeIds: ["grillage", "ganivelles-barbeles"], reason: "Pour délimiter simplement une parcelle, un grillage agricole ou des ganivelles / fils barbelés font parfaitement l'affaire.", usageHint: "Délimiter un terrain" },
  { id: "intimite", label: "Me cacher du vis-à-vis", helper: "Brise-vue naturel et opaque.", needsAnimal: false, builtin: true, fenceTypeIds: ["brise-vue"], reason: "Pour vous protéger des regards, un brise-vue naturel en brande de bruyère est 100 % opaque et esthétique.", usageHint: "Se cacher du vis-à-vis" },
  { id: "acces", label: "Créer un accès", helper: "Portail, portillon, barrière, passage canadien.", needsAnimal: false, builtin: true, fenceTypeIds: ["barrieres"], reason: "Pour un accès, choisissez parmi nos barrières et portails : anglaises, galvanisées, portillons ou passages canadiens.", usageHint: "Créer un accès (portail / barrière)" },
  { id: "autre", label: "Je ne sais pas encore", helper: "On vous guide vers la meilleure solution.", needsAnimal: false, builtin: true, fenceTypeIds: [], reason: "Pas de souci : parcourez les projets ci-dessous ou choisissez « Je ne sais pas encore » — Nicolas vous conseillera la solution adaptée.", usageHint: "" },
];

const ANIMAL_DEFAULTS: PoseAnimal[] = [
  { id: "chevaux", label: "Chevaux, poneys, ânes", builtin: true, fenceTypeIds: ["equestre", "electrique"], reason: "Pour les chevaux, la clôture équestre en bois (post and rail) est la référence : robuste, esthétique et sûre. L'électrique est un bon complément.", usageHint: "Contenir des chevaux / poneys" },
  { id: "bovins", label: "Bovins (vaches)", builtin: true, fenceTypeIds: ["grillage", "electrique"], reason: "Pour les bovins, un grillage agricole solide (éventuellement complété d'un fil électrique) contient efficacement le troupeau.", usageHint: "Contenir des bovins" },
  { id: "ovins", label: "Moutons, chèvres", builtin: true, fenceTypeIds: ["grillage", "electrique"], reason: "Pour les moutons et chèvres, un grillage à mailles adaptées, souvent doublé d'un fil électrique, est la solution idéale.", usageHint: "Contenir des moutons / chèvres" },
  { id: "volailles", label: "Volailles, basse-cour", builtin: true, fenceTypeIds: ["grillage"], reason: "Pour la basse-cour, un grillage à mailles fines et bien tendu protège et contient vos volailles.", usageHint: "Contenir des volailles / basse-cour" },
  { id: "autres", label: "Autres / plusieurs", builtin: true, fenceTypeIds: ["grillage", "equestre"], reason: "Selon vos animaux, un grillage agricole ou une clôture bois convient le mieux. Nicolas affinera avec vous.", usageHint: "Contenir des animaux" },
];

const QUESTION_DEFAULTS: PoseQuestion[] = [
  { id: "hasBarriers", legend: "Y a-t-il des barrières ou portails à intégrer ?", helper: "", options: [{ value: "oui", label: "Oui", builtin: true }, { value: "non", label: "Non", builtin: true }] },
  { id: "siteAccess", legend: "Le chantier est-il facilement accessible ?", helper: "", options: [{ value: "facile", label: "Accès facile", builtin: true }, { value: "difficile", label: "Accès difficile", builtin: true }, { value: "inconnu", label: "Je ne sais pas", builtin: true }] },
  { id: "terrainCleared", legend: "Un couloir dégagé de 5 à 6 m est-il disponible ?", helper: "Nécessaire pour le passage de nos machines et véhicules.", options: [{ value: "oui", label: "Oui", builtin: true }, { value: "non", label: "Non, à préparer", builtin: true }, { value: "partiel", label: "Partiellement", builtin: true }] },
  { id: "slope", legend: "Y a-t-il un dénivelé important ?", helper: "", options: [{ value: "plat", label: "Terrain plat", builtin: true }, { value: "leger", label: "Légère pente", builtin: true }, { value: "important", label: "Dénivelé important", builtin: true }] },
];

const STEP_DEFAULTS: PoseStep[] = [
  { id: "projet", label: "Votre projet", intro: "Commençons par l'essentiel : quel type de clôture souhaitez-vous ? Laissez-vous guider ou choisissez directement." },
  { id: "terrain", label: "Terrain", intro: "Ces quelques précisions nous aident à préparer un devis juste et à organiser le chantier. Répondez au mieux — en cas de doute, choisissez « Je ne sais pas »." },
  { id: "photos", label: "Photos", intro: "Une vue aérienne et des photos du terrain sont indispensables pour établir un devis précis." },
  { id: "contact", label: "Coordonnées", intro: "Vos coordonnées" },
];

const PHOTO_DEFAULTS = {
  photoIntro: "Une vue aérienne et des photos du terrain sont indispensables pour établir un devis précis. Max 6 photos, 15 Mo chacune — compressées automatiquement.",
  aerialTitle: "Vue aérienne",
  aerialText: "Capture depuis Géoportail, Google Earth ou Google Maps, avec le tracé souhaité si possible.",
  terrainTitle: "Photos du terrain",
  terrainText: "Vues du terrain sous plusieurs angles : limites, accès, végétation, dénivelé.",
  timingOptions: ["Dès que possible", "Dans les 3 mois", "Dans les 6 mois", "Pas de date précise"],
  contactIntro: "Vos coordonnées",
};

function cloneModel(): PoseJourneyModel {
  return {
    steps: STEP_DEFAULTS.map((step) => ({ ...step })),
    goals: GOAL_DEFAULTS.map((goal) => ({ ...goal, fenceTypeIds: [...goal.fenceTypeIds] })),
    hiddenGoals: [],
    animals: ANIMAL_DEFAULTS.map((animal) => ({ ...animal, fenceTypeIds: [...animal.fenceTypeIds] })),
    hiddenAnimals: [],
    fences: FENCE_DEFAULTS.map((fence) => ({ ...fence })),
    hiddenFences: [],
    questions: QUESTION_DEFAULTS.map((question) => ({ ...question, options: question.options.map((option) => ({ ...option })) })),
    ...PHOTO_DEFAULTS,
    timingOptions: [...PHOTO_DEFAULTS.timingOptions],
  };
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanLines(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r/g, "").trim().slice(0, max);
}

function idList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && /^[a-z0-9-]{2,80}$/.test(item) && !ids.includes(item)) ids.push(item);
  }
  return ids.slice(0, 12);
}

function orderList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && /^[a-zA-Z0-9-]{2,80}$/.test(item) && !ids.includes(item)) ids.push(item);
  }
  return ids.slice(0, 40);
}

function applyOrder<T>(items: T[], order: string[] | undefined, key: (item: T) => string): T[] {
  if (!order || order.length === 0) return items;
  const byKey = new Map(items.map((item) => [key(item), item]));
  const ordered: T[] = [];
  const placed = new Set<string>();
  for (const id of order) {
    const item = byKey.get(id);
    if (!item || placed.has(id)) continue;
    ordered.push(item);
    placed.add(id);
  }
  for (const item of items) {
    const id = key(item);
    if (!placed.has(id)) ordered.push(item);
  }
  return ordered;
}

function sameIds(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export function parsePoseJourney(raw: unknown): PoseJourneyFile {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const file: PoseJourneyFile = {};
  if (source.steps && typeof source.steps === "object") file.steps = source.steps as PoseJourneyFile["steps"];
  if (source.goals && typeof source.goals === "object") file.goals = source.goals as PoseJourneyFile["goals"];
  if (Array.isArray(source.hiddenGoalIds)) file.hiddenGoalIds = idList(source.hiddenGoalIds);
  if (Array.isArray(source.extraGoals)) file.extraGoals = source.extraGoals as PoseJourneyFile["extraGoals"];
  if (Array.isArray(source.goalOrder)) file.goalOrder = orderList(source.goalOrder);
  if (source.animals && typeof source.animals === "object") file.animals = source.animals as PoseJourneyFile["animals"];
  if (Array.isArray(source.hiddenAnimalIds)) file.hiddenAnimalIds = idList(source.hiddenAnimalIds);
  if (Array.isArray(source.extraAnimals)) file.extraAnimals = source.extraAnimals as PoseJourneyFile["extraAnimals"];
  if (Array.isArray(source.animalOrder)) file.animalOrder = orderList(source.animalOrder);
  if (source.fences && typeof source.fences === "object") file.fences = source.fences as PoseJourneyFile["fences"];
  if (Array.isArray(source.hiddenFenceIds)) file.hiddenFenceIds = idList(source.hiddenFenceIds);
  if (Array.isArray(source.extraFences)) file.extraFences = source.extraFences as PoseJourneyFile["extraFences"];
  if (Array.isArray(source.fenceOrder)) file.fenceOrder = orderList(source.fenceOrder);
  if (source.questions && typeof source.questions === "object") file.questions = source.questions as PoseJourneyFile["questions"];
  if (Array.isArray(source.questionOrder)) file.questionOrder = orderList(source.questionOrder);
  if (typeof source.photoIntro === "string") file.photoIntro = source.photoIntro;
  if (typeof source.aerialTitle === "string") file.aerialTitle = source.aerialTitle;
  if (typeof source.aerialText === "string") file.aerialText = source.aerialText;
  if (typeof source.terrainTitle === "string") file.terrainTitle = source.terrainTitle;
  if (typeof source.terrainText === "string") file.terrainText = source.terrainText;
  if (Array.isArray(source.timingOptions)) {
    file.timingOptions = source.timingOptions.flatMap((item) => (typeof item === "string" && item.trim() ? [item.trim().slice(0, 80)] : [])).slice(0, 8);
  }
  if (typeof source.contactIntro === "string") file.contactIntro = source.contactIntro;
  return file;
}

export function poseJourneyModel(file: PoseJourneyFile = {}): PoseJourneyModel {
  const model = cloneModel();
  for (const step of model.steps) {
    const override = file.steps?.[step.id];
    if (override?.label) step.label = cleanText(override.label, 40) || step.label;
    if (override?.intro) step.intro = cleanLines(override.intro, 400) || step.intro;
  }
  const hiddenGoals = new Set(file.hiddenGoalIds ?? []);
  for (const goal of model.goals) {
    const override = file.goals?.[goal.id];
    if (!override) continue;
    if (override.label) goal.label = cleanText(override.label, 80) || goal.label;
    if (override.helper) goal.helper = cleanText(override.helper, 160) || goal.helper;
    if (override.fenceTypeIds) goal.fenceTypeIds = idList(override.fenceTypeIds);
    if (override.reason != null) goal.reason = cleanLines(override.reason, 400);
    if (override.usageHint != null) goal.usageHint = cleanText(override.usageHint, 160);
  }
  for (const extra of file.extraGoals ?? []) {
    const id = cleanText(extra.id, 80);
    if (!/^pose-goal-[a-z0-9-]{2,60}$/.test(id)) continue;
    model.goals.push({
      id,
      label: cleanText(extra.label, 80),
      helper: cleanText(extra.helper, 160),
      needsAnimal: false,
      builtin: false,
      fenceTypeIds: idList(extra.fenceTypeIds),
      reason: cleanLines(extra.reason, 400),
      usageHint: cleanText(extra.usageHint, 160),
    });
  }
  model.hiddenGoals = model.goals.filter((goal) => hiddenGoals.has(goal.id));
  model.goals = applyOrder(
    model.goals.filter((goal) => !hiddenGoals.has(goal.id)),
    file.goalOrder,
    (goal) => goal.id,
  );

  const hiddenAnimals = new Set(file.hiddenAnimalIds ?? []);
  for (const animal of model.animals) {
    const override = file.animals?.[animal.id];
    if (!override) continue;
    if (override.label) animal.label = cleanText(override.label, 80) || animal.label;
    if (override.fenceTypeIds) animal.fenceTypeIds = idList(override.fenceTypeIds);
    if (override.reason != null) animal.reason = cleanLines(override.reason, 400);
    if (override.usageHint != null) animal.usageHint = cleanText(override.usageHint, 160);
  }
  for (const extra of file.extraAnimals ?? []) {
    const id = cleanText(extra.id, 80);
    if (!/^pose-animal-[a-z0-9-]{2,60}$/.test(id)) continue;
    model.animals.push({
      id,
      label: cleanText(extra.label, 80),
      builtin: false,
      fenceTypeIds: idList(extra.fenceTypeIds),
      reason: cleanLines(extra.reason, 400),
      usageHint: cleanText(extra.usageHint, 160),
    });
  }
  model.hiddenAnimals = model.animals.filter((animal) => hiddenAnimals.has(animal.id));
  model.animals = applyOrder(
    model.animals.filter((animal) => !hiddenAnimals.has(animal.id)),
    file.animalOrder,
    (animal) => animal.id,
  );

  const hiddenFences = new Set(file.hiddenFenceIds ?? []);
  for (const fence of model.fences) {
    const override = file.fences?.[fence.id];
    if (!override) continue;
    if (override.label) fence.label = cleanText(override.label, 80) || fence.label;
    if (override.helper) fence.helper = cleanText(override.helper, 180) || fence.helper;
    if (override.forWhom) fence.forWhom = cleanText(override.forWhom, 180) || fence.forWhom;
    if (override.materials != null) fence.materials = cleanLines(override.materials, 400);
    if (override.measureKind === "quantity" || override.measureKind === "linear") fence.measureKind = override.measureKind;
    if (typeof override.asksHeight === "boolean") fence.asksHeight = override.asksHeight;
  }
  for (const extra of file.extraFences ?? []) {
    const id = cleanText(extra.id, 80);
    if (!/^pose-fence-[a-z0-9-]{2,60}$/.test(id)) continue;
    model.fences.push({
      id,
      label: cleanText(extra.label, 80),
      helper: cleanText(extra.helper, 180),
      forWhom: cleanText(extra.forWhom, 180),
      materials: cleanLines(extra.materials, 400),
      measureKind: extra.measureKind === "quantity" ? "quantity" : "linear",
      asksHeight: extra.asksHeight === true && extra.measureKind !== "quantity",
      advisory: false,
      builtin: false,
      image: null,
    });
  }
  model.hiddenFences = model.fences.filter((fence) => hiddenFences.has(fence.id));
  model.fences = applyOrder(
    model.fences.filter((fence) => !hiddenFences.has(fence.id)),
    file.fenceOrder,
    (fence) => fence.id,
  );

  for (const question of model.questions) {
    const override = file.questions?.[question.id];
    if (!override) continue;
    if (override.legend) question.legend = cleanText(override.legend, 160) || question.legend;
    if (override.helper != null) question.helper = cleanText(override.helper, 200);
    const hidden = new Set(override.hiddenOptions ?? []);
    question.options = question.options
      .filter((option) => !hidden.has(option.value))
      .map((option) => ({ ...option, label: cleanText(override.options?.[option.value], 80) || option.label }));
    for (const extra of override.extraOptions ?? []) {
      const value = cleanText(extra.value, 40);
      if (!/^[a-z0-9-]{2,40}$/.test(value) || question.options.some((option) => option.value === value)) continue;
      question.options.push({ value, label: cleanText(extra.label, 80), builtin: false });
    }
    question.options = applyOrder(question.options, orderList(override.optionOrder), (option) => option.value);
  }
  model.questions = applyOrder(model.questions, file.questionOrder, (question) => question.id);

  if (file.photoIntro) model.photoIntro = cleanLines(file.photoIntro, 400) || model.photoIntro;
  if (file.aerialTitle) model.aerialTitle = cleanText(file.aerialTitle, 80) || model.aerialTitle;
  if (file.aerialText) model.aerialText = cleanLines(file.aerialText, 240) || model.aerialText;
  if (file.terrainTitle) model.terrainTitle = cleanText(file.terrainTitle, 80) || model.terrainTitle;
  if (file.terrainText) model.terrainText = cleanLines(file.terrainText, 240) || model.terrainText;
  if (file.timingOptions && file.timingOptions.length > 0) model.timingOptions = file.timingOptions.map((item) => cleanText(item, 80)).filter(Boolean).slice(0, 8);
  if (file.contactIntro) model.contactIntro = cleanText(file.contactIntro, 80) || model.contactIntro;
  return model;
}

function sameList(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

export function toPoseJourneyFile(model: PoseJourneyModel): PoseJourneyFile {
  const base = cloneModel();
  const file: PoseJourneyFile = {};
  const steps: NonNullable<PoseJourneyFile["steps"]> = {};
  for (const step of model.steps) {
    const origin = base.steps.find((item) => item.id === step.id);
    if (!origin) continue;
    const label = cleanText(step.label, 40);
    const intro = cleanLines(step.intro, 400);
    if (!label) throw new PricePatchError("Chaque étape a besoin d'un nom.");
    const next: { label?: string; intro?: string } = {};
    if (label !== origin.label) next.label = label;
    if (intro !== origin.intro) next.intro = intro;
    if (Object.keys(next).length > 0) steps[step.id] = next;
  }
  if (Object.keys(steps).length > 0) file.steps = steps;

  const goals: NonNullable<PoseJourneyFile["goals"]> = {};
  const extraGoals: NonNullable<PoseJourneyFile["extraGoals"]> = [];
  for (const goal of [...model.goals, ...model.hiddenGoals]) {
    const label = cleanText(goal.label, 80);
    const helper = cleanText(goal.helper, 160);
    if (!label) throw new PricePatchError("Chaque question a besoin d'un intitulé.");
    if (!goal.builtin) {
      extraGoals.push({ id: goal.id, label, helper, needsAnimal: false, fenceTypeIds: goal.fenceTypeIds, reason: cleanLines(goal.reason, 400), usageHint: cleanText(goal.usageHint, 160) });
      continue;
    }
    const origin = base.goals.find((item) => item.id === goal.id);
    if (!origin) continue;
    const next: NonNullable<PoseJourneyFile["goals"]>[string] = {};
    if (label !== origin.label) next.label = label;
    if (helper !== origin.helper) next.helper = helper;
    if (!sameList(goal.fenceTypeIds, origin.fenceTypeIds)) next.fenceTypeIds = goal.fenceTypeIds;
    if (cleanLines(goal.reason, 400) !== origin.reason) next.reason = cleanLines(goal.reason, 400);
    if (cleanText(goal.usageHint, 160) !== origin.usageHint) next.usageHint = cleanText(goal.usageHint, 160);
    if (Object.keys(next).length > 0) goals[goal.id] = next;
  }
  if (Object.keys(goals).length > 0) file.goals = goals;
  if (extraGoals.length > 0) file.extraGoals = extraGoals;
  const hiddenGoalIds = model.hiddenGoals.map((goal) => goal.id);
  if (hiddenGoalIds.length > 0) file.hiddenGoalIds = hiddenGoalIds;
  const defaultGoalOrder = [
    ...base.goals.filter((goal) => !hiddenGoalIds.includes(goal.id)).map((goal) => goal.id),
    ...model.goals.filter((goal) => !goal.builtin).map((goal) => goal.id),
  ];
  const visibleGoalOrder = model.goals.map((goal) => goal.id);
  if (!sameIds(visibleGoalOrder, defaultGoalOrder)) file.goalOrder = visibleGoalOrder;

  const animals: NonNullable<PoseJourneyFile["animals"]> = {};
  const extraAnimals: NonNullable<PoseJourneyFile["extraAnimals"]> = [];
  for (const animal of [...model.animals, ...model.hiddenAnimals]) {
    const label = cleanText(animal.label, 80);
    if (!label) throw new PricePatchError("Chaque animal a besoin d'un nom.");
    if (!animal.builtin) {
      extraAnimals.push({ id: animal.id, label, fenceTypeIds: animal.fenceTypeIds, reason: cleanLines(animal.reason, 400), usageHint: cleanText(animal.usageHint, 160) });
      continue;
    }
    const origin = base.animals.find((item) => item.id === animal.id);
    if (!origin) continue;
    const next: NonNullable<PoseJourneyFile["animals"]>[string] = {};
    if (label !== origin.label) next.label = label;
    if (!sameList(animal.fenceTypeIds, origin.fenceTypeIds)) next.fenceTypeIds = animal.fenceTypeIds;
    if (cleanLines(animal.reason, 400) !== origin.reason) next.reason = cleanLines(animal.reason, 400);
    if (cleanText(animal.usageHint, 160) !== origin.usageHint) next.usageHint = cleanText(animal.usageHint, 160);
    if (Object.keys(next).length > 0) animals[animal.id] = next;
  }
  if (Object.keys(animals).length > 0) file.animals = animals;
  if (extraAnimals.length > 0) file.extraAnimals = extraAnimals;
  const hiddenAnimalIds = model.hiddenAnimals.map((animal) => animal.id);
  if (hiddenAnimalIds.length > 0) file.hiddenAnimalIds = hiddenAnimalIds;
  const defaultAnimalOrder = [
    ...base.animals.filter((animal) => !hiddenAnimalIds.includes(animal.id)).map((animal) => animal.id),
    ...model.animals.filter((animal) => !animal.builtin).map((animal) => animal.id),
  ];
  const visibleAnimalOrder = model.animals.map((animal) => animal.id);
  if (!sameIds(visibleAnimalOrder, defaultAnimalOrder)) file.animalOrder = visibleAnimalOrder;

  const fences: NonNullable<PoseJourneyFile["fences"]> = {};
  const extraFences: NonNullable<PoseJourneyFile["extraFences"]> = [];
  for (const fence of [...model.fences, ...model.hiddenFences]) {
    const label = cleanText(fence.label, 80);
    const helper = cleanText(fence.helper, 180);
    const forWhom = cleanText(fence.forWhom, 180);
    const materials = cleanLines(fence.materials, 400);
    if (!label) throw new PricePatchError("Chaque proposition a besoin d'un nom.");
    if (!fence.builtin) {
      extraFences.push({ id: fence.id, label, helper, forWhom, materials, measureKind: fence.measureKind, asksHeight: fence.asksHeight && fence.measureKind !== "quantity" });
      continue;
    }
    const origin = base.fences.find((item) => item.id === fence.id);
    if (!origin) continue;
    const next: NonNullable<PoseJourneyFile["fences"]>[string] = {};
    if (label !== origin.label) next.label = label;
    if (helper !== origin.helper) next.helper = helper;
    if (forWhom !== origin.forWhom) next.forWhom = forWhom;
    if (materials !== origin.materials) next.materials = materials;
    if (fence.measureKind !== origin.measureKind) next.measureKind = fence.measureKind;
    if (fence.asksHeight !== origin.asksHeight) next.asksHeight = fence.asksHeight;
    if (Object.keys(next).length > 0) fences[fence.id] = next;
  }
  if (Object.keys(fences).length > 0) file.fences = fences;
  if (extraFences.length > 0) file.extraFences = extraFences;
  const hiddenFenceIds = model.hiddenFences.map((fence) => fence.id);
  if (hiddenFenceIds.length > 0) file.hiddenFenceIds = hiddenFenceIds;
  const defaultFenceOrder = [
    ...base.fences.filter((fence) => !hiddenFenceIds.includes(fence.id)).map((fence) => fence.id),
    ...model.fences.filter((fence) => !fence.builtin).map((fence) => fence.id),
  ];
  const visibleFenceOrder = model.fences.map((fence) => fence.id);
  if (!sameIds(visibleFenceOrder, defaultFenceOrder)) file.fenceOrder = visibleFenceOrder;

  const questions: NonNullable<PoseJourneyFile["questions"]> = {};
  for (const question of model.questions) {
    const origin = base.questions.find((item) => item.id === question.id);
    if (!origin) continue;
    const legend = cleanText(question.legend, 160);
    const helper = cleanText(question.helper, 200);
    if (!legend) throw new PricePatchError("Chaque question du terrain a besoin d'un intitulé.");
    if (question.options.length === 0) throw new PricePatchError("Gardez au moins une réponse.");
    const next: NonNullable<PoseJourneyFile["questions"]>[string] = {};
    if (legend !== origin.legend) next.legend = legend;
    if (helper !== origin.helper) next.helper = helper;
    const labels: Record<string, string> = {};
    const hiddenOptions = origin.options
      .filter((option) => !question.options.some((item) => item.value === option.value))
      .map((option) => option.value);
    for (const option of question.options) {
      const original = origin.options.find((item) => item.value === option.value);
      const label = cleanText(option.label, 80);
      if (!label) throw new PricePatchError("Chaque réponse a besoin d'un nom.");
      if (original && label !== original.label) labels[option.value] = label;
    }
    const extraOptions = question.options
      .filter((option) => !option.builtin)
      .map((option) => ({ value: option.value, label: cleanText(option.label, 80) }));
    const defaultOptionOrder = [
      ...origin.options.filter((option) => !hiddenOptions.includes(option.value)).map((option) => option.value),
      ...extraOptions.map((option) => option.value),
    ];
    const visibleOptionOrder = question.options.map((option) => option.value);
    if (Object.keys(labels).length > 0) next.options = labels;
    if (hiddenOptions.length > 0) next.hiddenOptions = hiddenOptions;
    if (extraOptions.length > 0) next.extraOptions = extraOptions;
    if (!sameIds(visibleOptionOrder, defaultOptionOrder)) next.optionOrder = visibleOptionOrder;
    if (Object.keys(next).length > 0) questions[question.id] = next;
  }
  if (Object.keys(questions).length > 0) file.questions = questions;
  const defaultQuestionOrder = base.questions.map((question) => question.id);
  const visibleQuestionOrder = model.questions.map((question) => question.id);
  if (!sameIds(visibleQuestionOrder, defaultQuestionOrder)) file.questionOrder = visibleQuestionOrder;

  const photoIntro = cleanLines(model.photoIntro, 400);
  const aerialTitle = cleanText(model.aerialTitle, 80);
  const aerialText = cleanLines(model.aerialText, 240);
  const terrainTitle = cleanText(model.terrainTitle, 80);
  const terrainText = cleanLines(model.terrainText, 240);
  const contactIntro = cleanText(model.contactIntro, 80);
  if (!photoIntro || !aerialTitle || !terrainTitle || !contactIntro) {
    throw new PricePatchError("Les textes des étapes Photos et Coordonnées sont incomplets.");
  }
  if (photoIntro !== PHOTO_DEFAULTS.photoIntro) file.photoIntro = photoIntro;
  if (aerialTitle !== PHOTO_DEFAULTS.aerialTitle) file.aerialTitle = aerialTitle;
  if (aerialText !== PHOTO_DEFAULTS.aerialText) file.aerialText = aerialText;
  if (terrainTitle !== PHOTO_DEFAULTS.terrainTitle) file.terrainTitle = terrainTitle;
  if (terrainText !== PHOTO_DEFAULTS.terrainText) file.terrainText = terrainText;
  if (contactIntro !== PHOTO_DEFAULTS.contactIntro) file.contactIntro = contactIntro;
  const timing = model.timingOptions.map((item) => cleanText(item, 80)).filter(Boolean).slice(0, 8);
  if (timing.length === 0) throw new PricePatchError("Gardez au moins un délai.");
  if (!sameList(timing, PHOTO_DEFAULTS.timingOptions)) file.timingOptions = timing;
  return file;
}

export function poseJourneyError(model: PoseJourneyModel): string | null {
  try {
    toPoseJourneyFile(model);
    return null;
  } catch (error) {
    return error instanceof PricePatchError ? error.message : "Le parcours pose est incomplet.";
  }
}

export function readPoseJourneyFile(): PoseJourneyFile {
  const source = pagesData as { poseJourney?: unknown };
  return parsePoseJourney(source.poseJourney);
}

export function getPoseJourney(): PoseJourneyModel {
  return poseJourneyModel(readPoseJourneyFile());
}

export function poseFenceGalleryId(fenceId: string): string {
  return fenceId.startsWith("pose-fence-") ? fenceId : `pose-fence-${fenceId}`;
}

export function isPoseFenceGallery(galleryId: string): boolean {
  return /^pose-fence-[a-z0-9-]{2,80}$/.test(galleryId);
}

export function poseFenceCanonicalSrcs(galleryId: string): string[] | null {
  if (!isPoseFenceGallery(galleryId)) return null;
  const id = galleryId.slice("pose-fence-".length);
  const fence = FENCE_DEFAULTS.find((item) => item.id === id);
  if (!fence) return [];
  return fence.image ? [fence.image] : [];
}

/** Galeries photo des propositions Pose déjà présentes sur le site. */
export function builtinPoseFenceGalleries(): { id: string; src: string | null; label: string }[] {
  return FENCE_DEFAULTS.map((fence) => ({
    id: poseFenceGalleryId(fence.id),
    src: fence.image,
    label: fence.label,
  }));
}

const POSE_CATALOGUE_GALLERY: Record<string, string> = {
  "anti-gibier": "grillage-a-mailles-progressives::8/80/15",
  "ganivelles-barbeles": "ganivelles-en-robiniers-faux-acacia::H.50 cm",
  "brise-vue": "brande-de-bruyere-epaisse-100-opaque::150 cm",
  barrieres: "barrieres-fixes-en-7-tubes-h-120-cm::365 cm",
};

/** Galerie catalogue dont la photo Pose reprend le visuel, s'il y en a une. */
export function poseFenceCatalogueGalleryId(fenceId: string): string | null {
  const id = fenceId.startsWith("pose-fence-") ? fenceId.slice("pose-fence-".length) : fenceId;
  return POSE_CATALOGUE_GALLERY[id] ?? null;
}

export function recommendPose(goalId: string, animalId?: string): { fenceTypeIds: string[]; reason: string; usageHint: string } {
  const journey = getPoseJourney();
  const goal = journey.goals.find((item) => item.id === goalId);
  if (goal?.needsAnimal) {
    const animal = journey.animals.find((item) => item.id === animalId) ?? journey.animals.at(-1);
    return { fenceTypeIds: animal?.fenceTypeIds ?? [], reason: animal?.reason ?? "", usageHint: animal?.usageHint ?? "" };
  }
  return { fenceTypeIds: goal?.fenceTypeIds ?? [], reason: goal?.reason ?? "", usageHint: goal?.usageHint ?? "" };
}

export function poseOptionLabel(questionId: string, value: string): string | undefined {
  return getPoseJourney().questions.find((question) => question.id === questionId)?.options.find((option) => option.value === value)?.label;
}

export function nextPoseId(prefix: "pose-goal" | "pose-animal" | "pose-fence" | "option", label: string, used: Set<string>): string {
  const slug = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const base = prefix === "option" ? slug || "reponse" : `${prefix}-${slug || "element"}`;
  let id = base;
  let count = 2;
  while (used.has(id) || id.length < 2) {
    id = `${base}-${count}`.slice(0, 70);
    count += 1;
  }
  return id;
}
