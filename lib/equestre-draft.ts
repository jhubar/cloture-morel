export interface EquestreTreatmentDraft {
  id: string;
  label: string;
}

export interface EquestrePostDraft {
  key: string;
  label: string;
  categoryId: string;
  article: string;
  builtin: boolean;
  sectionLabel: string;
  heightLabel: string;
  tetes: string[];
  sections: string[];
  hauteurs: string[];
  galleryId: string | null;
}

export interface EquestreRailDraft {
  key: string;
  label: string;
  categoryId: string;
  article: string;
  builtin: boolean;
  lengths: string[];
  galleryId: string | null;
}

export interface EquestreEssenceDraft {
  key: string;
  label: string;
  builtin: boolean;
  treatments: EquestreTreatmentDraft[];
  posts: EquestrePostDraft[];
  rails: EquestreRailDraft[];
  railCounts: number[];
}

export interface EquestreAdminModel {
  essences: EquestreEssenceDraft[];
}

export function equestreModelError(model: EquestreAdminModel): string | null {
  if (model.essences.length === 0) return "Gardez au moins une essence.";
  const names = new Set<string>();
  for (const essence of model.essences) {
    if (essence.label.trim() === "") return "Chaque essence a besoin d’un nom.";
    const name = essence.label.trim().toLowerCase();
    if (names.has(name)) return "Deux essences portent le même nom.";
    names.add(name);
    const treatments = new Set<string>();
    for (const treatment of essence.treatments) {
      const label = treatment.label.trim().toLowerCase();
      if (label === "") return "Chaque traitement a besoin d’un nom.";
      if (treatments.has(label)) return "Ce traitement est déjà indiqué.";
      treatments.add(label);
    }
    for (const post of essence.posts) {
      if (post.label.trim() === "") return "Chaque type de poteau a besoin d’un nom.";
      if (post.tetes.length === 0) return "Gardez au moins une tête.";
      if (post.sections.length === 0) return `Gardez au moins une ${post.sectionLabel.toLowerCase()}.`;
      if (post.hauteurs.length === 0) return `Gardez au moins une ${post.heightLabel.toLowerCase()}.`;
    }
    if (essence.railCounts.length === 0) return "Gardez au moins un rang de lisses.";
    const railNames = new Set<string>();
    for (const rail of essence.rails) {
      if (rail.label.trim() === "") return "Chaque lisse a besoin d’un nom.";
      const railName = rail.label.trim().toLowerCase();
      if (railNames.has(railName)) return "Deux lisses portent le même nom.";
      railNames.add(railName);
      if (rail.lengths.length === 0) return "Gardez au moins une longueur de lisse.";
    }
  }
  return null;
}
