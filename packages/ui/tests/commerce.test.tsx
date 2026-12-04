import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  CurrencyInput,
  DiscountBadge,
  InventoryStatus,
  OrderStatus,
  OrderTimeline,
  PaymentStatus,
  PriceDisplay,
  ProductCard,
  ProductSelector,
  ProductVariantSelector,
  StockIndicator,
  WarehouseSelector,
} from "../src/commerce/index.js";

describe("ZayUI Phase 5 Commerce Components", () => {
  it("renders PriceDisplay, DiscountBadge, and CurrencyInput", async () => {
    const user = userEvent.setup();
    const onCurrencyChange = vi.fn();

    render(
      <div>
        <PriceDisplay amount={1999} originalAmount={2499} currencyCode="usd" />
        <DiscountBadge percentage={20} />
        <CurrencyInput
          aria-label="Amount"
          currencySymbol="$"
          currencyCode="USD"
          value=""
          onValueChange={onCurrencyChange}
        />
      </div>,
    );

    expect(screen.getByText("$19.99")).toBeInTheDocument();
    expect(screen.getByText("$24.99")).toBeInTheDocument();
    expect(screen.getByText("-20%")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Amount"), "42");
    expect(onCurrencyChange).toHaveBeenCalled();
  });

  it("renders status badges and StockIndicator thresholds", () => {
    render(
      <div>
        <OrderStatus status="fulfilled" />
        <PaymentStatus status="partially_refunded" />
        <InventoryStatus status="in_stock" />
        <StockIndicator quantity={3} lowStockThreshold={5} />
        <StockIndicator quantity={0} allowBackorder />
      </div>,
    );

    expect(screen.getByText("fulfilled")).toBeInTheDocument();
    expect(screen.getByText("partially refunded")).toBeInTheDocument();
    expect(screen.getByText("Low stock (3)")).toBeInTheDocument();
    expect(screen.getByText("Available on backorder")).toBeInTheDocument();
  });

  it("renders ProductCard, ProductVariantSelector, WarehouseSelector, ProductSelector, and OrderTimeline", async () => {
    const user = userEvent.setup();
    const onVariant = vi.fn();
    const onWarehouse = vi.fn();

    render(
      <div>
        <ProductCard
          title="Studio Tee"
          subtitle="Organic cotton"
          amount={2500}
          currencyCode="usd"
          badge="New"
        />
        <ProductVariantSelector
          value="m"
          onValueChange={onVariant}
          options={[
            { id: "s", label: "Small" },
            { id: "m", label: "Medium" },
          ]}
        />
        <WarehouseSelector
          warehouses={[{ id: "wh_1", name: "Yangon Hub" }]}
          onValueChange={onWarehouse}
        />
        <ProductSelector products={[{ id: "p_1", title: "Studio Tee" }]} />
        <OrderTimeline
          events={[
            {
              id: "ev_1",
              title: "Order placed",
              description: "Confirmed via checkout",
              timestamp: "2026-12-04 10:00",
              tone: "success",
            },
          ]}
        />
      </div>,
    );

    await user.click(screen.getByRole("radio", { name: "Small" }));
    expect(onVariant).toHaveBeenCalledWith("s");

    await user.click(screen.getByRole("combobox", { name: "Warehouse" }));
    await user.click(await screen.findByRole("option", { name: "Yangon Hub" }));
    expect(onWarehouse).toHaveBeenCalledWith("wh_1");

    expect(screen.getByText("Order placed")).toBeInTheDocument();

    render(<OrderTimeline events={[]} emptyMessage="Nothing recorded yet." />);
    expect(screen.getByText("Nothing recorded yet.")).toBeInTheDocument();
  });
});
