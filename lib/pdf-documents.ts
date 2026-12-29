import pagesData from "@/data/pages.json";
import { PricePatchError } from "@/lib/admin/prices";
import { formatLineAmount } from "@/lib/installation-project";
import { poseOptionLabel } from "@/lib/pose-journey";
import { quoteLineDimension, quoteLineHeading } from "@/lib/quote-line";
import type { QuoteLine } from "@/lib/quote";
import type { InstallationQuoteInput } from "@/lib/validation";

export interface PdfField {
  id: string;
  label: string;
  enabled: boolean;
}

export interface PdfZone {
  id: string;
  title: string;
  fields: PdfField[];
}

export interface PdfDocumentsModel {
  catalogue: PdfZone[];
  pose: PdfZone[];
}

export interface PdfFieldFile {
  id: string;
  label?: string;
  enabled?: boolean;
}

export interface PdfZoneFile {
  id: string;
  fields: PdfFieldFile[];
}

export interface PdfDocumentsFile {
  catalogue?: PdfZoneFile[];
  pose?: PdfZoneFile[];
}

export interface PdfBlock {
  title: string;
  lines: { label: string; value: string }[];
  columns: { id: string; label: string }[];
  rows: string[][];
}

const CATALOGUE: PdfZone[] = [
  {
    id: "en-tete",
    title: "En-tête",
    fields: [
      { id: "marque", label: "Nom", enabled: true },
      { id: "slogan", label: "Slogan", enabled: true },
      { id: "adresse", label: "Adresse", enabled: true },
      { id: "titre", label: "DEMANDE DE DEVIS", enabled: true },
      { id: "reference", label: "Référence", enabled: true },
      { id: "date", label: "Date", enabled: true },
    ],
  },
  {
    id: "demandeur",
    title: "Demandeur",
    fields: [
      { id: "nom", label: "Nom", enabled: true },
      { id: "societe", label: "Société", enabled: true },
      { id: "tva", label: "N° TVA", enabled: true },
      { id: "adresse", label: "Adresse", enabled: true },
      { id: "email", label: "E-mail", enabled: true },
      { id: "telephone", label: "Téléphone", enabled: true },
    ],
  },
  {
    id: "fournisseur",
    title: "Fournisseur",
    fields: [
      { id: "nom", label: "Nom", enabled: true },
      { id: "adresse", label: "Adresse", enabled: true },
      { id: "email", label: "E-mail", enabled: true },
      { id: "telephone", label: "Téléphone", enabled: true },
      { id: "tva", label: "N° TVA", enabled: true },
    ],
  },
  {
    id: "lignes",
    title: "Tableau des articles",
    fields: [
      { id: "denomination", label: "Article", enabled: true },
      { id: "gamme", label: "Gamme", enabled: true },
      { id: "dimension", label: "Dimension", enabled: true },
      { id: "conditionnement", label: "Conditionnement", enabled: true },
      { id: "quantite", label: "Qté", enabled: true },
      { id: "prix", label: "P.U. HTVA", enabled: true },
      { id: "total", label: "Total HTVA", enabled: true },
    ],
  },
  {
    id: "pied",
    title: "Bas de page",
    fields: [
      { id: "total", label: "Total estimatif HTVA", enabled: true },
      { id: "message", label: "Message du client", enabled: true },
      { id: "mention", label: "Mention légale", enabled: true },
      { id: "pied", label: "Pied de page", enabled: true },
    ],
  },
];

