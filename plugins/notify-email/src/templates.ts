import type { NotificationInput } from "@zay/types";
import { formatCurrencyAmount, formatOrderNumber } from "@zay/utils";
import type { EmailTemplateRenderer, RenderedEmailContent } from "./options.js";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

function safeHref(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function wrapEmailLayout(params: {
  storeName: string;
  heading: string;
  bodyHtml: string;
}): string {
  const store = escapeHtml(params.storeName);
  const heading = escapeHtml(params.heading);
  return [
    "<!doctype html>",
    '<html><body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#0f172a;">',
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px;border:1px solid #e2e8f0;">',
    `<div style="font-size:13px;font-weight:600;color:#475569;margin-bottom:8px;">${store}</div>`,
    `<h1 style="font-size:20px;line-height:1.35;margin:0 0 16px;color:#0f172a;">${heading}</h1>`,
    params.bodyHtml,
    `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #f1f5f9;font-size:12px;color:#64748b;">Sent by ${store}</p>`,
    "</div></body></html>",
  ].join("");
}

function renderActionButton(label: string, url: string): string {
  const safe = safeHref(url);
  if (!safe) return "";
  return `<p style="margin:20px 0;"><a href="${escapeHtml(safe)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 20px;border-radius:8px;">${escapeHtml(label)}</a></p>`;
}

const builtInTemplates: Record<string, EmailTemplateRenderer> = {
  "order.placed": (input, ctx) => {
    const data = input.data ?? {};
    const orderId = asString(data.orderId);
    const displayId = typeof data.displayId === "number" ? data.displayId : null;
    const orderLabel =
      displayId !== null ? formatOrderNumber(displayId) : orderId || "Order";
    const currencyCode = asString(data.currencyCode, "usd");
    const total = typeof data.total === "number" ? data.total : Number(data.total ?? 0);
    const formattedTotal = Number.isFinite(total)
      ? formatCurrencyAmount(total, currencyCode)
      : "";

    const subject = input.subject ?? `${orderLabel} confirmed — ${ctx.storeName}`;
    const bodyHtml = [
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Thank you for your order <strong>${escapeHtml(orderLabel)}</strong>.</p>`,
      formattedTotal
        ? `<p style="margin:0 0 12px;font-size:14px;">Order Total: <strong>${escapeHtml(formattedTotal)}</strong></p>`
        : "",
      orderId
        ? `<p style="margin:0;font-size:12px;color:#64748b;">Reference ID: ${escapeHtml(orderId)}</p>`
        : "",
    ].join("");

    const text = [
      `${ctx.storeName} — Order Confirmed`,
      `Order: ${orderLabel}${orderId ? ` (${orderId})` : ""}`,
      formattedTotal ? `Total: ${formattedTotal}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    return {
      subject,
      html: wrapEmailLayout({
        storeName: ctx.storeName,
        heading: "Your order is confirmed",
        bodyHtml,
      }),
      text,
    };
  },

  "order.shipped": (input, ctx) => {
    const data = input.data ?? {};
    const orderId = asString(data.orderId);
    const carrier = asString(data.carrier, "Courier");
    const trackingNumber = asString(data.trackingNumber);
    const trackingUrl = asString(data.trackingUrl);

    const subject = input.subject ?? `Your order has shipped — ${ctx.storeName}`;
    const bodyHtml = [
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Your order${orderId ? ` (<strong>${escapeHtml(orderId)}</strong>)` : ""} is on the way via <strong>${escapeHtml(carrier)}</strong>.</p>`,
      trackingNumber
        ? `<p style="margin:0 0 12px;font-size:14px;">Tracking Number: <code>${escapeHtml(trackingNumber)}</code></p>`
        : "",
      trackingUrl ? renderActionButton("Track Shipment", trackingUrl) : "",
    ].join("");

    const text = [
      `${ctx.storeName} — Order Shipped`,
      orderId ? `Order: ${orderId}` : "",
      `Carrier: ${carrier}`,
      trackingNumber ? `Tracking: ${trackingNumber}` : "",
      trackingUrl ? `Track URL: ${trackingUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    return {
      subject,
      html: wrapEmailLayout({
        storeName: ctx.storeName,
        heading: "Your order has shipped",
        bodyHtml,
      }),
      text,
    };
  },

  "admin.staff_invite": (input, ctx) => {
    const data = input.data ?? {};
    const roleId = asString(data.roleId, "staff");
    const inviteUrl = asString(data.inviteUrl);
    const expiresAt = asString(data.expiresAt);

    const subject = input.subject ?? `Invitation to join ${ctx.storeName} Admin`;
    const bodyHtml = [
      `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">You have been invited to join <strong>${escapeHtml(ctx.storeName)}</strong> with role <strong>${escapeHtml(roleId)}</strong>.</p>`,
      inviteUrl ? renderActionButton("Accept Invitation", inviteUrl) : "",
      expiresAt
        ? `<p style="margin:0;font-size:12px;color:#64748b;">Expires at: ${escapeHtml(expiresAt)}</p>`
        : "",
    ].join("");

    const text = [
      `You are invited to ${ctx.storeName} Admin (role: ${roleId}).`,
      inviteUrl ? `Accept invite: ${inviteUrl}` : "",
      expiresAt ? `Expires at: ${expiresAt}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    return {
      subject,
      html: wrapEmailLayout({
        storeName: ctx.storeName,
        heading: "Team invitation",
        bodyHtml,
      }),
      text,
    };
  },

  "admin.password_reset": (input, ctx) => renderPasswordReset(input, ctx, true),
  "customer.password_reset": (input, ctx) => renderPasswordReset(input, ctx, false),
};

builtInTemplates["fulfillment.shipped"] = builtInTemplates["order.shipped"]!;

function renderPasswordReset(
  input: NotificationInput,
  ctx: { storeName: string },
  isAdmin: boolean,
): RenderedEmailContent {
  const data = input.data ?? {};
  const name = asString(data.name, input.to);
  const url = asString(data.url);
  const audienceLabel = isAdmin ? "Admin account" : "account";

  const subject = input.subject ?? `Reset your ${ctx.storeName} password`;
  const bodyHtml = [
    `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Hi ${escapeHtml(name)}, use the link below to reset your ${audienceLabel} password.</p>`,
    url ? renderActionButton("Reset Password", url) : "",
    '<p style="margin:0;font-size:12px;color:#64748b;">If you did not request this change, you can safely ignore this email.</p>',
  ].join("");

  const text = [
    `Hi ${name}, reset your ${ctx.storeName} ${audienceLabel} password:`,
    url || "(Check your account recovery page)",
  ].join("\n");

  return {
    subject,
    html: wrapEmailLayout({
      storeName: ctx.storeName,
      heading: "Password reset request",
      bodyHtml,
    }),
    text,
  };
}

export function renderEmailTemplate(
  input: NotificationInput,
  storeName: string,
  customTemplates?: Record<string, EmailTemplateRenderer>,
): RenderedEmailContent {
  const custom = customTemplates?.[input.template];
  if (custom) {
    return custom(input, { storeName });
  }

  const builtIn = builtInTemplates[input.template];
  if (builtIn) {
    return builtIn(input, { storeName });
  }

  const data = input.data ?? {};
  const explicitHtml = typeof data.html === "string" ? data.html : null;
  const explicitText = typeof data.text === "string" ? data.text : null;
  const subject = input.subject ?? `${input.template} — ${storeName}`;

  const entries = Object.entries(data).filter(
    ([key]) => key !== "html" && key !== "text",
  );
  const summaryRows = entries
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 8px 4px 0;font-size:13px;color:#475569;">${escapeHtml(k)}</td><td style="padding:4px 0;font-size:13px;font-weight:500;">${escapeHtml(asString(v, JSON.stringify(v)))}</td></tr>`,
    )
    .join("");

  const html =
    explicitHtml ??
    wrapEmailLayout({
      storeName,
      heading: input.subject ?? input.template,
      bodyHtml: summaryRows
        ? `<table style="border-collapse:collapse;width:100%;">${summaryRows}</table>`
        : `<p style="margin:0;font-size:14px;">Notification: ${escapeHtml(input.template)}</p>`,
    });

  const text =
    explicitText ??
    [subject, ...entries.map(([k, v]) => `${k}: ${asString(v, JSON.stringify(v))}`)].join(
      "\n",
    );

  return { subject, html, text };
}
