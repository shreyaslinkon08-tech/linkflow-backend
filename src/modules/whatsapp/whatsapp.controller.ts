import { Body, Controller, Get, Headers, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { Public } from "@/common/decorators/public.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { SendWhatsAppMessageDto } from "./dto/send-whatsapp-message.dto";
import { WhatsAppService } from "./whatsapp.service";

@ApiTags("whatsapp")
@Controller("whatsapp")
export class WhatsAppController {
  constructor(private readonly whatsapp: WhatsAppService) {}

  @Public()
  @Get("webhook")
  verifyWebhook(
    @Query("hub.mode") mode?: string,
    @Query("hub.verify_token") token?: string,
    @Query("hub.challenge") challenge?: string
  ) {
    return this.whatsapp.verifyWebhook(mode, token, challenge);
  }

  @Public()
  @Post("webhook")
  receiveWebhook(@Body() body: Record<string, unknown>, @Headers("x-hub-signature-256") signature?: string) {
    return this.whatsapp.receiveWebhook(body, signature);
  }

  @ApiBearerAuth()
  @Post("messages")
  sendMessage(@CurrentUser() user: AuthenticatedUser, @Body() dto: SendWhatsAppMessageDto) {
    return this.whatsapp.sendTextMessage(user.workspaceId, dto.to, dto.text, dto.conversationId);
  }
}
