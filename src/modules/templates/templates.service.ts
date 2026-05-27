import { Injectable, NotFoundException } from "@nestjs/common";
import { asJson, asJsonArray, asJsonObject } from "@/common/utils/prisma-json";
import { PrismaService } from "@/database/prisma.service";
import { CreateTemplateDto } from "./dto/create-template.dto";

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  list(workspaceId: string) {
    return this.prisma.template.findMany({
      where: { OR: [{ workspaceId }, { workspaceId: null }] },
      orderBy: { createdAt: "desc" }
    });
  }

  create(workspaceId: string, dto: CreateTemplateDto) {
    return this.prisma.template.create({
      data: {
        workspaceId,
        name: dto.name,
        category: dto.category,
        body: dto.body,
        language: dto.language ?? "en",
        variables: asJsonArray(dto.variables ?? []),
        status: "ACTIVE"
      }
    });
  }

  listBusinessPacks() {
    return this.prisma.businessPack.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" }
    });
  }

  async activatePack(workspaceId: string, packIdOrSlug: string) {
    const pack = await this.prisma.businessPack.findFirst({
      where: { OR: [{ id: packIdOrSlug }, { slug: packIdOrSlug }] }
    });
    if (!pack) throw new NotFoundException("Business pack not found");

    const activation = await this.prisma.businessPackActivation.upsert({
      where: { workspaceId_packId: { workspaceId, packId: pack.id } },
      update: { status: "active", settings: { activatedAgainAt: new Date().toISOString() } },
      create: { workspaceId, packId: pack.id, status: "active" }
    });

    const workflows = Array.isArray(pack.workflows) ? pack.workflows : [];
    for (const workflow of workflows as any[]) {
      await this.prisma.workflow.create({
        data: {
          workspaceId,
          name: workflow.name,
          description: `Installed from ${pack.name}`,
          status: "ACTIVE",
          trigger: asJsonObject(workflow.trigger),
          conditions: asJsonArray(workflow.conditions ?? []),
          actions: asJsonArray(workflow.actions ?? [])
        }
      });
    }

    const templates = Array.isArray(pack.templates) ? pack.templates : [];
    for (const template of templates as any[]) {
      await this.prisma.template.create({
        data: {
          workspaceId,
          businessPackId: pack.id,
          name: template.name,
          category: template.category ?? "general",
          language: template.language ?? "hinglish",
          body: template.body,
          variables: asJsonArray(template.variables ?? []),
          status: "ACTIVE"
        }
      });
    }

    await this.prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        crmStages: asJson(pack.crmStages),
        aiSettings: asJsonObject({
          businessPack: pack.slug,
          prompts: pack.aiPrompts,
          followUpLogic: pack.followUpLogic
        })
      }
    });

    return {
      activation,
      pack,
      installed: {
        workflows: workflows.length,
        templates: templates.length
      }
    };
  }
}
