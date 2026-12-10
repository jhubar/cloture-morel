/** Texte d'une ligne de devis, partagé par le PDF et l'e-mail. */

export function quoteLineHeading(line: { label: string; reference: string }): string {
  const label = line.label.trim();
  if (label) return label;
  return line.reference.trim() || "Article";
}

/** Dimension à afficher en plus, quand la dénomination ne la contient pas déjà. */
export function quoteLineDimension(line: { label: string; reference: string }): string | null {
  const reference = line.reference.trim();
  if (!reference) return null;
  if (quoteLineHeading(line).includes(reference)) return null;
  return reference;
}