const POSE: PdfZone[] = [
  {
    id: "en-tete",
    title: "En-tête",
    fields: [
      { id: "marque", label: "Nom", enabled: true },
      { id: "slogan", label: "Slogan", enabled: true },
      { id: "adresse", label: "Adresse", enabled: true },
      { id: "titre", label: "DEMANDE DE DEVIS POSE", enabled: true },
      { id: "date", label: "Date", enabled: true },
    ],
  },
  {
    id: "client",
    title: "Client",
    fields: [
      { id: "nom", label: "Nom", enabled: true },
      { id: "societe", label: "Société", enabled: true },
      { id: "tva", label: "N° TVA", enabled: true },
      { id: "email", label: "E-mail", enabled: true },
      { id: "telephone", label: "Téléphone", enabled: true },
    ],
  },
  {
    id: "chantier",
    title: "Chantier",
    fields: [
      { id: "adresse", label: "Adresse du chantier", enabled: true },
      { id: "usage", label: "Rôle / usage", enabled: true },
      { id: "delai", label: "Délai souhaité", enabled: true },
    ],
  },
  {
    id: "clotures",
    title: "Clôtures",
    fields: [
      { id: "type", label: "Type de clôture", enabled: true },
      { id: "hauteur", label: "Hauteur", enabled: true },
      { id: "mesure", label: "Longueur / quantité", enabled: true },
      { id: "notes", label: "Précisions", enabled: true },
    ],
  },
  {
    id: "terrain",
    title: "Terrain",
    fields: [
      { id: "barrieres", label: "Barrières existantes", enabled: true },
      { id: "acces", label: "Accès au chantier", enabled: true },
      { id: "couloir", label: "Couloir dégagé", enabled: true },
      { id: "pente", label: "Dénivelé", enabled: true },
      { id: "sol", label: "Objets sensibles dans le sol", enabled: true },
    ],
  },
  {
    id: "pied",
    title: "Bas de page",
    fields: [
      { id: "message", label: "Message du client", enabled: true },
      { id: "photos", label: "Photos jointes", enabled: true },
      { id: "mention", label: "Mention légale", enabled: true },
      { id: "pied", label: "Pied de page", enabled: true },
    ],
  },
];

function cloneZones(zones: PdfZone[]): PdfZone[] {
  return zones.map((zone) => ({ ...zone, fields: zone.fields.map((field) => ({ ...field })) }));
}

export function pdfDocumentsModel(file: PdfDocumentsFile = {}): PdfDocumentsModel {
  return {
    catalogue: applyZones(CATALOGUE, file.catalogue),
    pose: applyZones(POSE, file.pose),
  };
}

function applyZones(origin: PdfZone[], saved: PdfZoneFile[] | undefined): PdfZone[] {
  const zones = cloneZones(origin);
  if (!saved) return zones;
  for (const zoneFile of saved) {
    const zone = zones.find((item) => item.id === zoneFile.id);
    if (!zone || !Array.isArray(zoneFile.fields)) continue;
    const byId = new Map(zone.fields.map((field) => [field.id, field]));
    const next: PdfField[] = [];
    for (const fieldFile of zoneFile.fields) {
      const field = byId.get(fieldFile.id);
      if (!field || next.some((item) => item.id === field.id)) continue;
      if (typeof fieldFile.label === "string" && fieldFile.label.trim()) field.label = fieldFile.label.trim().slice(0, 80);
      if (typeof fieldFile.enabled === "boolean") field.enabled = fieldFile.enabled;
      next.push(field);
      byId.delete(field.id);
    }
    zone.fields = [...next, ...byId.values()];
  }
  return zones;
}

export function toPdfDocumentsFile(model: PdfDocumentsModel): PdfDocumentsFile {
  const file: PdfDocumentsFile = {};
  const catalogue = diffZones(CATALOGUE, model.catalogue);
  const pose = diffZones(POSE, model.pose);
  if (catalogue) file.catalogue = catalogue;
  if (pose) file.pose = pose;
  return file;
}

function diffZones(origin: PdfZone[], zones: PdfZone[]): PdfZoneFile[] | undefined {
  const saved: PdfZoneFile[] = [];
  for (const zone of zones) {
    const base = origin.find((item) => item.id === zone.id);
    if (!base) continue;
    const fields: PdfFieldFile[] = [];
    let changed = zone.fields.length !== base.fields.length;
    zone.fields.forEach((field, index) => {
      const original = base.fields.find((item) => item.id === field.id);
      if (!original) return;
      const label = field.label.replace(/\s+/g, " ").trim().slice(0, 80);
      if (!label) throw new PricePatchError("Chaque information du PDF a besoin d'un nom.");
      const entry: PdfFieldFile = { id: field.id };
      if (label !== original.label) {
        entry.label = label;
        changed = true;
      }
      if (field.enabled !== original.enabled) {
        entry.enabled = field.enabled;
        changed = true;
      }
      if (base.fields[index]?.id !== field.id) changed = true;
      fields.push(entry);
    });
    if (changed) saved.push({ id: zone.id, fields });
  }
  return saved.length > 0 ? saved : undefined;
}

