import nodemailer from "nodemailer";
import type SMTPPool from "nodemailer/lib/smtp-pool/index.js";
import type SMTPTransport from "nodemailer/lib/smtp-transport/index.js";
import type {
  NotifyEmailParsedOptions,
  ResendTransportConfig,
  SendGridTransportConfig,
  SmtpTransportConfig,
} from "./options.js";

export interface EmailEnvelope {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailTransportResult {
  messageId: string;
}

export interface EmailTransport {
  readonly id: string;
  send(envelope: EmailEnvelope): Promise<EmailTransportResult>;
  destroy?(): void;
}

export type FetchLike = (
  input: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
  json(): Promise<unknown>;
}>;

export interface SmtpTransporterLike {
  sendMail(mailOptions: {
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ messageId?: string }>;
  close?(): void;
}

export interface EmailTransportDeps {
  fetchFn?: FetchLike;
  smtpTransporter?: SmtpTransporterLike;
}

export class ResendEmailTransport implements EmailTransport {
  readonly id = "resend";
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;

  constructor(
    private readonly config: ResendTransportConfig,
    deps?: EmailTransportDeps,
  ) {
    this.baseUrl = (config.baseUrl ?? "https://api.resend.com").replace(/\/+$/, "");
    this.fetchFn = deps?.fetchFn ?? (fetch as unknown as FetchLike);
  }

  async send(envelope: EmailEnvelope): Promise<EmailTransportResult> {
    const res = await this.fetchFn(`${this.baseUrl}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: envelope.from,
        to: [envelope.to],
        ...(envelope.replyTo ? { reply_to: envelope.replyTo } : {}),
        subject: envelope.subject,
        html: envelope.html,
        text: envelope.text,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Resend email delivery failed (${res.status}): ${detail}`);
    }

    const payload = (await res.json().catch(() => ({}))) as { id?: string };
    return {
      messageId: payload.id ?? `resend_${Date.now()}`,
    };
  }
}

export class SendGridEmailTransport implements EmailTransport {
  readonly id = "sendgrid";
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;

  constructor(
    private readonly config: SendGridTransportConfig,
    deps?: EmailTransportDeps,
  ) {
    this.baseUrl = (config.baseUrl ?? "https://api.sendgrid.com").replace(/\/+$/, "");
    this.fetchFn = deps?.fetchFn ?? (fetch as unknown as FetchLike);
  }

  async send(envelope: EmailEnvelope): Promise<EmailTransportResult> {
    const res = await this.fetchFn(`${this.baseUrl}/v3/mail/send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: envelope.to }] }],
        from: { email: envelope.from },
        ...(envelope.replyTo ? { reply_to: { email: envelope.replyTo } } : {}),
        subject: envelope.subject,
        content: [
          { type: "text/plain", value: envelope.text },
          { type: "text/html", value: envelope.html },
        ],
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`SendGrid email delivery failed (${res.status}): ${detail}`);
    }

    const messageId =
      res.headers.get("x-message-id") ?? `sendgrid_${Date.now()}`;
    return { messageId };
  }
}

export class SmtpEmailTransport implements EmailTransport {
  readonly id = "smtp";
  private readonly transporter: SmtpTransporterLike;

  constructor(config: SmtpTransportConfig, deps?: EmailTransportDeps) {
    if (deps?.smtpTransporter) {
      this.transporter = deps.smtpTransporter;
      return;
    }

    const baseOpts = {
      host: config.host,
      port: config.port,
      secure: config.secure ?? config.port === 465,
      auth: config.auth,
    };
    this.transporter = config.pool
      ? nodemailer.createTransport({ ...baseOpts, pool: true } satisfies SMTPPool.Options)
      : nodemailer.createTransport(baseOpts satisfies SMTPTransport.Options);
  }

  async send(envelope: EmailEnvelope): Promise<EmailTransportResult> {
    const info = await this.transporter.sendMail({
      from: envelope.from,
      to: envelope.to,
      ...(envelope.replyTo ? { replyTo: envelope.replyTo } : {}),
      subject: envelope.subject,
      html: envelope.html,
      text: envelope.text,
    });
    return {
      messageId: info.messageId ?? `smtp_${Date.now()}`,
    };
  }

  destroy(): void {
    this.transporter.close?.();
  }
}

export function createEmailTransport(
  options: NotifyEmailParsedOptions,
  deps?: EmailTransportDeps,
): EmailTransport {
  switch (options.transport) {
    case "resend":
      return new ResendEmailTransport(options, deps);
    case "sendgrid":
      return new SendGridEmailTransport(options, deps);
    case "smtp":
      return new SmtpEmailTransport(options, deps);
  }
}
