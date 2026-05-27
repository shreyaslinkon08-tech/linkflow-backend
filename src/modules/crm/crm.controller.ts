import { Body, Controller, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { CreateLeadDto } from "./dto/create-lead.dto";
import { UpdateLeadDto } from "./dto/update-lead.dto";
import { CrmService } from "./crm.service";

@ApiTags("crm")
@ApiBearerAuth()
@Controller("crm")
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get("leads")
  listLeads(@CurrentUser() user: AuthenticatedUser, @Query("stage") stage?: string) {
    return this.crm.listLeads(user.workspaceId, stage);
  }

  @Post("leads")
  createLead(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLeadDto) {
    return this.crm.createLead(user.workspaceId, dto);
  }

  @Patch("leads/:id")
  updateLead(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateLeadDto) {
    return this.crm.updateLead(user.workspaceId, id, dto);
  }
}
