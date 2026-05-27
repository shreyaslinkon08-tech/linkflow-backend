import { Body, Controller, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { GenerateReplyDto } from "./dto/generate-reply.dto";
import { AiService } from "./ai.service";

@ApiTags("ai")
@ApiBearerAuth()
@Controller("ai")
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Post("reply")
  generateReply(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateReplyDto) {
    return this.ai.generateReply(user.workspaceId, {
      customerMessage: dto.message,
      context: dto.context ?? [],
      tone: dto.tone ?? "Friendly",
      businessType: dto.businessType
    });
  }
}
