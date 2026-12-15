import { z } from "zod";
import type { ConversationSummaryRepository } from "../ports/chat-repositories";
import type {
  AgentToolExecutionContext,
  AgentToolExecutionResult,
  RegisteredAgentTool,
} from "../ports/agent-tool";
import { SearchConversationHistoryUseCase } from "../search-conversation-history.use-case";

const searchArgumentsSchema = z
  .object({
    query: z.string().trim().min(2).max(200),
    limit: z.number().int().min(1).max(10),
  })
  .strict();

export class SearchConversationHistoryAgentTool implements RegisteredAgentTool {
  public readonly definition = {
    name: "searchConversationHistory",
    description:
      "Search exact older discussion in this conversation. This is conversational evidence, not authoritative quantitative domain truth.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 2, maxLength: 200 },
        limit: { type: "integer", minimum: 1, maximum: 10 },
      },
      required: ["query", "limit"],
      additionalProperties: false,
    },
    classification: "read",
    requiresApproval: false,
  } as const;

  public constructor(
    private readonly searchHistory: SearchConversationHistoryUseCase,
  ) {}

  public async execute(
    context: AgentToolExecutionContext,
    argumentsValue: unknown,
  ): Promise<AgentToolExecutionResult> {
    const parsed = searchArgumentsSchema.safeParse(argumentsValue);
    if (!parsed.success) {
      return { status: "failed", errorCode: "invalid_tool_arguments" };
    }
    const matches = await this.searchHistory.execute({
      conversationId: context.conversationId,
      query: parsed.data.query,
      limit: parsed.data.limit,
    });
    return {
      status: "completed",
      resultReference: `conversation:${context.conversationId}:history-search`,
      compactData: {
        evidenceKind: "conversation_memory",
        query: parsed.data.query,
        matches: matches.map(
          ({ messageId, sequence, role, content, createdAt }) => ({
            messageId,
            sequence,
            role,
            snippet:
              content.length <= 500 ? content : `${content.slice(0, 497)}...`,
            createdAt: createdAt.toISOString(),
          }),
        ),
      },
    };
  }
}

const summaryArgumentsSchema = z.object({}).strict();

export class GetConversationSummaryAgentTool implements RegisteredAgentTool {
  public readonly definition = {
    name: "getConversationSummary",
    description:
      "Read the latest compressed conversation-memory summary and its coverage. It is not authoritative quantitative domain truth.",
    inputSchema: {
      type: "object",
      properties: {},
      required: [],
      additionalProperties: false,
    },
    classification: "read",
    requiresApproval: false,
  } as const;

  public constructor(
    private readonly summaryRepository: ConversationSummaryRepository,
  ) {}

  public async execute(
    context: AgentToolExecutionContext,
    argumentsValue: unknown,
  ): Promise<AgentToolExecutionResult> {
    if (!summaryArgumentsSchema.safeParse(argumentsValue).success) {
      return { status: "failed", errorCode: "invalid_tool_arguments" };
    }
    const summary = await this.summaryRepository.findLatest(
      context.conversationId,
    );
    if (summary === null) {
      return {
        status: "completed",
        resultReference: `conversation:${context.conversationId}:summary:none`,
        compactData: {
          evidenceKind: "conversation_memory",
          observed: false,
        },
      };
    }
    return {
      status: "completed",
      resultReference: `conversation:${context.conversationId}:summary:v${summary.version}`,
      compactData: {
        evidenceKind: "conversation_memory",
        observed: true,
        throughMessageSequence: summary.throughMessageSequence,
        version: summary.version,
        summary: {
          conversationGoal: summary.content.conversationGoal ?? null,
          activeTopics: summary.content.activeTopics,
          importantEntities: summary.content.importantEntities.map(
            ({ entityType, entityId, label, notes }) => ({
              entityType,
              entityId: entityId ?? null,
              label,
              notes,
            }),
          ),
          userDecisions: summary.content.userDecisions,
          openQuestions: summary.content.openQuestions,
          unresolvedActions: summary.content.unresolvedActions,
          compactNarrative: summary.content.compactNarrative,
        },
      },
    };
  }
}
