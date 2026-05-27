import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { CrmModule } from "../crm/crm.module";
import { InboxModule } from "../inbox/inbox.module";
import { WhatsAppController } from "./whatsapp.controller";
import { WhatsAppService } from "./whatsapp.service";

@Module({
  imports: [AiModule, CrmModule, InboxModule],
  controllers: [WhatsAppController],
  providers: [WhatsAppService],
  exports: [WhatsAppService]
})
export class WhatsAppModule {}
