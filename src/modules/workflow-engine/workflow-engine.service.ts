import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { OnEvent } from "@nestjs/event-emitter";
import { Queue } from "bullmq";
import { asJsonArray, asJsonObject } from "@/common/utils/prisma-json";
import { PrismaService } from "@/database/prisma.service";
import { AiService } from "../ai/ai.service";
import { CrmService } from "../crm/crm.service";
import { InboxService } from "../inbox/inbox.service";
import { NotificationsService } from "../notifications/notifications.service";
import { CreateWorkflowDto } from "./dto/create-workflow.dto";
import { UpdateWorkflowDto } from "./dto/update-workflow.dto";
import {
  WorkflowAction,
  WorkflowCondition,
  WorkflowGraph,
  WorkflowNode,
  workflowDefinitionSchema,
  workflowGraphSchema
} from "./schemas/workflow.schema";

export interface WorkflowJob {
  runId: string;
  workflowId: string;
  workspaceId: string;
  triggerType?: string;
  input: Record<string, any>;
  resume?: {
    nodeIds: string[];
    variables: Record<string, unknown>;
  };
}

interface WorkflowContext {
  workspaceId: string;
  runId: string;
  input: Record<string, any>;
  variables: Record<string, unknown>;
  results: Record<string, unknown>;
  startedAt: number;
}

@Injectable()
export class WorkflowEngineService {
  private readonly logger = new Logger(WorkflowEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue("workflow") private readonly workflowQueue: Queue<WorkflowJob>,
    private readonly ai: AiService,
    private readonly crm: CrmService,
    private readonly inbox: InboxService,
    private readonly notifications: NotificationsService
  ) {}

  list(workspaceId: string) {
    return this.prisma.workflow.findMany({
      where: { workspaceId },
      include: { runs: { orderBy: { createdAt: "desc" }, take: 3 } },
      orderBy: { updatedAt: "desc" }
    });
  }

  catalog() {
    return {
      triggers: [
        { type: "trigger.message_received", label: "Customer sends WhatsApp message" },
        { type: "trigger.lead_created", label: "New lead is created" },
        { type: "trigger.inactivity_detected", label: "Lead becomes inactive" },
        { type: "trigger.tag_added", label: "Tag is added to lead" }
      ],
      conditions: [
        { type: "condition.keyword", label: "Message contains keyword", outputs: ["true", "false"] },
        { type: "condition.ai_intent", label: "AI detects intent", outputs: ["true", "false"] },
        { type: "condition.language", label: "Detected language matches", outputs: ["true", "false"] },
        { type: "condition.sentiment", label: "Sentiment matches", outputs: ["true", "false"] },
        { type: "condition.lead_stage", label: "Lead stage matches", outputs: ["true", "false"] },
        { type: "condition.lead_score", label: "Lead score matches", outputs: ["true", "false"] },
        { type: "condition.inactivity_duration", label: "Inactive for duration", outputs: ["true", "false"] }
      ],
      actions: [
        { type: "action.send_message", label: "Send WhatsApp message" },
        { type: "action.send_template", label: "Send approved template" },
        { type: "action.ai_reply", label: "Generate and send AI reply" },
        { type: "action.add_tag", label: "Add CRM tag" },
        { type: "action.remove_tag", label: "Remove CRM tag" },
        { type: "action.notify_team", label: "Notify team" },
        { type: "action.escalate_to_human", label: "Escalate to human" },
        { type: "action.create_followup", label: "Create follow-up" },
        { type: "action.schedule_message", label: "Schedule message" },
        { type: "action.send_payment_link", label: "Send payment link" },
        { type: "action.webhook_call", label: "Call webhook" }
      ],
      utilities: [
        { type: "utility.wait", label: "Wait before continuing" },
        { type: "utility.set_variable", label: "Set variable" },
        { type: "utility.noop", label: "No operation" }
      ],
      expressions: {
        syntax: "{{path.to.value}}",
        examples: ["{{lead.name}}", "{{text}}", "{{variables.offerName}}"]
      }
    };
  }

