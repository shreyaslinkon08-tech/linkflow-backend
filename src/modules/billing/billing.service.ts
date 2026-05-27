import { Injectable } from "@nestjs/common";
import { PrismaService } from "@/database/prisma.service";

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  async usage(organizationId: string, workspaceId: string) {
    const [subscription, conversations, aiReplies] = await Promise.all([
      this.prisma.subscription.findFirst({ where: { organizationId }, orderBy: { createdAt: "desc" } }),
      this.prisma.conversation.count({ where: { workspaceId } }),
      this.prisma.message.count({ where: { workspaceId, aiGenerated: true } })
    ]);

    return {
      subscription,
      usage: {
        conversations,
        conversationLimit: 5000,
        aiReplies,
        aiReplyLimit: 10000
      }
    };
  }

  invoices(organizationId: string) {
    return this.prisma.invoice.findMany({
      where: { organizationId },
      orderBy: { issuedAt: "desc" }
    });
  }
}