export function pdfDocumentsError(model: PdfDocumentsModel): string | null {
  try {
    toPdfDocumentsFile(model);
    return null;
  } catch (error) {
    return error instanceof PricePatchError ? error.message : "Le PDF est incomplet.";
  }
}

export function parsePdfDocuments(raw: unknown): PdfDocumentsFile {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const file: PdfDocumentsFile = {};
  const catalogue = cleanZones(source.catalogue);
  const pose = cleanZones(source.pose);
  if (catalogue) file.catalogue = catalogue;
  if (pose) file.pose = pose;
  return file;
}

function cleanZones(raw: unknown): PdfZoneFile[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const zones: PdfZoneFile[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const zone = item as Record<string, unknown>;
    if (typeof zone.id !== "string" || !/^[a-z0-9-]{2,40}$/.test(zone.id) || !Array.isArray(zone.fields)) continue;
    const fields: PdfFieldFile[] = [];
    for (const fieldRaw of zone.fields) {
      if (!fieldRaw || typeof fieldRaw !== "object") continue;
      const field = fieldRaw as Record<string, unknown>;
      if (typeof field.id !== "string" || !/^[a-z0-9-]{2,40}$/.test(field.id)) continue;
      const next: PdfFieldFile = { id: field.id };
      if (typeof field.label === "string" && field.label.trim()) next.label = field.label.trim().slice(0, 80);
      if (typeof field.enabled === "boolean") next.enabled = field.enabled;
      fields.push(next);
    }
    zones.push({ id: zone.id, fields });
  }
  return zones.length > 0 ? zones : undefined;
}

export function readPdfDocumentsFile(): PdfDocumentsFile {
  return parsePdfDocuments((pagesData as { pdfDocuments?: unknown }).pdfDocuments);
}

export function getPdfDocuments(): PdfDocumentsModel {
  return pdfDocumentsModel(readPdfDocumentsFile());
}

export function visibleFields(zones: PdfZone[], zoneId: string): PdfField[] {
  return zones.find((zone) => zone.id === zoneId)?.fields.filter((field) => field.enabled) ?? [];
}

export function fieldEnabled(zones: PdfZone[], zoneId: string, fieldId: string): boolean {
  return visibleFields(zones, zoneId).some((field) => field.id === fieldId);
}

