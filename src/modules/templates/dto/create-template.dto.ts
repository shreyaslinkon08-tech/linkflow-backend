import { IsArray, IsOptional, IsString, MinLength } from "class-validator";

export class CreateTemplateDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  category!: string;

  @IsString()
  body!: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsArray()
  variables?: string[];
}
