import { Injectable } from "@nestjs/common";
import { asJsonObject } from "@/common/utils/prisma-json";
import { PrismaService } from "@/database/prisma.service";

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(workspaceId: string) {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [messages, aiMessages, convertedLeads, totalLeads, campaigns] = await Promise.all([
      this.prisma.message.count({ where: { workspaceId, createdAt: { gte: since } } }),
      this.prisma.message.count({ where: { workspaceId, aiGenerated: true, createdAt: { gte: since } } }),
      this.prisma.lead.count({ where: { workspaceId, stage: "Converted" } }),
      this.prisma.lead.count({ where: { workspaceId } }),
      this.prisma.campaign.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, take: 5 })
    ]);

    return {
      avgResponseTimeMinutes: 2,
      conversionRate: totalLeads ? Math.round((convertedLeads / totalLeads) * 100) : 0,
      aiHandledChatsPercent: messages ? Math.round((aiMessages / messages) * 100) : 0,
      messageVolume30d: messages,
      topCampaigns: campaigns.map((campaign) => ({
        id: campaign.id,
        name: campaign.name,
        metrics: campaign.metrics
      }))
    };
  }

  async track(workspaceId: string, type: string, metadata: Record<string, unknown> = {}) {
    return this.prisma.analyticsEvent.create({
      data: { workspaceId, type, metadata: asJsonObject(metadata) }
    });
  }
}
