import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { SendMessageDto } from "./dto/send-message.dto";
import { InboxService } from "./inbox.service";

@ApiTags("inbox")
@ApiBearerAuth()
@Controller("inbox")
export class InboxController {
  constructor(private readonly inbox: InboxService) {}

  @Get("conversations")
  conversations(@CurrentUser() user: AuthenticatedUser) {
    return this.inbox.listConversations(user.workspaceId);
  }

  @Get("conversations/:id/messages")
  messages(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.inbox.listMessages(user.workspaceId, id);
  }

  @Post("conversations/:id/messages")
  send(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string, @Body() dto: SendMessageDto) {
    return this.inbox.createOutboundMessage(user.workspaceId, id, dto.text, dto.aiGenerated ?? false);
  }
}
