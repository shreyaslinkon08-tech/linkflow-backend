import { z } from "zod";

export const workflowTriggerSchema = z.object({
  type: z.enum([
    "message_received",
    "lead_created",
    "inactivity_detected",
    "payment_completed",
    "appointment_booked",
    "followup_expired",
    "campaign_clicked",
    "tag_added"
  ]),
  config: z.record(z.string(), z.unknown()).optional()
});

export const workflowConditionSchema = z.object({
  type: z.enum([
    "keyword",
    "AI_intent_detection",
    "language_detection",
    "sentiment_analysis",
    "lead_stage",
    "inactivity_duration",
    "lead_score",
    "CRM_status"
  ]),
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
  minutes: z.number().optional(),
  operator: z.enum(["equals", "contains", "gte", "lte"]).optional()
});

export const workflowActionSchema = z.object({
  type: z.enum([
    "send_message",
    "send_template",
    "AI_generate_reply",
    "assign_team_member",
    "add_tag",
    "remove_tag",
    "notify_team",
    "webhook_call",
    "create_followup",
    "schedule_message",
    "send_payment_link",
    "escalate_to_human"
  ]),
  message: z.string().optional(),
  template: z.string().optional(),
  tag: z.string().optional(),
  goal: z.string().optional(),
  assigneeId: z.string().optional(),
  url: z.string().optional(),
  delayMinutes: z.number().optional(),
  metadata: z.record(z.string(), z.unknown()).optional()
});

export const workflowNodeSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    "trigger.message_received",
    "trigger.lead_created",
    "trigger.inactivity_detected",
    "trigger.tag_added",
    "condition.keyword",
    "condition.ai_intent",
    "condition.language",
    "condition.sentiment",
    "condition.lead_stage",
    "condition.lead_score",
    "condition.inactivity_duration",
    "action.send_message",
    "action.send_template",
    "action.ai_reply",
    "action.assign_team_member",
    "action.add_tag",
    "action.remove_tag",
    "action.notify_team",
    "action.webhook_call",
    "action.create_followup",
    "action.schedule_message",
    "action.send_payment_link",
    "action.escalate_to_human",
    "utility.wait",
    "utility.set_variable",
    "utility.noop"
  ]),
  name: z.string().optional(),
  config: z.record(z.string(), z.unknown()).default({}),
  position: z.record(z.string(), z.unknown()).optional()
});

export const workflowEdgeSchema = z.object({
  id: z.string().optional(),
  from: z.string().min(1),
  to: z.string().min(1),
  condition: z.enum(["always", "true", "false", "success", "error"]).default("always")
});

export const workflowGraphSchema = z.object({
  nodes: z.array(workflowNodeSchema).default([]),
  edges: z.array(workflowEdgeSchema).default([]),
  settings: z.object({
    maxNodes: z.number().int().positive().max(250).default(50),
    timeoutMs: z.number().int().positive().max(120000).default(30000)
  }).partial().default({})
});

export const workflowDefinitionSchema = z.object({
  trigger: workflowTriggerSchema,
  conditions: z.array(workflowConditionSchema).default([]),
  actions: z.array(workflowActionSchema).default([]),
  nodes: z.array(workflowNodeSchema).optional(),
  edges: z.array(workflowEdgeSchema).optional(),
  settings: workflowGraphSchema.shape.settings.optional()
});

export type WorkflowTrigger = z.infer<typeof workflowTriggerSchema>;
export type WorkflowCondition = z.infer<typeof workflowConditionSchema>;
export type WorkflowAction = z.infer<typeof workflowActionSchema>;
export type WorkflowNode = z.infer<typeof workflowNodeSchema>;
export type WorkflowEdge = z.infer<typeof workflowEdgeSchema>;
export type WorkflowGraph = z.infer<typeof workflowGraphSchema>;
