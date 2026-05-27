import { WhatsAppService } from "./whatsapp.service";

describe("WhatsAppService", () => {
  const config = { get: jest.fn((key: string) => (key === "WHATSAPP_VERIFY_TOKEN" ? "verify" : undefined)) };
  const prisma = {
    message: { updateMany: jest.fn() },
    whatsAppConnection: { findFirst: jest.fn() }
  };
  const crm = {};
  const inbox = {};
  const ai = {};
  const events = {};

  it("accepts the configured webhook verify token", () => {
    const service = new WhatsAppService(config as any, prisma as any, crm as any, inbox as any, ai as any, events as any);
    expect(service.verifyWebhook("subscribe", "verify", "challenge-code")).toBe("challenge-code");
  });

  it("parses incoming Meta WhatsApp text messages", () => {
    const service = new WhatsAppService(config as any, prisma as any, crm as any, inbox as any, ai as any, events as any);
    const parsed = (service as any).parseMessages({
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: "phone_1" },
                contacts: [{ wa_id: "919876543210", profile: { name: "Rahul" } }],
                messages: [{ id: "wamid.1", from: "919876543210", type: "text", text: { body: "price?" } }]
              }
            }
          ]
        }
      ]
    });

    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      phoneNumberId: "phone_1",
      from: "+919876543210",
      name: "Rahul",
      type: "TEXT",
      text: "price?"
    });
  });
});
