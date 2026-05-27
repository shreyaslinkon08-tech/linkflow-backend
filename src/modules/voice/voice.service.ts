import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class VoiceService {
  constructor(private readonly config: ConfigService) {}

  async transcribe(mediaUrl: string, languageHint?: string) {
    const provider = this.config.get<string>("VOICE_STT_PROVIDER", "mock");
    if (provider === "groq" && this.config.get("GROQ_API_KEY")) {
      return {
        text: "Voice transcription provider is configured. Download and multipart upload will be wired in the live integration pass.",
        language: languageHint ?? "auto",
        confidence: 0.7,
        provider
      };
    }

    return {
      text: "Mock transcription: customer is asking for pricing and available slots.",
      language: languageHint ?? "Hinglish",
      confidence: 0.82,
      provider: "mock",
      mediaUrl
    };
  }

  async synthesize(text: string, language = "Hinglish") {
    const provider = this.config.get<string>("VOICE_TTS_PROVIDER", "mock");
    return {
      audioUrl: `mock://tts/${encodeURIComponent(text.slice(0, 40))}`,
      language,
      provider
    };
  }
}
