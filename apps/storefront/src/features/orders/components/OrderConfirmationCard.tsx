import { ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import type { OrderDTO } from "@zay/types";
import { Button, Card, StatusBadge } from "@zay/ui";
import { formatStorePrice } from "@/shared/lib/format";

export function OrderConfirmationCard({ order }: { order: OrderDTO }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <Card className="space-y-6 p-8">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={order.paymentStatus} />
              <StatusBadge status={order.fulfillmentStatus} />
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-950">
              Order #{order.displayId} confirmed
            </h1>
            <p className="mt-1 text-xs text-neutral-500">
              Confirmation sent to {order.email ?? "your email"} ·{" "}
              <span className="font-mono">{order.id}</span>
            </p>
          </div>
        </div>

        <div className="divide-y divide-neutral-100 border-t border-neutral-100 pt-2 text-sm">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between py-3">
              <div>
                <p className="font-medium text-neutral-950">{item.title}</p>
                <p className="text-xs text-neutral-500">
                  {item.variantTitle ?? "Standard"} × {item.quantity}
                </p>
              </div>
              <span className="font-medium tabular-nums text-neutral-950">
                {formatStorePrice(item.subtotal, order.currencyCode)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 border-t border-neutral-100 pt-4 text-xs text-neutral-600">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="tabular-nums">
              {formatStorePrice(order.subtotal, order.currencyCode)}
            </span>
          </div>
          {order.discountTotal > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span className="tabular-nums">
                -{formatStorePrice(order.discountTotal, order.currencyCode)}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Shipping</span>
            <span className="tabular-nums">
              {formatStorePrice(order.shippingTotal, order.currencyCode)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Tax</span>
            <span className="tabular-nums">
              {formatStorePrice(order.taxTotal, order.currencyCode)}
            </span>
          </div>
          <div className="flex justify-between border-t border-neutral-100 pt-3 text-base font-semibold text-neutral-950">
            <span>Total</span>
            <span className="tabular-nums">
              {formatStorePrice(order.total, order.currencyCode)}
            </span>
          </div>
        </div>

        <div className="pt-2">
          <Link href="/">
            <Button size="lg">
              Continue shopping
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}
