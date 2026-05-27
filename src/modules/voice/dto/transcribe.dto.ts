import { IsOptional, IsString } from "class-validator";

export class TranscribeDto {
  @IsString()
  mediaUrl!: string;

  @IsOptional()
  @IsString()
  languageHint?: string;
}
