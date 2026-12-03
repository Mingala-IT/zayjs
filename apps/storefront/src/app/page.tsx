import { catalogApi } from "@/features/catalog/api/catalog.api";
import { CatalogSection } from "@/features/catalog/components/CatalogSection";
import { resolveStoreContext } from "@/shared/lib/region";

export const dynamic = "force-dynamic";

export default async function StorefrontHomePage() {
  const ctx = await resolveStoreContext();

  const [{ products, offline }, collections, categories] = await Promise.all([
    catalogApi.fetchProducts(ctx.activeCurrency),
    catalogApi.fetchCollections(),
    catalogApi.fetchCategories(),
  ]);

  return (
    <main>
      <CatalogSection
        products={products}
        collections={collections}
        categories={categories}
        activeCurrency={ctx.activeCurrency}
        activeRegionId={ctx.activeRegion?.id}
        offline={offline}
      />
    </main>
  );
}
