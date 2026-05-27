import { Body, Controller, Get, Patch } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { UpdateAiSettingsDto } from "./dto/update-ai-settings.dto";
import { UpdateBusinessSettingsDto } from "./dto/update-business-settings.dto";
import { SettingsService } from "./settings.service";

@ApiTags("settings")
@ApiBearerAuth()
@Controller("settings")
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get("business")
  business(@CurrentUser() user: AuthenticatedUser) {
    return this.settings.business(user.organizationId, user.workspaceId);
  }

  @Patch("business")
  updateBusiness(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateBusinessSettingsDto) {
    return this.settings.updateBusiness(user.organizationId, user.workspaceId, dto);
  }

  @Get("ai")
  ai(@CurrentUser() user: AuthenticatedUser) {
    return this.settings.ai(user.workspaceId);
  }

  @Patch("ai")
  updateAi(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateAiSettingsDto) {
    return this.settings.updateAi(user.workspaceId, dto);
  }
}
