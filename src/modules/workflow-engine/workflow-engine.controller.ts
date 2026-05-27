import { Body, Controller, Get, Param, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { CreateWorkflowDto } from "./dto/create-workflow.dto";
import { RunWorkflowTestDto } from "./dto/run-workflow-test.dto";
import { UpdateWorkflowDto } from "./dto/update-workflow.dto";
import { WorkflowEngineService } from "./workflow-engine.service";

@ApiTags("workflows")
@ApiBearerAuth()
@Controller("workflows")
export class WorkflowEngineController {
  constructor(private readonly workflows: WorkflowEngineService) {}

  @Get("catalog")
  catalog() {
    return this.workflows.catalog();
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.workflows.list(user.workspaceId);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWorkflowDto) {
    return this.workflows.create(user.workspaceId, user.userId, dto);
  }

  @Patch(":id")
  update(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: UpdateWorkflowDto) {
    return this.workflows.update(user.workspaceId, id, dto);
  }

  @Post(":id/run-test")
  runTest(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: RunWorkflowTestDto) {
    return this.workflows.runTest(user.workspaceId, id, dto.input ?? {});
  }
}