const SAMPLES: Record<string, Record<string, string>> = {
  catalogue: {
    marque: "Clôtures Morel",
    slogan: "Vente, pose de clôtures et matériaux extérieurs",
    adresse: "Rue d'Esneux 220, 4140 Sprimont",
    titre: "DEMANDE DE DEVIS",
    reference: "DM-20261215-4821",
    date: "15 décembre 2026",
    nom: "Jean Dupont",
    societe: "Ferme Dupont",
    tva: "BE0123.456.789",
    "demandeur.adresse": "Rue du Pré 12, 4140 Sprimont",
    "fournisseur.nom": "Clôtures Morel",
    "fournisseur.adresse": "Rue d'Esneux 220, 4140 Sprimont",
    "fournisseur.email": "info@clotures-morel.be",
    "fournisseur.telephone": "+32 497 91 77 39",
    "fournisseur.tva": "BE 0707.588.769",
    email: "jean@example.com",
    telephone: "+32 470 00 00 00",
    denomination: "Piquets en robinier — 180 cm diamètre 10/12",
    gamme: "Piquets en robiniers",
    dimension: "180 cm diamètre 10/12",
    conditionnement: "palette de 70 pièces",
    quantite: "2 palettes",
    prix: "553,00 €",
    total: "1 106,00 €",
    message: "Livraison sur le chantier si possible.",
    mention: "Demande de devis sans engagement. Prix HTVA.",
    pied: "Clôtures Morel · info@clotures-morel.be",
  },
  pose: {
    marque: "Clôtures Morel",
    slogan: "Vente, pose de clôtures et matériaux extérieurs",
    adresse: "Rue d'Esneux 220, 4140 Sprimont",
    titre: "DEMANDE DE DEVIS POSE",
    date: "15 décembre 2026",
    nom: "Jean Dupont",
    societe: "Ferme Dupont",
    tva: "BE0123.456.789",
    email: "jean@example.com",
    telephone: "+32 470 00 00 00",
    usage: "Délimiter une prairie",
    delai: "Dans les 3 mois",
    type: "Grillage agricole & forestier",
    hauteur: "100 cm",
    mesure: "150 m",
    notes: "2 portails inclus",
    barrieres: "Non",
    acces: "Accès facile",
    couloir: "Oui, couloir disponible",
    pente: "Légère pente",
    sol: "Câble électrique le long du chemin",
    message: "Les animaux sont au pré voisin.",
    photos: "3 photos jointes : 1 vue aérienne, 2 photos du terrain",
    mention: "Demande de devis de pose sans engagement.",
    pied: "Clôtures Morel · info@clotures-morel.be",
  },
};

export function sampleValue(documentId: "catalogue" | "pose", fieldId: string, zoneId?: string): string {
  const table = SAMPLES[documentId];
  return (zoneId && table[`${zoneId}.${fieldId}`]) || table[fieldId] || "Exemple";
}

export function catalogueCell(line: QuoteLine, fieldId: string, money: (amount: number) => string): string {
  if (fieldId === "denomination") return quoteLineHeading(line);
  if (fieldId === "gamme") return line.category;
  if (fieldId === "dimension") return quoteLineDimension(line) ?? "";
  if (fieldId === "conditionnement") {
    if (line.piecesPerPalette) return `palette de ${line.piecesPerPalette} pièces`;
    if (line.piecesPerPack) {
      const kind = line.packUnit === "carton" ? "carton" : "sachet";
      return `${kind} de ${line.piecesPerPack} pièces`;
    }
    return line.conditionnement?.trim() || "";
  }
  if (fieldId === "quantite") {
    const plural = line.quantity > 1;
    let unit = line.unitLabel;
    if (plural) {
      if (unit === "palette") unit = "palettes";
      else if (unit === "sachet") unit = "sachets";
      else if (unit === "carton") unit = "cartons";
      else if (unit === "unité") unit = "unités";
    }
    return `${line.quantity} ${unit}`;
  }
  if (fieldId === "prix") return line.unitPrice !== null ? money(line.unitPrice) : "Sur demande";
  if (fieldId === "total") return line.lineTotal !== null ? money(line.lineTotal) : "Sur demande";
  return "";
}

export function poseMeasure(line: InstallationQuoteInput["projectLines"][number]): string {
  if (line.measureKind === "linear") return `${line.amount} m`;
  return `${line.amount} unité${line.amount > 1 ? "s" : ""}`;
}

