import { notFound } from "next/navigation";
import { catalogApi } from "@/features/catalog/api/catalog.api";
import { ProductDetailView } from "@/features/catalog/components/ProductDetailView";
import { resolveStoreContext } from "@/shared/lib/region";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, ctx] = await Promise.all([params, resolveStoreContext()]);

  const product = await catalogApi.fetchProduct(id, ctx.activeCurrency);
  if (!product) {
    notFound();
  }

  return (
    <ProductDetailView
      product={product}
      activeCurrency={ctx.activeCurrency}
      activeRegionId={ctx.activeRegion?.id}
    />
  );
}
