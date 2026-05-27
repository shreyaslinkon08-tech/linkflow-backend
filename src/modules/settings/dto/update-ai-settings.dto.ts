import { IsArray, IsBoolean, IsOptional, IsString } from "class-validator";

export class UpdateAiSettingsDto {
  @IsOptional()
  @IsString()
  assistantName?: string;

  @IsOptional()
  @IsString()
  tone?: string;

  @IsOptional()
  @IsArray()
  languages?: string[];

  @IsOptional()
  @IsBoolean()
  humanHandoffEnabled?: boolean;
}
