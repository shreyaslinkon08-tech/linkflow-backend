import { Injectable } from "@nestjs/common";
import { DEFAULT_AI_SETTINGS } from "@/common/constants/defaults";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { asJsonObject } from "@/common/utils/prisma-json";
import { PrismaService } from "@/database/prisma.service";
import { TemplatesService } from "../templates/templates.service";
import { CompleteOnboardingDto } from "./dto/complete-onboarding.dto";

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly templates: TemplatesService
  ) {}

  async complete(user: AuthenticatedUser, dto: CompleteOnboardingDto) {
    await this.prisma.user.update({
      where: { id: user.userId },
      data: { onboardingCompleted: true }
    });

    await this.prisma.organization.update({
      where: { id: user.organizationId },
      data: { businessType: dto.businessType }
    });

    const workspace = await this.prisma.workspace.update({
      where: { id: user.workspaceId },
      data: {
        aiSettings: asJsonObject({
          ...DEFAULT_AI_SETTINGS,
          tone: dto.aiStyle ?? DEFAULT_AI_SETTINGS.tone,
          languages: dto.languages ?? DEFAULT_AI_SETTINGS.languages
        }),
        languages: dto.languages ?? DEFAULT_AI_SETTINGS.languages,
        businessSettings: asJsonObject({ businessType: dto.businessType })
      }
    });

    const packActivation = dto.automationPackSlug
      ? await this.templates.activatePack(user.workspaceId, dto.automationPackSlug)
      : null;

    return {
      onboardingCompleted: true,
      workspace,
      packActivation
    };
  }
}
