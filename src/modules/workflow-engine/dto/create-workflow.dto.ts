import { IsArray, IsObject, IsOptional, IsString, MinLength } from "class-validator";

export class CreateWorkflowDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsObject()
  trigger!: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  conditions?: Array<Record<string, unknown>>;

  @IsOptional()
  @IsArray()
  actions?: Array<Record<string, unknown>>;

  @IsOptional()
  @IsArray()
  nodes?: Array<Record<string, unknown>>;

  @IsOptional()
  @IsArray()
  edges?: Array<Record<string, unknown>>;

  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  status?: "DRAFT" | "ACTIVE" | "INACTIVE";
}
