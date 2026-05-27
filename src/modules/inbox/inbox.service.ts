import { Injectable, NotFoundException } from "@nestjs/common";
import { asJsonObject } from "@/common/utils/prisma-json";
import { PrismaService } from "@/database/prisma.service";
import { InboxGateway } from "./inbox.gateway";

@Injectable()
export class InboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: InboxGateway
  ) {}

  async listConversations(workspaceId: string) {
    return this.prisma.conversation.findMany({
      where: { workspaceId },
      include: {
        lead: { include: { tags: { include: { tag: true } } } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 }
      },
      orderBy: [{ lastMessageAt: "desc" }, { updatedAt: "desc" }]
    });
  }

  async listMessages(workspaceId: string, conversationId: string) {
    await this.ensureConversation(workspaceId, conversationId);
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { unreadCount: 0 }
    });
    return this.prisma.message.findMany({
      where: { workspaceId, conversationId },
      orderBy: { createdAt: "asc" }
    });
  }

  async createOutboundMessage(workspaceId: string, conversationId: string, text: string, aiGenerated = false) {
    const conversation = await this.ensureConversation(workspaceId, conversationId);
    const message = await this.prisma.message.create({
      data: {
        workspaceId,
        conversationId,
        direction: "OUTBOUND",
        type: "TEXT",
        body: text,
        status: "QUEUED",
        aiGenerated
      }
    });

    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: message.createdAt, updatedAt: new Date() }
    });

    this.gateway.emitMessage(workspaceId, message);
    return message;
  }

  async createInboundMessage(input: {
    workspaceId: string;
    leadId?: string;
    customerName: string;
    phone: string;
    text?: string;
    type?: "TEXT" | "VOICE" | "AUDIO" | "IMAGE" | "VIDEO" | "DOCUMENT";
    whatsappMessageId?: string;
    mediaUrl?: string;
    language?: string;
    sentiment?: string;
    metadata?: unknown;
  }) {
    const conversation = await this.prisma.conversation.upsert({
      where: {
        workspaceId_phone: {
          workspaceId: input.workspaceId,
          phone: this.normalizePhone(input.phone)
        }
      },
      update: {
        customerName: input.customerName,
        leadId: input.leadId,
        unreadCount: { increment: 1 },
        lastMessageAt: new Date()
      },
      create: {
        workspaceId: input.workspaceId,
        leadId: input.leadId,
        customerName: input.customerName,
        phone: this.normalizePhone(input.phone),
        unreadCount: 1,
        lastMessageAt: new Date()
      }
    });

    const message = await this.prisma.message.create({
      data: {
        workspaceId: input.workspaceId,
        conversationId: conversation.id,
        direction: "INBOUND",
        type: input.type ?? "TEXT",
        body: input.text,
        mediaUrl: input.mediaUrl,
        whatsappMessageId: input.whatsappMessageId,
        status: "RECEIVED",
        language: input.language,
        sentiment: input.sentiment,
        metadata: asJsonObject(input.metadata ?? {})
      }
    });

    this.gateway.emitMessage(input.workspaceId, message);
    this.gateway.emitConversation(input.workspaceId, conversation);
    return { conversation, message };
  }

  private async ensureConversation(workspaceId: string, id: string) {
    const conversation = await this.prisma.conversation.findFirst({ where: { id, workspaceId } });
    if (!conversation) throw new NotFoundException("Conversation not found");
    return conversation;
  }

  private normalizePhone(phone: string) {
    const digits = phone.replace(/\D/g, "");
    if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
    if (digits.length === 10) return `+91${digits}`;
    return phone;
  }
}
