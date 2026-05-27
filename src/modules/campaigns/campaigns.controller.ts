import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { CampaignsService } from "./campaigns.service";
import { CreateCampaignDto } from "./dto/create-campaign.dto";
import { GenerateCampaignDto } from "./dto/generate-campaign.dto";
import { ScheduleCampaignDto } from "./dto/schedule-campaign.dto";

@ApiTags("campaigns")
@ApiBearerAuth()
@Controller("campaigns")
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.campaigns.list(user.workspaceId);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCampaignDto) {
    return this.campaigns.create(user.workspaceId, dto);
  }

  @Post("generate")
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateCampaignDto) {
    return this.campaigns.generate(user.workspaceId, dto);
  }

  @Post(":id/schedule")
  schedule(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: ScheduleCampaignDto) {
    return this.campaigns.schedule(user.workspaceId, id, dto.scheduledAt);
  }
}
