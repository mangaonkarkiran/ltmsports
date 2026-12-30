import type { AssistantCatalogFilters, AssistantProduct } from "./types";

export function validateAssistantCandidates(
  products: AssistantProduct[],
  filters?: AssistantCatalogFilters,
): string[] {
  const violations: string[] = [];
  for (const product of products) {
    if (product.stock <= 0) violations.push(`${product.id}:out_of_stock`);
    if (filters?.category && product.categorySlug !== filters.category) violations.push(`${product.id}:category`);
    if (filters?.brand && product.brand.toLowerCase() !== filters.brand.toLowerCase()) violations.push(`${product.id}:brand`);
    if (filters?.minPrice !== undefined && product.price / 100 < filters.minPrice) violations.push(`${product.id}:below_minimum`);
    if (filters?.maxPrice !== undefined && product.price / 100 > filters.maxPrice) violations.push(`${product.id}:above_maximum`);
  }
  return violations;
}
