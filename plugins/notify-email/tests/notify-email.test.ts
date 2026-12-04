import { describe, expect, it, vi } from "vitest";
import { createTestZayKernel } from "../../../packages/core/tests/helpers/test-db.js";
import {
  EmailNotificationProvider,
  notifyEmailPlugin,
  renderEmailTemplate,
  type FetchLike,
  type SmtpTransporterLike,
} from "../src/index.js";

describe("@zay/notify-email", () => {
  it("validates Resend, SendGrid, and SMTP options strictly", () => {
    expect(() =>
      EmailNotificationProvider.validateOptions({
        transport: "resend",
        apiKey: "",
        from: "no-reply@example.com",
      }),
    ).toThrow(/apiKey/i);

    expect(() =>
      EmailNotificationProvider.validateOptions({
        transport: "smtp",
        host: "smtp.example.com",
        from: "a",
      }),
    ).toThrow(/from/i);

    const parsed = EmailNotificationProvider.validateOptions({
      transport: "smtp",
      host: "smtp.example.com",
      port: 465,
      from: "Zay Store <no-reply@example.com>",
    });
    expect(parsed.transport).toBe("smtp");
    expect(parsed.port).toBe(465);
  });

  it("renders built-in templates safely (MMK/USD formatting, XSS escaping, custom overrides)", () => {
    const orderMail = renderEmailTemplate(
      {
        channel: "email",
        to: "buyer@example.com",
        template: "order.placed",
        data: {
          orderId: "ord_123",
          displayId: 42,
          total: 25000,
          currencyCode: "mmk",
        },
      },
      "Yangon Tea <House>",
    );
    expect(orderMail.subject).toContain("#0042");
    expect(orderMail.html).toContain("Yangon Tea &lt;House&gt;");
    expect(orderMail.text).toContain("25,000");

    const resetMail = renderEmailTemplate(
      {
        channel: "email",
        to: "usr@example.com",
        template: "customer.password_reset",
        data: {
          name: '<script>alert(1)</script>',
          url: "javascript:alert(1)",
        },
      },
      "Zay Store",
    );
    expect(resetMail.html).not.toContain("<script>");
    expect(resetMail.html).not.toContain("javascript:");
    expect(resetMail.html).toContain("&lt;script&gt;");

    const customMail = renderEmailTemplate(
      {
        channel: "email",
        to: "vip@example.com",
        template: "order.placed",
        data: { orderId: "ord_999" },
      },
      "Zay Store",
      {
        "order.placed": () => ({
          subject: "Custom Order Email",
          html: "<p>Custom</p>",
          text: "Custom",
        }),
      },
    );
    expect(customMail.subject).toBe("Custom Order Email");
  });

  it("delivers via Resend HTTP transport and surfaces non-2xx errors", async () => {
    const fetchSpy = vi.fn<FetchLike>(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => "",
      json: async () => ({ id: "re_msg_123" }),
    }));

    const provider = new EmailNotificationProvider({
      transport: "resend",
      apiKey: "re_test_key",
      from: "Zay Store <orders@example.com>",
      replyTo: "help@example.com",
      deps: { fetchFn: fetchSpy },
    });

    const result = await provider.send({
      channel: "email",
      to: "aye@example.com",
      template: "admin.staff_invite",
      data: {
        roleId: "manager",
        inviteUrl: "https://admin.example.com/invite?token=abc",
      },
    });

    expect(result).toEqual({
      messageId: "re_msg_123",
      channel: "email",
      delivered: true,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.headers?.Authorization).toBe("Bearer re_test_key");
    const body = JSON.parse(init!.body!);
    expect(body.to).toEqual(["aye@example.com"]);
    expect(body.reply_to).toBe("help@example.com");

    const failing = new EmailNotificationProvider({
      transport: "resend",
      apiKey: "re_bad",
      from: "orders@example.com",
      deps: {
        fetchFn: async () => ({
          ok: false,
          status: 401,
          headers: { get: () => null },
          text: async () => "Unauthorized",
          json: async () => ({}),
        }),
      },
    });
    await expect(
      failing.send({
        channel: "email",
        to: "a@b.com",
        template: "order.placed",
      }),
    ).rejects.toThrow(/401/);
  });

  it("delivers via SendGrid HTTP and SMTP Nodemailer transports", async () => {
    const sgFetch = vi.fn<FetchLike>(async () => ({
      ok: true,
      status: 202,
      headers: { get: (h) => (h.toLowerCase() === "x-message-id" ? "sg_msg_77" : null) },
      text: async () => "",
      json: async () => ({}),
    }));

    const sg = new EmailNotificationProvider({
      transport: "sendgrid",
      apiKey: "SG.test",
      from: "orders@example.com",
      deps: { fetchFn: sgFetch },
    });
    const sgRes = await sg.send({
      channel: "email",
      to: "user@example.com",
      template: "order.placed",
      data: { orderId: "ord_sg", total: 1500, currencyCode: "usd" },
    });
    expect(sgRes.messageId).toBe("sg_msg_77");
    expect(sgFetch.mock.calls[0]![0]).toBe("https://api.sendgrid.com/v3/mail/send");

    const sendMailSpy = vi.fn(async () => ({ messageId: "<smtp-99@example.com>" }));
    const closeSpy = vi.fn();
    const mockTransporter: SmtpTransporterLike = {
      sendMail: sendMailSpy,
      close: closeSpy,
    };

    const smtp = new EmailNotificationProvider({
      transport: "smtp",
      host: "smtp.example.com",
      port: 587,
      from: "orders@example.com",
      deps: { smtpTransporter: mockTransporter },
    });
    const smtpRes = await smtp.send({
      channel: "email",
      to: "smtp@example.com",
      template: "order.shipped",
      data: { orderId: "ord_1", carrier: "DHL", trackingNumber: "TRK123" },
    });
    expect(smtpRes.messageId).toBe("<smtp-99@example.com>");
    expect(sendMailSpy).toHaveBeenCalledTimes(1);
    smtp.destroy();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it("wires into createZayKernel, handles fulfillment.shipped events, and secures /admin/notify-email/test", async () => {
    const sentEnvelopes: Array<{ to: string; subject: string }> = [];
    const fetchSpy: FetchLike = async (_url, init) => {
      const payload = JSON.parse(init?.body ?? "{}") as {
        to?: string[];
        subject?: string;
      };
      sentEnvelopes.push({
        to: payload.to?.[0] ?? "",
        subject: payload.subject ?? "",
      });
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () => "",
        json: async () => ({ id: `re_${sentEnvelopes.length}` }),
      };
    };

    const kernel = await createTestZayKernel(
      {
        plugins: [
          notifyEmailPlugin({
            transport: "resend",
            apiKey: "re_kernel_key",
            from: "Zay Store <orders@example.com>",
            storeName: "Daisy Tea",
            deps: { fetchFn: fetchSpy },
          }),
        ],
      },
      {
        silentNotifications: true,
        authMiddleware: async (c, next) => {
          const role = c.req.header("x-zay-role");
          c.set("principal", role ? { id: "usr_admin", roles: [role] } : null);
          await next();
        },
      },
    );

    expect(kernel.providers.getNotificationByChannel("email").id).toBe("email");

    // Admin test endpoint enforces RBAC and sends email when authorized
    const denied = await kernel.app.request("/admin/notify-email/test", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "viewer" },
      body: JSON.stringify({ to: "qa@example.com" }),
    });
    expect(denied.status).toBe(403);

    const okRes = await kernel.app.request("/admin/notify-email/test", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-zay-role": "super_admin" },
      body: JSON.stringify({ to: "qa@example.com", subject: "SMTP Check" }),
    });
    expect(okRes.status).toBe(200);
    expect(sentEnvelopes).toContainEqual({ to: "qa@example.com", subject: "SMTP Check" });

    // Trigger fulfillment.shipped event and confirm customer receives shipment email via RemoteQuery
    const region = await kernel.modules.region.create({
      name: "MM",
      currencyCode: "mmk",
      taxInclusive: true,
      automaticTaxes: true,
      countries: [{ iso2: "mm", name: "Myanmar" }],
    });
    const order = await kernel.modules.order.create({
      regionId: region.id,
      email: "customer@example.com",
      currencyCode: "mmk",
      subtotal: 5000,
      discountTotal: 0,
      shippingTotal: 0,
      taxTotal: 0,
      total: 5000,
      items: [
        {
          productId: "prod_tea_1",
          variantId: "var_tea_100g",
          title: "Green Tea",
          variantTitle: "100g",
          quantity: 1,
          unitPrice: 5000,
          subtotal: 5000,
        },
      ],
    });
    await kernel.events.emit("fulfillment.shipped", {
      shipmentId: "ship_1",
      orderId: order.id,
      trackingNumber: "MM-TRK-001",
    });

    expect(
      sentEnvelopes.some((e) => e.to === "customer@example.com" && e.subject.includes("shipped")),
    ).toBe(true);

    // Declarative resolve config test
    const resolvedKernel = await createTestZayKernel(
      {
        plugins: [
          {
            resolve: "@zay/notify-email",
            options: {
              transport: "smtp",
              host: "localhost",
              from: "dev@example.com",
            },
          },
        ],
      },
      { silentNotifications: true },
    );
    expect(resolvedKernel.providers.getNotificationByChannel("email").id).toBe("email");

    await resolvedKernel.shutdown();
    await kernel.shutdown();
  });
});
