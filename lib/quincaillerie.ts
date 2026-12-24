export const QUINCAILLERIE_CATEGORY_IDS = [
  "quincailleries-pour-barrieres-galvanisees",
  "quincailleries-pour-barrieres-anglaises",
] as const;

export function isQuincaillerieCategoryId(categoryId: string | null | undefined): boolean {
  return (
    categoryId === "quincailleries-pour-barrieres-galvanisees" ||
    categoryId === "quincailleries-pour-barrieres-anglaises"
  );
}
