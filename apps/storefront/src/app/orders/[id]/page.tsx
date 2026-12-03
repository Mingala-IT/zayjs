import { notFound } from "next/navigation";
import { storeOrdersApi } from "@/features/orders/api/orders.api";
import { OrderConfirmationCard } from "@/features/orders/components/OrderConfirmationCard";

export const dynamic = "force-dynamic";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = await storeOrdersApi.fetchOrder(id);
  if (!order) {
    notFound();
  }

  return <OrderConfirmationCard order={order} />;
}
