import { IsDateString, IsOptional, IsString, MinLength } from "class-validator";

export class CreateCampaignDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  prompt?: string;

  @IsOptional()
  @IsString()
  copy?: string;

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
}
