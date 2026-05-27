import { IsArray, IsOptional, IsString } from "class-validator";

export class GenerateReplyDto {
  @IsString()
  message!: string;

  @IsOptional()
  @IsString()
  businessType?: string;

  @IsOptional()
  @IsString()
  tone?: string;

  @IsOptional()
  @IsArray()
  context?: string[];
}
