import { AiService } from "./ai.service";

describe("AiService", () => {
  const prisma = {
    aiLog: { create: jest.fn().mockResolvedValue({}) }
  };
  const config = {
    get: jest.fn((key: string, fallback?: string) => {
      const values: Record<string, string> = { AI_PROVIDER: "mock" };
      return values[key] ?? fallback;
    })
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("generates deterministic local replies without external credentials", async () => {
    const service = new AiService(config as any, prisma as any);
    const result = await service.generateReply("workspace_1", {
      customerMessage: "Can I get membership price?",
      tone: "Friendly"
    });

    expect(result.intent).toBe("pricing");
    expect(result.language).toBe("Hinglish");
    expect(result.text).toContain("pricing");
    expect(prisma.aiLog.create).toHaveBeenCalled();
  });

  it("detects Hinglish conversational intent", () => {
    const service = new AiService(config as any, prisma as any);
    expect(service.detectLanguage("fees kya hai?")).toBe("Hinglish");
    expect(service.detectIntent("demo class book karna hai")).toBe("booking");
  });
});
