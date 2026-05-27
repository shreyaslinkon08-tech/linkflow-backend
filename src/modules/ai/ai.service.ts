import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "@/database/prisma.service";

export interface GenerateReplyInput {
  customerMessage: string;
  context?: string[];
  tone?: string;
  language?: string;
  businessType?: string;
  goal?: string;
}

export interface CampaignGenerationInput {
  prompt: string;
  businessType?: string;
  audience?: string;
  language?: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService
  ) {}

  async generateReply(workspaceId: string, input: GenerateReplyInput) {
    const startedAt = Date.now();
    const provider = this.providerName();

    try {
      const response = provider === "groq" ? await this.groqChat(input) : this.mockReply(input);
      await this.log(workspaceId, provider, input.customerMessage, response.text, Date.now() - startedAt);
      return response;
    } catch (error) {
      this.logger.warn(`AI provider failed, falling back to mock: ${error instanceof Error ? error.message : "unknown"}`);
      const response = this.mockReply(input);
      await this.log(workspaceId, "mock-fallback", input.customerMessage, response.text, Date.now() - startedAt, "fallback");
      return response;
    }
  }

  async generateCampaign(workspaceId: string, input: CampaignGenerationInput) {
    const startedAt = Date.now();
    const provider = this.providerName();
    const text = provider === "groq"
      ? (await this.groqCampaign(input)).text
      : this.mockCampaign(input).text;

    await this.log(workspaceId, provider, input.prompt, text, Date.now() - startedAt);

    return {
      copy: text,
      cta: "Reply YES to know more",
      audienceSuggestions: ["Hot leads", "Interested leads", "Inactive leads from last 7 days"],
      followUpSequence: [
        { delayHours: 24, message: "Sir/Ma'am, offer ke baare mein koi help chahiye?" },
        { delayHours: 72, message: "Last reminder: slots limited hain. Interested ho toh YES reply kar dijiye." }
      ]
    };
  }

  detectLanguage(text: string) {
    const devanagari = /[\u0900-\u097F]/.test(text);
    const hinglishWords = /\b(kya|hai|nahi|karna|chahiye|price|fees|trial|offer)\b/i.test(text);
    if (devanagari) return "Hindi";
    if (hinglishWords) return "Hinglish";
    return "English";
  }

  detectIntent(text: string) {
    const lower = text.toLowerCase();
    if (/(price|fees|cost|kitna|membership|rate)/.test(lower)) return "pricing";
    if (/(book|appointment|slot|visit|demo|trial)/.test(lower)) return "booking";
    if (/(refund|cancel|problem|issue|complaint)/.test(lower)) return "support";
    return "general";
  }

  analyzeSentiment(text: string) {
    const lower = text.toLowerCase();
    if (/(angry|bad|not happy|bekar|complaint|problem)/.test(lower)) return "negative";
    if (/(great|good|interested|yes|thanks|acha)/.test(lower)) return "positive";
    return "neutral";
  }

  private providerName() {
    const provider = this.config.get<string>("AI_PROVIDER", "mock");
    if (provider === "groq" && this.config.get("GROQ_API_KEY")) return "groq";
    return "mock";
  }

  private mockReply(input: GenerateReplyInput) {
    const language = input.language ?? this.detectLanguage(input.customerMessage);
    const intent = this.detectIntent(input.customerMessage);
    const tone = input.tone ?? "Friendly";

    const base =
      intent === "pricing"
        ? "Sure, pricing details share kar deta hu. Aapka requirement bata dijiye, best plan suggest kar dunga."
        : intent === "booking"
          ? "Bilkul, booking help kar deta hu. Aapko kaunsa day/time comfortable rahega?"
          : "Sure, main help kar deta hu. Aap thoda detail bata dijiye.";

    return {
      text: base,
      language,
      intent,
      sentiment: this.analyzeSentiment(input.customerMessage),
      tone,
      provider: "mock"
    };
  }

  private mockCampaign(input: CampaignGenerationInput) {
    return {
      text: `*${input.prompt}*\n\nHi! Aapke liye special offer live hai. Limited slots available hain, aur ye local customers ke liye best deal hai.\n\nReply *YES* and our team will help you right away.`
    };
  }

  private async groqChat(input: GenerateReplyInput) {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.get<string>("GROQ_API_KEY")}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: this.config.get<string>("GROQ_CHAT_MODEL"),
        messages: [
          {
            role: "system",
            content:
              "You are LinkFlow, a warm Indian WhatsApp business assistant. Keep replies short, local, conversational, and helpful. Prefer natural Hinglish when appropriate."
          },
          {
            role: "user",
            content: JSON.stringify(input)
          }
        ],
        temperature: 0.6
      })
    });

    if (!response.ok) throw new Error(`Groq request failed: ${response.status}`);
    const json = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    return {
      text: json.choices?.[0]?.message?.content ?? this.mockReply(input).text,
      language: input.language ?? this.detectLanguage(input.customerMessage),
      intent: this.detectIntent(input.customerMessage),
      sentiment: this.analyzeSentiment(input.customerMessage),
      provider: "groq"
    };
  }

  private async groqCampaign(input: CampaignGenerationInput) {
    const result = await this.groqChat({
      customerMessage: `Create a WhatsApp campaign for: ${input.prompt}`,
      businessType: input.businessType,
      language: input.language,
      goal: "campaign_generation"
    });
    return { text: result.text };
  }

  private async log(
    workspaceId: string,
    provider: string,
    prompt: string,
    response: string,
    latencyMs: number,
    status = "success"
  ) {
    await this.prisma.aiLog.create({
      data: {
        workspaceId,
        provider,
        model: provider === "groq" ? this.config.get<string>("GROQ_CHAT_MODEL") : "mock-local",
        prompt,
        response,
        latencyMs,
        status
      }
    });
  }
}
