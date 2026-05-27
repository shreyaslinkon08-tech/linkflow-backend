import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@/database/prisma.service";
import { CreateLeadDto } from "./dto/create-lead.dto";
import { UpdateLeadDto } from "./dto/update-lead.dto";

@Injectable()
export class CrmService {
  constructor(private readonly prisma: PrismaService) {}

  async listLeads(workspaceId: string, stage?: string) {
    const leads = await this.prisma.lead.findMany({
      where: { workspaceId, ...(stage ? { stage } : {}) },
      include: { tags: { include: { tag: true } } },
      orderBy: [{ updatedAt: "desc" }]
    });
    return leads.map((lead) => this.presentLead(lead));
  }

  async createLead(workspaceId: string, dto: CreateLeadDto) {
    const lead = await this.prisma.lead.upsert({
      where: { workspaceId_phone: { workspaceId, phone: this.normalizePhone(dto.phone) } },
      update: {
        name: dto.name,
        email: dto.email,
        stage: dto.stage ?? "New",
        score: this.toScore(dto.score),
        notes: dto.notes,
        lastInteractionAt: new Date()
      },
      create: {
        workspaceId,
        name: dto.name,
        phone: this.normalizePhone(dto.phone),
        email: dto.email,
        stage: dto.stage ?? "New",
        score: this.toScore(dto.score),
        notes: dto.notes,
        lastInteractionAt: new Date()
      }
    });

    if (dto.tags?.length) {
      await this.setTags(workspaceId, lead.id, dto.tags);
    }

    const hydrated = await this.prisma.lead.findUniqueOrThrow({
      where: { id: lead.id },
      include: { tags: { include: { tag: true } } }
    });
    return this.presentLead(hydrated);
  }

  async updateLead(workspaceId: string, id: string, dto: UpdateLeadDto) {
    const existing = await this.prisma.lead.findFirst({ where: { id, workspaceId } });
    if (!existing) throw new NotFoundException("Lead not found");

    const lead = await this.prisma.lead.update({
      where: { id },
      data: {
        name: dto.name,
        phone: dto.phone ? this.normalizePhone(dto.phone) : undefined,
        email: dto.email,
        stage: dto.stage,
        score: dto.score ? this.toScore(dto.score) : undefined,
        notes: dto.notes,
        lastInteractionAt: new Date()
      }
    });

    if (dto.tags) {
      await this.setTags(workspaceId, lead.id, dto.tags);
    }

    const hydrated = await this.prisma.lead.findUniqueOrThrow({
      where: { id: lead.id },
      include: { tags: { include: { tag: true } } }
    });
    return this.presentLead(hydrated);
  }

  async ensureLeadFromMessage(workspaceId: string, name: string, phone: string) {
    return this.prisma.lead.upsert({
      where: { workspaceId_phone: { workspaceId, phone: this.normalizePhone(phone) } },
      update: { name, lastInteractionAt: new Date() },
      create: {
        workspaceId,
        name,
        phone: this.normalizePhone(phone),
        stage: "New",
        score: "LOW",
        source: "whatsapp",
        lastInteractionAt: new Date()
      }
    });
  }

  async addTag(workspaceId: string, leadId: string, tagName: string) {
    const tag = await this.prisma.leadTag.upsert({
      where: { workspaceId_name: { workspaceId, name: tagName } },
      update: {},
      create: { workspaceId, name: tagName }
    });
    await this.prisma.leadTagOnLead.upsert({
      where: { leadId_tagId: { leadId, tagId: tag.id } },
      update: {},
      create: { leadId, tagId: tag.id }
    });
  }

  async removeTag(workspaceId: string, leadId: string, tagName: string) {
    const tag = await this.prisma.leadTag.findUnique({
      where: { workspaceId_name: { workspaceId, name: tagName } }
    });
    if (!tag) return;
    await this.prisma.leadTagOnLead.deleteMany({ where: { leadId, tagId: tag.id } });
  }

  private async setTags(workspaceId: string, leadId: string, tagNames: string[]) {
    await this.prisma.leadTagOnLead.deleteMany({ where: { leadId } });
    for (const tagName of tagNames.filter(Boolean)) {
      await this.addTag(workspaceId, leadId, tagName);
    }
  }

  private presentLead(lead: any) {
    return {
      ...lead,
      score: this.fromScore(lead.score),
      tags: lead.tags?.map((item: any) => item.tag.name) ?? []
    };
  }

  private toScore(score?: string) {
    const normalized = score?.toUpperCase();
    if (normalized === "HIGH" || normalized === "MEDIUM" || normalized === "LOW") return normalized as "HIGH" | "MEDIUM" | "LOW";
    return "LOW";
  }

  private fromScore(score: string) {
    return score.charAt(0) + score.slice(1).toLowerCase();
  }

  private normalizePhone(phone: string) {
    const digits = phone.replace(/\D/g, "");
    if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
    if (digits.length === 10) return `+91${digits}`;
    return phone;
  }
}
