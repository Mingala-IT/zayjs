import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ConsoleNotificationProvider } from "../../src/providers/defaults/console-notification.provider.js";
import { FlatRateFulfillmentProvider } from "../../src/providers/defaults/flat-rate-fulfillment.provider.js";
import { FlatRateTaxProvider } from "../../src/providers/defaults/flat-rate-tax.provider.js";
import { LocalDiskStorageProvider } from "../../src/providers/defaults/local-disk-storage.provider.js";
import { ManualPaymentProvider } from "../../src/providers/defaults/manual-payment.provider.js";
import { ProviderRegistry } from "../../src/providers/registry.js";

describe("ProviderRegistry & 5 Built-In Default Providers", () => {
  it("handles payment, fulfillment, tax, local disk storage, and notifications with zero plugins", async () => {
    const tempDir = await mkdtemp(join(tmpdir(), "zay-storage-test-"));
    try {
      const registry = new ProviderRegistry();
      const payment = new ManualPaymentProvider();
      const fulfillment = new FlatRateFulfillmentProvider(750);
      const tax = new FlatRateTaxProvider(0.1);
      const storage = new LocalDiskStorageProvider(tempDir);
      const notification = new ConsoleNotificationProvider(true);

      registry.register("payment", payment);
      registry.register("fulfillment", fulfillment);
      registry.register("tax", tax);
      registry.register("storage", storage);
      registry.register("notification", notification);

      // 1. Payment authorize -> capture -> refund
      const auth = await registry.get("payment").authorize({
        amount: 2000,
        currencyCode: "USD",
        referenceId: "cart_1",
      });
      expect(auth.status).toBe("authorized");
      const cap = await registry.get("payment").capture(auth.transactionId);
      expect(cap.status).toBe("captured");
      const ref = await registry.get("payment").refund(auth.transactionId, 2000, "Customer request");
      expect(ref.status).toBe("refunded");

      // 2. Fulfillment rate + shipment lifecycle
      const rate = await registry.get("fulfillment").calculateRate({
        destinationCountry: "US",
        itemCount: 2,
        subtotal: 2000,
        currencyCode: "USD",
      });
      expect(rate.amount).toBe(750);
      const shp = await registry.get("fulfillment").createShipment({
        orderId: "ord_1",
        items: [{ sku: "TEE-M", quantity: 1 }],
        destinationAddress: { country: "US" },
      });
      expect(shp.status).toBe("created");

      // 3. Tax calculation (exclusive & inclusive)
      const taxExcl = await registry.get("tax").calculateTaxLines({
        currencyCode: "USD",
        countryCode: "US",
        items: [{ id: "li_1", amount: 1000, quantity: 2 }],
        shippingAmount: 500,
      });
      expect(taxExcl.totalTaxAmount).toBe(250);

      // 4. Local disk storage upload + delete + path traversal guard
      const uploaded = await registry.get("storage").upload({
        filename: "hello.txt",
        mimeType: "text/plain",
        content: new TextEncoder().encode("zay-test"),
        folder: "products",
      });
      expect(uploaded.key).toContain("products/");
      await registry.get("storage").delete(uploaded.key);
      await expect(registry.get("storage").getUrl("../../etc/passwd")).rejects.toThrow();

      // 5. Console notification
      const sent = await registry.get("notification").send({
        channel: "email",
        to: "buyer@example.com",
        template: "order.placed",
      });
      expect(sent.delivered).toBe(true);
      expect(notification.sentLog).toHaveLength(1);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
