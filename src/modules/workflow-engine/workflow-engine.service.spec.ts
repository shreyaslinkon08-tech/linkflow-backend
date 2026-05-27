import { WorkflowEngineService } from "./workflow-engine.service";

describe("WorkflowEngineService", () => {
  const prisma = {
    lead: { findFirst: jest.fn() },
    workflowRunLog: { create: jest.fn() },
    workflowRun: { update: jest.fn() }
  };
  const queue = { add: jest.fn() };
  const ai = {
    detectIntent: jest.fn(() => "pricing"),
    detectLanguage: jest.fn(() => "Hinglish"),
    analyzeSentiment: jest.fn(() => "positive")
  };
  const crm = {};
  const inbox = { createOutboundMessage: jest.fn() };
  const notifications = { create: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  function service() {
    return new WorkflowEngineService(
      prisma as any,
      queue as any,
      ai as any,
      crm as any,
      inbox as any,
      notifications as any
    );
  }

  it("passes keyword and AI intent conditions", async () => {
    await expect(
      service().evaluateConditions(
        "workspace_1",
        [
          { type: "keyword", value: "price" },
          { type: "AI_intent_detection", value: "pricing" }
        ],
        { text: "price bata do" }
      )
    ).resolves.toBe(true);
  });

  it("fails when a required keyword is missing", async () => {
    await expect(
      service().evaluateConditions("workspace_1", [{ type: "keyword", value: "trial" }], {
        text: "fees kya hai?"
      })
    ).resolves.toBe(false);
  });

  it("executes an n8n-style graph with variables, branching, and interpolation", async () => {
    inbox.createOutboundMessage.mockResolvedValue({ id: "message_1" });
    const graph = {
      nodes: [
        { id: "start", type: "trigger.message_received", config: {} },
        { id: "set_offer", type: "utility.set_variable", config: { key: "offer", value: "trial" } },
        { id: "has_price", type: "condition.keyword", config: { keyword: "price" } },
        {
          id: "send_price",
          type: "action.send_message",
          config: { message: "Hi {{lead.name}}, {{variables.offer}} pricing bhej raha hu." }
        },
        {
          id: "fallback",
          type: "action.send_message",
          config: { message: "Hi {{lead.name}}, kaise help karu?" }
        }
      ],
      edges: [
        { from: "start", to: "set_offer" },
        { from: "set_offer", to: "has_price" },
        { from: "has_price", to: "send_price", condition: "true" },
        { from: "has_price", to: "fallback", condition: "false" }
      ],
      settings: { maxNodes: 10 }
    };

    const result = await (service() as any).executeGraph(
      graph,
      {
        runId: "run_1",
        workflowId: "workflow_1",
        workspaceId: "workspace_1",
        triggerType: "message_received",
        input: { conversationId: "conversation_1", text: "price?", lead: { name: "Rahul" } }
      },
      Date.now()
    );

    expect(result.visited).toEqual(["start", "set_offer", "has_price", "send_price"]);
    expect(inbox.createOutboundMessage).toHaveBeenCalledWith(
      "workspace_1",
      "conversation_1",
      "Hi Rahul, trial pricing bhej raha hu.",
      false
    );
  });

  it("pauses graph execution on wait nodes and queues a delayed resume", async () => {
    prisma.workflowRun.update.mockResolvedValue({ id: "run_1", status: "WAITING" });
    const graph = {
      nodes: [
        { id: "start", type: "trigger.message_received", config: {} },
        { id: "wait", type: "utility.wait", config: { seconds: 5 } },
        { id: "reply", type: "action.send_message", config: { message: "Following up" } }
      ],
      edges: [
        { from: "start", to: "wait" },
        { from: "wait", to: "reply" }
      ],
      settings: { maxNodes: 10 }
    };

    const result = await (service() as any).executeGraph(
      graph,
      {
        runId: "run_1",
        workflowId: "workflow_1",
        workspaceId: "workspace_1",
        triggerType: "message_received",
        input: { conversationId: "conversation_1", text: "hello" }
      },
      Date.now()
    );

    expect(result.waiting).toBe(true);
    expect(queue.add).toHaveBeenCalledWith(
      "workflow.execute",
      expect.objectContaining({ resume: expect.objectContaining({ nodeIds: ["reply"] }) }),
      expect.objectContaining({ delay: 5000 })
    );
    expect(prisma.workflowRun.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: "WAITING" }) })
    );
  });
});
