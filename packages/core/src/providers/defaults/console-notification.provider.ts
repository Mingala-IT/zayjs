import { generateEntityId } from "@zay/db";
import type {
  NotificationInput,
  NotificationProvider,
  NotificationResult,
} from "@zay/types";

/**
 * Built-in zero-plugin Console Notification Provider.
 */
export class ConsoleNotificationProvider implements NotificationProvider {
  readonly id = "console";
  readonly sentLog: Array<NotificationInput & { messageId: string }> = [];

  constructor(private readonly silent = false) {}

  async send(input: NotificationInput): Promise<NotificationResult> {
    const messageId = generateEntityId("ntf");
    this.sentLog.push({ ...input, messageId });

    if (!this.silent) {
      console.info(
        `[zay:notification:${input.channel}] to=${input.to} template=${input.template} id=${messageId}`,
      );
    }

    return {
      messageId,
      channel: input.channel,
      delivered: true,
    };
  }
}
