import { z } from "zod";
import type { NotificationInput } from "@zay/types";

export interface RenderedEmailContent {
  subject: string;
  html: string;
  text: string;
}

export type EmailTemplateRenderer = (
  input: NotificationInput,
  ctx: { storeName: string },
) => RenderedEmailContent;

const resendConfigSchema = z.object({
  transport: z.literal("resend"),
  apiKey: z.string().trim().min(1, "Resend apiKey is required"),
  baseUrl: z.string().trim().url().optional(),
});

const sendgridConfigSchema = z.object({
  transport: z.literal("sendgrid"),
  apiKey: z.string().trim().min(1, "SendGrid apiKey is required"),
  baseUrl: z.string().trim().url().optional(),
});

const smtpConfigSchema = z.object({
  transport: z.literal("smtp"),
  host: z.string().trim().min(1, "SMTP host is required"),
  port: z.number().int().min(1).max(65535).optional().default(587),
  secure: z.boolean().optional(),
  auth: z
    .object({
      user: z.string().min(1),
      pass: z.string().min(1),
    })
    .optional(),
  pool: z.boolean().optional(),
});

export const notifyEmailTransportSchema = z.discriminatedUnion("transport", [
  resendConfigSchema,
  sendgridConfigSchema,
  smtpConfigSchema,
]);

export const notifyEmailBaseOptionsSchema = notifyEmailTransportSchema.and(
  z.object({
    /** Sender address (e.g. `"My Store <no-reply@example.com>"` or `"no-reply@example.com"`). */
    from: z.string().trim().min(3, "`from` address is required"),
    /** Optional Reply-To email address. */
    replyTo: z.string().trim().min(3).optional(),
    /** Merchant/brand name shown in transactional email layouts. */
    storeName: z.string().trim().min(1).optional().default("Zay Store"),
    /** Optional custom provider ID registered on ProviderRegistry (default: `"email"`). */
    providerId: z.string().trim().min(1).optional().default("email"),
    /** Set this provider as the default `"notification"` provider. Default: `true`. */
    setAsDefault: z.boolean().optional().default(true),
    /** Mount `POST /admin/notify-email/test` for verifying live delivery. Default: `true`. */
    enableTestRoute: z.boolean().optional().default(true),
  }),
);

export type ResendTransportConfig = z.infer<typeof resendConfigSchema>;
export type SendGridTransportConfig = z.infer<typeof sendgridConfigSchema>;
export type SmtpTransportConfig = z.infer<typeof smtpConfigSchema>;
export type NotifyEmailParsedOptions = z.infer<typeof notifyEmailBaseOptionsSchema>;
