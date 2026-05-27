import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { CreateTemplateDto } from "./dto/create-template.dto";
import { TemplatesService } from "./templates.service";

@ApiTags("templates")
@ApiBearerAuth()
@Controller("templates")
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.templates.list(user.workspaceId);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTemplateDto) {
    return this.templates.create(user.workspaceId, dto);
  }

  @Get("business-packs")
  packs() {
    return this.templates.listBusinessPacks();
  }

  @Post("business-packs/:packId/activate")
  activatePack(@CurrentUser() user: AuthenticatedUser, @Param("packId") packId: string) {
    return this.templates.activatePack(user.workspaceId, packId);
  }
}