  create(workspaceId: string, userId: string, dto: CreateWorkflowDto) {
    this.validateDefinition(dto.trigger, dto.conditions ?? [], dto.actions ?? [], dto.nodes, dto.edges, dto.settings);
    return this.prisma.workflow.create({
      data: {
        workspaceId,
        createdById: userId,
        name: dto.name,
        description: dto.description,
        status: dto.status ?? "ACTIVE",
        trigger: asJsonObject(dto.trigger),
        conditions: asJsonArray(dto.conditions ?? []),
        actions: asJsonArray(dto.actions ?? []),
        graph: asJsonObject(this.buildGraph(dto.nodes, dto.edges, dto.settings))
      }
    });
  }

  async update(workspaceId: string, id: string, dto: UpdateWorkflowDto) {
    const existing = await this.prisma.workflow.findFirst({ where: { id, workspaceId } });
    if (!existing) throw new NotFoundException("Workflow not found");

    this.validateDefinition(
      dto.trigger ?? existing.trigger as Record<string, unknown>,
      dto.conditions ?? existing.conditions as Array<Record<string, unknown>>,
      dto.actions ?? existing.actions as Array<Record<string, unknown>>,
      dto.nodes,
      dto.edges,
      dto.settings
    );

    return this.prisma.workflow.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        status: dto.status,
        trigger: dto.trigger ? asJsonObject(dto.trigger) : undefined,
        conditions: dto.conditions ? asJsonArray(dto.conditions) : undefined,
        actions: dto.actions ? asJsonArray(dto.actions) : undefined,
        graph: dto.nodes || dto.edges || dto.settings
          ? asJsonObject(this.buildGraph(dto.nodes, dto.edges, dto.settings, existing.graph))
          : undefined,
        version: { increment: 1 }
      }
    });
  }

  async runTest(workspaceId: string, workflowId: string, input: Record<string, unknown>) {
    const workflow = await this.prisma.workflow.findFirst({ where: { id: workflowId, workspaceId } });
    if (!workflow) throw new NotFoundException("Workflow not found");

    const run = await this.prisma.workflowRun.create({
      data: {
        workflowId,
        workspaceId,
        triggerType: "manual_test",
        input: asJsonObject(input)
      }
    });

    return this.executeRun({ runId: run.id, workflowId, workspaceId, triggerType: "manual_test", input });
  }

  @OnEvent("whatsapp.message_received")
  async handleWhatsAppMessage(payload: Record<string, any>) {
    await this.enqueueTrigger("message_received", payload.workspaceId, payload);
  }

  @OnEvent("crm.lead_created")
  async handleLeadCreated(payload: Record<string, any>) {
    await this.enqueueTrigger("lead_created", payload.workspaceId, payload);
  }

  @OnEvent("crm.tag_added")
  async handleTagAdded(payload: Record<string, any>) {
    await this.enqueueTrigger("tag_added", payload.workspaceId, payload);
  }

  async enqueueTrigger(triggerType: string, workspaceId: string, input: Record<string, any>) {
    const workflows = await this.prisma.workflow.findMany({
      where: { workspaceId, status: "ACTIVE" }
    });

    const matches = workflows.filter((workflow) => this.workflowMatchesTrigger(workflow, triggerType));

    for (const workflow of matches) {
      const run = await this.prisma.workflowRun.create({
        data: {
          workflowId: workflow.id,
          workspaceId,
          triggerType,
          input: asJsonObject(input)
        }
      });

      await this.workflowQueue.add(
        "workflow.execute",
        { runId: run.id, workflowId: workflow.id, workspaceId, triggerType, input },
        {
          attempts: 3,
          backoff: { type: "exponential", delay: 3000 },
          removeOnComplete: 100,
          removeOnFail: 500
        }
      );
    }

    return { enqueued: matches.length };
  }

  private workflowMatchesTrigger(workflow: { trigger: unknown; graph?: unknown }, triggerType: string) {
    const trigger = workflow.trigger as { type?: string };
    if (trigger.type === triggerType) return true;

    const graph = this.parseGraph(workflow.graph);
    return graph.nodes.some((node) => this.nodeTriggerType(node) === triggerType);
  }

  async executeRun(job: WorkflowJob) {
    const startedAt = Date.now();
    const workflow = await this.prisma.workflow.findFirst({
      where: { id: job.workflowId, workspaceId: job.workspaceId }
    });
    if (!workflow) throw new NotFoundException("Workflow not found");

    await this.prisma.workflowRun.update({
      where: { id: job.runId },
      data: { status: "RUNNING", startedAt: new Date(), attempts: { increment: 1 } }
    });

    try {
      await this.log(job.runId, "INFO", "start", `Workflow '${workflow.name}' started`);
      const graph = this.parseGraph(workflow.graph);
      const output = graph.nodes.length
        ? await this.executeGraph(graph, job, startedAt)
        : await this.executeLegacyWorkflow(workflow.conditions as WorkflowCondition[], workflow.actions as WorkflowAction[], job, startedAt);

      if (output.waiting) {
        return output.run;
      }

      await this.prisma.workflow.update({
        where: { id: workflow.id },
        data: {
          stats: {
            lastRunAt: new Date().toISOString(),
            lastStatus: "SUCCEEDED"
          }
        }
      });

      return this.completeRun(job.runId, startedAt, output);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Workflow execution failed";
      await this.log(job.runId, "ERROR", "execute", message);
      await this.prisma.workflowRun.update({
        where: { id: job.runId },
        data: {
          status: "FAILED",
          error: message,
          completedAt: new Date(),
          durationMs: Date.now() - startedAt
        }
      });
      throw error;
    }
  }

  private async executeLegacyWorkflow(
    conditions: WorkflowCondition[],
    actions: WorkflowAction[],
    job: WorkflowJob,
    startedAt: number
  ): Promise<Record<string, unknown>> {
    const conditionsPassed = await this.evaluateConditions(job.workspaceId, conditions, job.input);

    if (!conditionsPassed) {
      await this.log(job.runId, "INFO", "conditions", "Conditions did not match. Workflow skipped.");
      return { skipped: true };
    }

    const actionResults = [];
    for (const action of actions) {
      actionResults.push(await this.executeAction(job.workspaceId, action, job.input, job.runId, {}));
    }

    return { actions: actionResults, durationMs: Date.now() - startedAt };
  }

  private async executeGraph(
    graph: WorkflowGraph,
    job: WorkflowJob,
    startedAt: number
  ): Promise<Record<string, any>> {
    const context: WorkflowContext = {
      workspaceId: job.workspaceId,
      runId: job.runId,
      input: job.input,
      variables: job.resume?.variables ?? {},
      results: {},
      startedAt
    };

    const maxNodes = graph.settings.maxNodes ?? 50;
    const queue = job.resume?.nodeIds?.length ? [...job.resume.nodeIds] : [this.findStartNode(graph, job.triggerType)?.id].filter(Boolean) as string[];
    const visited: string[] = [];

    while (queue.length) {
      if (visited.length >= maxNodes) {
        throw new BadRequestException(`Workflow stopped after ${maxNodes} nodes to prevent an infinite loop`);
      }

      const nodeId = queue.shift()!;
      const node = graph.nodes.find((candidate) => candidate.id === nodeId);
      if (!node) {
        await this.log(job.runId, "WARN", "graph", `Missing node '${nodeId}'`);
        continue;
      }

      visited.push(node.id);
      const result = await this.executeNode(node, context);
      context.results[node.id] = result;
      await this.log(job.runId, "INFO", node.id, `Node '${node.name ?? node.type}' completed`, {
        type: node.type,
        result
      });

      if (result.wait) {
        const nextNodeIds = this.nextNodeIds(graph, node.id, "success");
        const delayMs = Math.max(0, Number(result.delayMs ?? 0));
        await this.workflowQueue.add(
          "workflow.execute",
          {
            runId: job.runId,
            workflowId: job.workflowId,
            workspaceId: job.workspaceId,
            triggerType: job.triggerType,
            input: job.input,
            resume: { nodeIds: nextNodeIds, variables: context.variables }
          },
          {
            delay: delayMs,
            attempts: 3,
            backoff: { type: "exponential", delay: 3000 },
            removeOnComplete: 100,
            removeOnFail: 500
          }
        );

        const run = await this.prisma.workflowRun.update({
          where: { id: job.runId },
          data: {
            status: "WAITING",
            output: asJsonObject({
              waiting: true,
              resumeAt: new Date(Date.now() + delayMs).toISOString(),
              nextNodeIds,
              variables: context.variables,
              visited
            })
          }
        });
        await this.log(job.runId, "INFO", node.id, `Workflow waiting for ${delayMs}ms`);
        return { waiting: true, run };
      }

      const branch = result.branch === false ? "false" : result.branch === true ? "true" : "success";
      const next = this.nextNodeIds(graph, node.id, branch);
      queue.push(...next);
    }

    return {
      graph: true,
      visited,
      variables: context.variables,
      results: context.results,
      durationMs: Date.now() - startedAt
    };
  }

  async evaluateConditions(workspaceId: string, conditions: WorkflowCondition[], input: Record<string, any>) {
    for (const condition of conditions ?? []) {
      const passed = await this.evaluateCondition(workspaceId, condition, input);
      if (!passed) return false;
    }
    return true;
  }

  private async executeNode(node: WorkflowNode, context: WorkflowContext): Promise<Record<string, any>> {
    if (node.type.startsWith("trigger.")) {
      return { ok: true, trigger: this.nodeTriggerType(node) };
    }

    if (node.type.startsWith("condition.")) {
      const condition = this.conditionFromNode(node);
      return {
        ok: true,
        branch: await this.evaluateCondition(context.workspaceId, condition, context.input)
      };
    }

    if (node.type === "utility.set_variable") {
      const key = String(node.config.key ?? node.config.name ?? "");
      if (!key) throw new BadRequestException("Set variable node requires config.key");
      const rawValue = node.config.value ?? "";
      context.variables[key] = typeof rawValue === "string"
        ? this.renderTemplate(rawValue, context)
        : rawValue;
      return { ok: true, key, value: context.variables[key] };
    }

    if (node.type === "utility.wait") {
      const seconds = Number(node.config.seconds ?? 0);
      const minutes = Number(node.config.minutes ?? node.config.delayMinutes ?? 0);
      const delayMs = Math.max(0, Math.round((seconds + minutes * 60) * 1000));
      return { ok: true, wait: true, delayMs };
    }

    if (node.type === "utility.noop") {
      return { ok: true };
    }

    if (node.type.startsWith("action.")) {
      return this.executeAction(context.workspaceId, this.actionFromNode(node, context), context.input, context.runId, context.variables);
    }

    throw new BadRequestException(`Unsupported workflow node type: ${node.type}`);
  }

  private conditionFromNode(node: WorkflowNode): WorkflowCondition {
    const value = node.config.value ?? node.config.keyword ?? node.config.intent ?? node.config.language ?? node.config.stage ?? node.config.score;
    switch (node.type) {
      case "condition.keyword":
        return { type: "keyword", value: String(value ?? "") };
      case "condition.ai_intent":
        return { type: "AI_intent_detection", value: String(value ?? "") };
      case "condition.language":
        return { type: "language_detection", value: String(value ?? "") };
      case "condition.sentiment":
        return { type: "sentiment_analysis", value: String(value ?? "") };
      case "condition.lead_stage":
        return { type: "lead_stage", value: String(value ?? "") };
      case "condition.lead_score":
        return { type: "lead_score", value: String(value ?? "") };
      case "condition.inactivity_duration":
        return {
          type: "inactivity_duration",
          minutes: Number(node.config.minutes ?? node.config.value ?? 0)
        };
      default:
        throw new BadRequestException(`Unsupported condition node type: ${node.type}`);
    }
  }

  private actionFromNode(node: WorkflowNode, context: WorkflowContext): WorkflowAction {
    const config = node.config;
    const message = typeof config.message === "string" ? this.renderTemplate(config.message, context) : undefined;
    const goal = typeof config.goal === "string" ? this.renderTemplate(config.goal, context) : undefined;

    const base = {
      message,
      template: typeof config.template === "string" ? this.renderTemplate(config.template, context) : undefined,
      tag: typeof config.tag === "string" ? this.renderTemplate(config.tag, context) : undefined,
      goal,
      assigneeId: typeof config.assigneeId === "string" ? config.assigneeId : undefined,
      url: typeof config.url === "string" ? config.url : undefined,
      delayMinutes: typeof config.delayMinutes === "number" ? config.delayMinutes : undefined,
      metadata: typeof config.metadata === "object" && config.metadata ? config.metadata as Record<string, unknown> : {}
    };

    switch (node.type) {
      case "action.send_message":
        return { type: "send_message", ...base };
      case "action.send_template":
        return { type: "send_template", ...base };
      case "action.ai_reply":
        return { type: "AI_generate_reply", ...base };
      case "action.assign_team_member":
        return { type: "assign_team_member", ...base };
      case "action.add_tag":
        return { type: "add_tag", ...base };
      case "action.remove_tag":
        return { type: "remove_tag", ...base };
      case "action.notify_team":
        return { type: "notify_team", ...base };
      case "action.webhook_call":
        return { type: "webhook_call", ...base };
      case "action.create_followup":
        return { type: "create_followup", ...base };
      case "action.schedule_message":
        return { type: "schedule_message", ...base };
      case "action.send_payment_link":
        return { type: "send_payment_link", ...base };
      case "action.escalate_to_human":
        return { type: "escalate_to_human", ...base };
      default:
        throw new BadRequestException(`Unsupported action node type: ${node.type}`);
    }
  }

  private nextNodeIds(graph: WorkflowGraph, nodeId: string, branch: string) {
    return graph.edges
      .filter((edge) => {
        if (edge.from !== nodeId) return false;
        if (!edge.condition || edge.condition === "always") return true;
        if (branch === "true") return edge.condition === "true" || edge.condition === "success";
        if (branch === "false") return edge.condition === "false" || edge.condition === "error";
        return edge.condition === branch || edge.condition === "success";
      })
      .map((edge) => edge.to);
  }

  private findStartNode(graph: WorkflowGraph, triggerType?: string) {
    return graph.nodes.find((node) => triggerType && this.nodeTriggerType(node) === triggerType)
      ?? graph.nodes.find((node) => node.type.startsWith("trigger."))
      ?? graph.nodes[0];
  }

  private nodeTriggerType(node: WorkflowNode) {
    if (!node.type.startsWith("trigger.")) return undefined;
    return String(node.config.triggerType ?? node.type.replace("trigger.", ""));
  }

  private async evaluateCondition(workspaceId: string, condition: WorkflowCondition, input: Record<string, any>) {
    const text = String(input.text ?? input.message?.text ?? input.message?.body ?? "").toLowerCase();

    switch (condition.type) {
      case "keyword":
        return text.includes(String(condition.value ?? "").toLowerCase());
      case "AI_intent_detection":
        return this.ai.detectIntent(text) === condition.value;
      case "language_detection":
        return this.ai.detectLanguage(text) === condition.value;
      case "sentiment_analysis":
        return this.ai.analyzeSentiment(text) === condition.value;
      case "lead_stage":
      case "CRM_status": {
        const lead = input.leadId
          ? await this.prisma.lead.findFirst({ where: { id: input.leadId, workspaceId } })
          : null;
        return lead?.stage === condition.value || input.lead?.stage === condition.value;
      }
      case "lead_score":
        return String(input.lead?.score ?? "").toUpperCase() === String(condition.value ?? "").toUpperCase();
      case "inactivity_duration":
        return Number(input.inactivityMinutes ?? 0) >= Number(condition.minutes ?? condition.value ?? 0);
      default:
        return false;
    }
  }

  private async executeAction(
    workspaceId: string,
    action: WorkflowAction,
    input: Record<string, any>,
    runId: string,
    variables: Record<string, unknown> = {}
  ) {
    await this.log(runId, "INFO", "action", `Executing ${action.type}`, action);
    const context: WorkflowContext = {
      workspaceId,
      runId,
      input,
      variables,
      results: {},
      startedAt: Date.now()
    };

    switch (action.type) {
      case "send_message":
        if (!input.conversationId || !action.message) return { type: action.type, skipped: true };
        return this.inbox.createOutboundMessage(workspaceId, input.conversationId, this.renderTemplate(action.message, context), false);
      case "send_template": {
        if (!input.conversationId || !action.template) return { type: action.type, skipped: true };
        const template = await this.prisma.template.findFirst({
          where: { workspaceId, name: action.template }
        });
        return this.inbox.createOutboundMessage(
          workspaceId,
          input.conversationId,
          this.renderTemplate(template?.body ?? action.template, context),
          false
        );
      }
      case "AI_generate_reply": {
        if (!input.conversationId) return { type: action.type, skipped: true };
        const reply = await this.ai.generateReply(workspaceId, {
          customerMessage: input.text ?? input.message?.text ?? "",
          context: [...(input.context ?? []), JSON.stringify({ variables })],
          goal: action.goal ? this.renderTemplate(action.goal, context) : undefined
        });
        return this.inbox.createOutboundMessage(workspaceId, input.conversationId, reply.text, true);
      }
      case "add_tag":
        if (input.leadId && action.tag) await this.crm.addTag(workspaceId, input.leadId, action.tag);
        return { type: action.type, tag: action.tag };
      case "remove_tag":
        if (input.leadId && action.tag) await this.crm.removeTag(workspaceId, input.leadId, action.tag);
        return { type: action.type, tag: action.tag };
      case "notify_team":
        return this.notifications.create({
          organizationId: input.organizationId,
          workspaceId,
          type: "workflow",
          title: "Workflow notification",
          body: action.message ? this.renderTemplate(action.message, context) : "A workflow needs attention.",
            metadata: { action, input }
        });
      case "escalate_to_human":
        if (input.conversationId) {
          await this.prisma.conversation.update({
            where: { id: input.conversationId },
            data: { aiEnabled: false, status: "PENDING" }
          });
        }
        return { type: action.type, escalated: true };
      case "create_followup":
      case "schedule_message":
      case "assign_team_member":
      case "send_payment_link":
      case "webhook_call":
        return { type: action.type, queuedForPhase1: true, metadata: action.metadata ?? {} };
      default:
        return { type: action.type, skipped: true };
    }
  }

  private async completeRun(runId: string, startedAt: number, output: Record<string, unknown>) {
    const run = await this.prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: "SUCCEEDED",
        output: asJsonObject(output),
        completedAt: new Date(),
        durationMs: Date.now() - startedAt
      }
    });
    await this.log(runId, "INFO", "complete", "Workflow completed", output);
    return run;
  }

  private async log(
    runId: string,
    level: "DEBUG" | "INFO" | "WARN" | "ERROR",
    step: string,
    message: string,
    metadata: Record<string, unknown> = {}
  ) {
    await this.prisma.workflowRunLog.create({
      data: { runId, level, step, message, metadata: asJsonObject(metadata) }
    });
  }

  private parseGraph(value: unknown): WorkflowGraph {
    const parsed = workflowGraphSchema.safeParse(value ?? {});
    if (!parsed.success) return { nodes: [], edges: [], settings: {} };
    return parsed.data;
  }

  private buildGraph(
    nodes?: Array<Record<string, unknown>>,
    edges?: Array<Record<string, unknown>>,
    settings?: Record<string, unknown>,
    current?: unknown
  ) {
    const existing = this.parseGraph(current);
    return {
      nodes: nodes ?? existing.nodes,
      edges: edges ?? existing.edges,
      settings: settings ?? existing.settings
    };
  }

  private renderTemplate(template: string, context: WorkflowContext) {
    return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, rawPath: string) => {
      const path = rawPath.trim();
      const value = this.readPath(
        {
          ...context.input,
          input: context.input,
          variables: context.variables,
          results: context.results
        },
        path
      );
      return value === undefined || value === null ? "" : String(value);
    });
  }

  private readPath(source: Record<string, any>, path: string) {
    return path.split(".").reduce<any>((value, part) => {
      if (value === undefined || value === null) return undefined;
      return value[part];
    }, source);
  }

  private validateDefinition(
    trigger: Record<string, unknown>,
    conditions: Array<Record<string, unknown>>,
    actions: Array<Record<string, unknown>>,
    nodes?: Array<Record<string, unknown>>,
    edges?: Array<Record<string, unknown>>,
    settings?: Record<string, unknown>
  ) {
    const result = workflowDefinitionSchema.safeParse({ trigger, conditions, actions, nodes, edges, settings });
    if (!result.success) {
      this.logger.warn(result.error.message);
      throw new BadRequestException("Invalid workflow definition");
    }

    if (nodes?.length) {
      const graphResult = workflowGraphSchema.safeParse({ nodes, edges: edges ?? [], settings: settings ?? {} });
      if (!graphResult.success) {
        this.logger.warn(graphResult.error.message);
        throw new BadRequestException("Invalid workflow graph");
      }

      const nodeIds = new Set(nodes.map((node) => String(node.id)));
      for (const edge of edges ?? []) {
        if (!nodeIds.has(String(edge.from)) || !nodeIds.has(String(edge.to))) {
          throw new BadRequestException("Workflow graph edge references a missing node");
        }
      }
    }
  }
}
