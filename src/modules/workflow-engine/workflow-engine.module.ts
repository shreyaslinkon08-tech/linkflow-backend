import { Module } from "@nestjs/common";
import { QueueModule } from "@/queue/queue.module";
import { AiModule } from "../ai/ai.module";
import { CrmModule } from "../crm/crm.module";
import { InboxModule } from "../inbox/inbox.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { WorkflowEngineController } from "./workflow-engine.controller";
import { WorkflowEngineService } from "./workflow-engine.service";
import { WorkflowProcessor } from "./workflow.processor";

@Module({
  imports: [QueueModule, AiModule, CrmModule, InboxModule, NotificationsModule],
  controllers: [WorkflowEngineController],
  providers: [WorkflowEngineService, WorkflowProcessor],
  exports: [WorkflowEngineService]
})
export class WorkflowEngineModule {}
