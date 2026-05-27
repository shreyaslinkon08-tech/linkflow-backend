import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@/database/prisma.service";
import { AiService } from "../ai/ai.service";
import { CreateCampaignDto } from "./dto/create-campaign.dto";
import { GenerateCampaignDto } from "./dto/generate-campaign.dto";

@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService
  ) {}

  list(workspaceId: string) {
    return this.prisma.campaign.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" }
    });
  }

  create(workspaceId: string, dto: CreateCampaignDto) {
    return this.prisma.campaign.create({
      data: {
        workspaceId,
        name: dto.name,
        prompt: dto.prompt,
        copy: dto.copy,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
        status: dto.scheduledAt ? "SCHEDULED" : "DRAFT"
      }
    });
  }

  async generate(workspaceId: string, dto: GenerateCampaignDto) {
    const generated = await this.ai.generateCampaign(workspaceId, dto);
    return generated;
  }

  async schedule(workspaceId: string, id: string, scheduledAt: string) {
    const campaign = await this.prisma.campaign.findFirst({ where: { id, workspaceId } });
    if (!campaign) throw new NotFoundException("Campaign not found");
    return this.prisma.campaign.update({
      where: { id },
      data: {
        scheduledAt: new Date(scheduledAt),
        status: "SCHEDULED"
      }
    });
  }
}
