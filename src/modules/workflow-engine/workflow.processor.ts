import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Job } from "bullmq";
import { WorkflowEngineService, WorkflowJob } from "./workflow-engine.service";

@Processor("workflow")
export class WorkflowProcessor extends WorkerHost {
  constructor(private readonly engine: WorkflowEngineService) {
    super();
  }

  async process(job: Job<WorkflowJob>) {
    if (job.name !== "workflow.execute") return;
    return this.engine.executeRun(job.data);
  }
}
