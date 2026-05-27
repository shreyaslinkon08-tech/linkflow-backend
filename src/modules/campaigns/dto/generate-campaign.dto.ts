import { IsOptional, IsString, MinLength } from "class-validator";

export class GenerateCampaignDto {
  @IsString()
  @MinLength(3)
  prompt!: string;

  @IsOptional()
  @IsString()
  businessType?: string;

  @IsOptional()
  @IsString()
  audience?: string;

  @IsOptional()
  @IsString()
  language?: string;
}
