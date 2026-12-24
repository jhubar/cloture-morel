import { syncItemOrder } from "@/lib/admin/outillage";

/** Alias catalogue volontairement court : mots d'usage qui ne figurent pas dans le libellé. */
const SEARCH_ALIASES: Record<string, readonly string[]> = {
  tendeur: ["pince de tension"],
  tendeurs: ["pince de tension"],
};

export interface AdminSearchFields {
  label: string;
  article?: string | null;
  reference?: string | null;
  categoryTitle?: string | null;
  parentTitle?: string | null;
  subParentTitle?: string | null;
}

export function normalizeAdminSearch(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

export function adminSearchHaystack(fields: AdminSearchFields): string {
  return [
    fields.label,
    fields.article,
    fields.reference,
    fields.categoryTitle,
    fields.parentTitle,
    fields.subParentTitle,
  ]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .toLowerCase();
}

function queryNeedles(query: string): string[] {
  const normalized = normalizeAdminSearch(query);
  if (!normalized) return [];
  const needles = new Set<string>([normalized]);
  const tokens = normalized.split(" ");
  for (const token of tokens) {
    const aliases = SEARCH_ALIASES[token];
    if (!aliases) continue;
    for (const alias of aliases) needles.add(alias);
  }
  const phraseAliases = SEARCH_ALIASES[normalized];
  if (phraseAliases) {
    for (const alias of phraseAliases) needles.add(alias);
  }
  return [...needles];
}

export function adminRowMatchesSearch(fields: AdminSearchFields, query: string): boolean {
  const needles = queryNeedles(query);
  if (needles.length === 0) return true;
  const haystack = adminSearchHaystack(fields);
  return needles.some((needle) => haystack.includes(needle));
}

export function adminSearchIsActive(query: string): boolean {
  return Boolean(normalizeAdminSearch(query));
}

export function adminPendingMatchesSearch(
  item: { article: string; reference: string; categoryTitle?: string | null },
  category: { title?: string | null; parentTitle?: string | null; subParentTitle?: string | null },
  query: string,
): boolean {
  return adminRowMatchesSearch(
    {
      label: `${item.article} — ${item.reference}`,
      article: item.article,
      reference: item.reference,
      categoryTitle: item.categoryTitle ?? category.title,
      parentTitle: category.parentTitle,
      subParentTitle: category.subParentTitle,
    },
    query,
  );
}

/** Garde la gamme sélectionnée si elle est encore listée ; sinon prend le premier résultat. */
export function resolveAdminCategoryId(
  selectedId: string,
  groups: ReadonlyArray<{ categoryId: string }>,
): string {
  if (groups.some((group) => group.categoryId === selectedId)) return selectedId;
  return groups[0]?.categoryId ?? selectedId;
}

export function dedicatedCategoryOrderKeys(options: {
  order: readonly string[];
  pendingIds: readonly string[];
  rowIds: readonly string[];
}): string[] {
  return syncItemOrder([...options.order], [...options.pendingIds, ...options.rowIds]);
}

export function suggestedAdminFamily(
  visibleArticles: readonly string[],
  families: readonly string[],
): string {
  const visible = visibleArticles.find((article) => article.trim());
  if (visible) return visible;
  return families[0] ?? "";
}
