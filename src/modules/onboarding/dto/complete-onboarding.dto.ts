import { IsArray, IsOptional, IsString } from "class-validator";

export class CompleteOnboardingDto {
  @IsOptional()
  @IsString()
  businessType?: string;

  @IsOptional()
  @IsString()
  automationPackSlug?: string;

  @IsOptional()
  @IsString()
  aiStyle?: string;

  @IsOptional()
  @IsArray()
  languages?: string[];
}
