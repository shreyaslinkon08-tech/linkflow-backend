import { Body, Controller, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { TranscribeDto } from "./dto/transcribe.dto";
import { VoiceService } from "./voice.service";

@ApiTags("voice")
@ApiBearerAuth()
@Controller("voice")
export class VoiceController {
  constructor(private readonly voice: VoiceService) {}

  @Post("transcribe")
  transcribe(@Body() dto: TranscribeDto) {
    return this.voice.transcribe(dto.mediaUrl, dto.languageHint);
  }
}
