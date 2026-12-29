import type { Category } from "@/lib/types";
import { publicProducts } from "@/lib/catalog";
import { groupCategoryProducts } from "@/lib/product-variants";
import { ProductListingGrid } from "@/components/catalog/ProductListingGrid";

interface CategoryProductGridProps {
  category: Category;
  familyId?: string;
}

export function CategoryProductGrid({ category, familyId }: CategoryProductGridProps) {
  const visible = { ...category, products: publicProducts(category.products) };
  const groups = groupCategoryProducts(visible).map((group) => ({
    article: group.article,
    variants: group.variants,
    category: visible,
    familyId,
  }));

  return <ProductListingGrid groups={groups} />;
}