export function poseBlocks(data: InstallationQuoteInput, zones: PdfZone[] = getPdfDocuments().pose): PdfBlock[] {
  const blocks: PdfBlock[] = [];
  const client = visibleFields(zones, "client");
  const clientLines = client.flatMap((field) => {
    const value = poseClientValue(data, field.id);
    return value ? [{ label: field.label, value }] : [];
  });
  if (clientLines.length > 0) blocks.push({ title: "Client", lines: clientLines, columns: [], rows: [] });

  const siteLines = visibleFields(zones, "chantier").flatMap((field) => {
    const value = field.id === "adresse" ? data.projectAddress : field.id === "usage" ? data.fenceRole : field.id === "delai" ? data.timing : "";
    return value ? [{ label: field.label, value }] : [];
  });
  if (siteLines.length > 0) blocks.push({ title: "Chantier", lines: siteLines, columns: [], rows: [] });

  const columns = visibleFields(zones, "clotures");
  if (columns.length > 0 && data.projectLines.length > 0) {
    blocks.push({
      title: "Clôtures",
      lines: [],
      columns: columns.map((field) => ({ id: field.id, label: field.label })),
      rows: data.projectLines.map((line) => columns.map((field) => poseLineCell(line, field.id))),
    });
  }

  const terrain = visibleFields(zones, "terrain").flatMap((field) => {
    const value = poseTerrainValue(data, field.id);
    return value ? [{ label: field.label, value }] : [];
  });
  if (terrain.length > 0) blocks.push({ title: "Terrain", lines: terrain, columns: [], rows: [] });

  const foot = visibleFields(zones, "pied").flatMap((field) => {
    const value = poseFootValue(data, field.id);
    return value ? [{ label: field.label, value }] : [];
  });
  if (foot.length > 0) blocks.push({ title: "Complément", lines: foot, columns: [], rows: [] });
  return blocks;
}

function poseClientValue(data: InstallationQuoteInput, fieldId: string): string {
  if (fieldId === "nom") return `${data.firstName} ${data.lastName}`.trim();
  if (fieldId === "societe") return data.company ?? "";
  if (fieldId === "tva") return data.vatNumber ?? "";
  if (fieldId === "email") return data.email;
  if (fieldId === "telephone") return data.phone;
  return "";
}

function poseLineCell(line: InstallationQuoteInput["projectLines"][number], fieldId: string): string {
  if (fieldId === "type") return line.typeLabel;
  if (fieldId === "hauteur") return line.height && line.height > 0 ? `${line.height} cm` : "";
  if (fieldId === "mesure") return line.amount > 0 ? poseMeasure(line) : formatLineAmount(line);
  if (fieldId === "notes") return line.notes ?? "";
  return "";
}

function poseTerrainValue(data: InstallationQuoteInput, fieldId: string): string {
  const option = (questionId: string, value: string | undefined, fallback: Record<string, string>) => {
    if (!value) return "";
    const label = poseOptionLabel(questionId, value) ?? fallback[value] ?? value;
    if (questionId === "hasBarriers" && value === "oui" && data.barriersDetails) return `${label} — ${data.barriersDetails}`;
    return label;
  };
  if (fieldId === "barrieres") return option("hasBarriers", data.hasBarriers, { oui: "Oui", non: "Non" });
  if (fieldId === "acces") return option("siteAccess", data.siteAccess, { facile: "Accès facile", difficile: "Accès difficile", inconnu: "Inconnu" });
  if (fieldId === "couloir") return option("terrainCleared", data.terrainCleared, { oui: "Oui, couloir disponible", non: "Non, couloir à préparer", partiel: "Partiellement" });
  if (fieldId === "pente") return option("slope", data.slope, { plat: "Terrain plat", leger: "Légère pente", important: "Dénivelé important" });
  if (fieldId === "sol") return data.undergroundHazards ?? "";
  return "";
}

function poseFootValue(data: InstallationQuoteInput, fieldId: string): string {
  if (fieldId === "message") return data.message ?? "";
  if (fieldId === "photos") {
    const photos = data.photos ?? [];
    if (photos.length === 0) return "";
    const aerial = photos.filter((photo) => photo.kind === "aerienne").length;
    const terrain = photos.filter((photo) => photo.kind === "terrain").length;
    return `${photos.length} photo${photos.length > 1 ? "s" : ""} jointe${photos.length > 1 ? "s" : ""} : ${aerial} vue${aerial > 1 ? "s" : ""} aérienne${aerial > 1 ? "s" : ""}, ${terrain} photo${terrain > 1 ? "s" : ""} du terrain`;
  }
  if (fieldId === "mention") return "Demande de devis de pose sans engagement. Clôtures Morel confirme le devis après visite.";
  return "";
}
