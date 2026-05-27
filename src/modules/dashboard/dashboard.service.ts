import { Injectable } from "@nestjs/common";
import { PrismaService } from "@/database/prisma.service";

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(workspaceId: string) {
    const [totalLeads, hotLeads, unreadMessages, automatedReplies, recentConversations, activeWorkflows] = await Promise.all([
      this.prisma.lead.count({ where: { workspaceId } }),
      this.prisma.lead.count({ where: { workspaceId, score: "HIGH" } }),
      this.prisma.conversation.aggregate({ where: { workspaceId }, _sum: { unreadCount: true } }),
      this.prisma.message.count({ where: { workspaceId, aiGenerated: true, direction: "OUTBOUND" } }),
      this.prisma.conversation.findMany({
        where: { workspaceId },
        include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
        orderBy: [{ lastMessageAt: "desc" }, { updatedAt: "desc" }],
        take: 5
      }),
      this.prisma.workflow.count({ where: { workspaceId, status: "ACTIVE" } })
    ]);

    return {
      greeting: "Good morning",
      stats: {
        totalLeads,
        hotLeads,
        unreadMessages: unreadMessages._sum.unreadCount ?? 0,
        automatedReplies,
        activeWorkflows
      },
      aiInsight: `${hotLeads} hot leads need follow-up today. Keep replies short, local, and conversational.`,
      recentConversations
    };
  }
}
