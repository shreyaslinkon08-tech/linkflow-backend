import { IsObject, IsOptional } from "class-validator";

export class RunWorkflowTestDto {
  @IsOptional()
  @IsObject()
  input?: Record<string, unknown>;
}
