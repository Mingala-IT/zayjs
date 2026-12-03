import type {
  NotificationInput,
  NotificationProvider,
  NotificationResult,
} from "@zay/types";
import {
  notifyEmailBaseOptionsSchema,
  type EmailTemplateRenderer,
  type NotifyEmailParsedOptions,
} from "./options.js";
import { renderEmailTemplate } from "./templates.js";
import {
  createEmailTransport,
  type EmailTransport,
  type EmailTransportDeps,
} from "./transports.js";

export type NotifyEmailOptions = (
  | { transport: "resend"; apiKey: string; baseUrl?: string }
  | { transport: "sendgrid"; apiKey: string; baseUrl?: string }
  | {
      transport: "smtp";
      host: string;
      port?: number;
      secure?: boolean;
      auth?: { user: string; pass: string };
      pool?: boolean;
    }
) & {
  from: string;
  replyTo?: string;
  storeName?: string;
  providerId?: string;
  setAsDefault?: boolean;
  enableTestRoute?: boolean;
  customTemplates?: Record<string, EmailTemplateRenderer>;
  deps?: EmailTransportDeps;
};

/**
 * Multi-transport transactional email NotificationProvider for `@zay/core`.
 * Supports Resend, SendGrid, and generic SMTP with responsive built-in templates.
 */
export class EmailNotificationProvider implements NotificationProvider {
  readonly id: string;
  readonly channels = ["email"];
  readonly parsed: NotifyEmailParsedOptions;
  private readonly transport: EmailTransport;
  private readonly customTemplates?: Record<string, EmailTemplateRenderer>;

  constructor(options: NotifyEmailOptions) {
    this.parsed = EmailNotificationProvider.validateOptions(options);
    this.id = this.parsed.providerId;
    this.customTemplates = options.customTemplates;
    this.transport = createEmailTransport(this.parsed, options.deps);
  }

  static validateOptions(options: NotifyEmailOptions): NotifyEmailParsedOptions {
    const parsed = notifyEmailBaseOptionsSchema.safeParse(options);
    if (!parsed.success) {
      throw new Error(
        `Invalid @zay/notify-email configuration: ${
          parsed.error.issues[0]?.message ?? "Unknown option error"
        }`,
      );
    }
    return parsed.data;
  }

  async send(input: NotificationInput): Promise<NotificationResult> {
    const normalizedChannel = input.channel.trim().toLowerCase();
    if (normalizedChannel !== "email") {
      throw new Error(
        `EmailNotificationProvider handles channel "email" (received "${input.channel}")`,
      );
    }

    const rendered = renderEmailTemplate(
      input,
      this.parsed.storeName,
      this.customTemplates,
    );

    const delivered = await this.transport.send({
      from: this.parsed.from,
      to: input.to,
      replyTo: this.parsed.replyTo,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    return {
      messageId: delivered.messageId,
      channel: "email",
      delivered: true,
    };
  }

  destroy(): void {
    this.transport.destroy?.();
  }
}
