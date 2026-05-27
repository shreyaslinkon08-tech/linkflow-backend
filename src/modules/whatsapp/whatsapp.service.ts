import { ForbiddenException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { PrismaService } from "@/database/prisma.service";
import { AiService } from "../ai/ai.service";
import { CrmService } from "../crm/crm.service";
import { InboxService } from "../inbox/inbox.service";

interface ParsedWhatsAppMessage {
  phoneNumberId?: string;
  from: string;
  name: string;
  id?: string;
  type: "TEXT" | "VOICE" | "AUDIO" | "IMAGE" | "VIDEO" | "DOCUMENT";
  text?: string;
  mediaId?: string;
  timestamp?: string;
  raw: Record<string, unknown>;
}

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly crm: CrmService,
    private readonly inbox: InboxService,
    private readonly ai: AiService,
    private readonly events: EventEmitter2
  ) {}

  verifyWebhook(mode?: string, token?: string, challenge?: string) {
    if (mode === "subscribe" && token === this.config.get<string>("WHATSAPP_VERIFY_TOKEN")) {
      return challenge ?? "";
    }
    throw new ForbiddenException("Invalid WhatsApp webhook verification token");
  }

  async receiveWebhook(body: Record<string, any>, signature?: string) {
    this.logger.debug(`Received WhatsApp webhook signature=${signature ? "present" : "missing"}`);
    await this.applyStatusUpdates(body);

    const messages = this.parseMessages(body);
    const processed = [];
    for (const message of messages) {
      const result = await this.processInboundMessage(message);
      processed.push(result);
    }

    return { ok: true, processed: processed.length };
  }

  async sendTextMessage(workspaceId: string, to: string, text: string, conversationId?: string) {
    const connection = await this.prisma.whatsAppConnection.findUnique({ where: { workspaceId } });
    const token = this.config.get<string>("WHATSAPP_ACCESS_TOKEN");
    const phoneNumberId = connection?.phoneNumberId ?? this.config.get<string>("WHATSAPP_PHONE_NUMBER_ID");

    if (!token || !phoneNumberId) {
      return {
        provider: "mock",
        to,
        text,
        conversationId,
        status: "QUEUED"
      };
    }

    const version = this.config.get<string>("WHATSAPP_API_VERSION", "v20.0");
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: this.normalizePhone(to).replace("+", ""),
        type: "text",
        text: { body: text }
      })
    });

    if (!response.ok) {
      throw new Error(`WhatsApp send failed: ${response.status}`);
    }

    return response.json();
  }

  private async processInboundMessage(message: ParsedWhatsAppMessage) {
    const workspace = await this.resolveWorkspace(message.phoneNumberId);
    if (!workspace) throw new NotFoundException("No workspace configured for WhatsApp phone number");

    const text = message.text ?? `[${message.type.toLowerCase()} message]`;
    const language = this.ai.detectLanguage(text);
    const sentiment = this.ai.analyzeSentiment(text);
    const lead = await this.crm.ensureLeadFromMessage(workspace.id, message.name, message.from);

    const { conversation, message: storedMessage } = await this.inbox.createInboundMessage({
      workspaceId: workspace.id,
      leadId: lead.id,
      customerName: message.name,
      phone: message.from,
      text,
      type: message.type,
      whatsappMessageId: message.id,
      language,
      sentiment,
      metadata: {
        raw: message.raw,
        mediaId: message.mediaId
      }
    });

    this.events.emit("whatsapp.message_received", {
      organizationId: workspace.organizationId,
      workspaceId: workspace.id,
      leadId: lead.id,
      conversationId: conversation.id,
      messageId: storedMessage.id,
      text,
      language,
      sentiment,
      message: storedMessage,
      lead
    });

    return { conversationId: conversation.id, messageId: storedMessage.id };
  }

  private parseMessages(body: Record<string, any>): ParsedWhatsAppMessage[] {
    const parsed: ParsedWhatsAppMessage[] = [];
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value ?? {};
        const phoneNumberId = value.metadata?.phone_number_id;
        const contacts = value.contacts ?? [];
        const messages = value.messages ?? [];

        for (const rawMessage of messages) {
          const contact = contacts.find((item: any) => item.wa_id === rawMessage.from) ?? {};
          const type = this.toMessageType(rawMessage.type);
          parsed.push({
            phoneNumberId,
            from: this.normalizePhone(rawMessage.from),
            name: contact.profile?.name ?? rawMessage.from,
            id: rawMessage.id,
            type,
            text: rawMessage.text?.body,
            mediaId: rawMessage[type.toLowerCase()]?.id,
            timestamp: rawMessage.timestamp,
            raw: rawMessage
          });
        }
      }
    }
    return parsed;
  }

  private async applyStatusUpdates(body: Record<string, any>) {
    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const status of change.value?.statuses ?? []) {
          const mapped = this.toMessageStatus(status.status);
          await this.prisma.message.updateMany({
            where: { whatsappMessageId: status.id },
            data: {
              status: mapped,
              deliveredAt: mapped === "DELIVERED" ? new Date(Number(status.timestamp) * 1000) : undefined,
              readAt: mapped === "READ" ? new Date(Number(status.timestamp) * 1000) : undefined
            }
          });
        }
      }
    }
  }

  private async resolveWorkspace(phoneNumberId?: string) {
    if (phoneNumberId) {
      const connection = await this.prisma.whatsAppConnection.findFirst({
        where: { phoneNumberId },
        include: { workspace: true }
      });
      if (connection) return connection.workspace;
    }

    const fallbackPhoneNumberId = this.config.get<string>("WHATSAPP_PHONE_NUMBER_ID");
    if (fallbackPhoneNumberId) {
      const connection = await this.prisma.whatsAppConnection.findFirst({
        where: { phoneNumberId: fallbackPhoneNumberId },
        include: { workspace: true }
      });
      if (connection) return connection.workspace;
    }

    const connection = await this.prisma.whatsAppConnection.findFirst({
      include: { workspace: true },
      orderBy: { createdAt: "asc" }
    });
    return connection?.workspace;
  }

  private toMessageType(type: string): ParsedWhatsAppMessage["type"] {
    if (type === "audio") return "AUDIO";
    if (type === "voice") return "VOICE";
    if (type === "image") return "IMAGE";
    if (type === "video") return "VIDEO";
    if (type === "document") return "DOCUMENT";
    return "TEXT";
  }

  private toMessageStatus(status: string) {
    if (status === "delivered") return "DELIVERED" as const;
    if (status === "read") return "READ" as const;
    if (status === "failed") return "FAILED" as const;
    return "SENT" as const;
  }

  private normalizePhone(phone: string) {
    const digits = phone.replace(/\D/g, "");
    if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
    if (digits.length === 10) return `+91${digits}`;
    return phone.startsWith("+") ? phone : `+${digits}`;
  }
}
