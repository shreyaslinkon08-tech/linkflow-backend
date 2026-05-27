import { Injectable } from "@nestjs/common";
import { DEFAULT_AI_SETTINGS } from "@/common/constants/defaults";
import { asJsonObject } from "@/common/utils/prisma-json";
import { PrismaService } from "@/database/prisma.service";
import { UpdateAiSettingsDto } from "./dto/update-ai-settings.dto";
import { UpdateBusinessSettingsDto } from "./dto/update-business-settings.dto";

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async business(organizationId: string, workspaceId: string) {
    const [organization, workspace] = await Promise.all([
      this.prisma.organization.findUnique({ where: { id: organizationId } }),
      this.prisma.workspace.findUnique({ where: { id: workspaceId }, include: { whatsappConnection: true } })
    ]);
    return { organization, workspace };
  }

  async updateBusiness(organizationId: string, workspaceId: string, dto: UpdateBusinessSettingsDto) {
    const [organization, workspace] = await Promise.all([
      this.prisma.organization.update({
        where: { id: organizationId },
        data: {
          name: dto.businessName,
          businessType: dto.businessType,
          phone: dto.phone,
          timezone: dto.timezone
        }
      }),
      this.prisma.workspace.update({
        where: { id: workspaceId },
        data: {
          name: dto.businessName,
          whatsappNumber: dto.phone,
          businessSettings: asJsonObject(dto)
        }
      })
    ]);
    return { organization, workspace };
  }

  async ai(workspaceId: string) {
    const workspace = await this.prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
    return workspace.aiSettings;
  }

  async updateAi(workspaceId: string, dto: UpdateAiSettingsDto) {
    const workspace = await this.prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
    const current = typeof workspace.aiSettings === "object" && workspace.aiSettings ? workspace.aiSettings : {};
    return this.prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        aiSettings: asJsonObject({ ...DEFAULT_AI_SETTINGS, ...(current as Record<string, unknown>), ...dto }),
        languages: dto.languages
      }
    });
  }
}
