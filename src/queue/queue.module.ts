import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";

@Module({
  imports: [
    BullModule.registerQueue(
      { name: "workflow" },
      { name: "messages" },
      { name: "campaigns" }
    )
  ],
  exports: [BullModule]
})
export class QueueModule {}
