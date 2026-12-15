// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type {
  OpenAiParsedResponse,
  OpenAiStructuredRequest,
  OpenAiStructuredResponseClient,
} from "../../src/modules/intelligence/infrastructure/openai-intelligence.provider";
import { OpenAiConversationSummaryGenerator } from "../../src/modules/chat/infrastructure/memory/openai-conversation-summary.generator";

class SummaryResponseClient implements OpenAiStructuredResponseClient {
  public request: OpenAiStructuredRequest | null = null;

  public constructor(private readonly response: OpenAiParsedResponse) {}

  public parse(
    request: OpenAiStructuredRequest,
  ): Promise<OpenAiParsedResponse> {
    this.request = request;
    return Promise.resolve(this.response);
  }
}

const config = {
  apiKey: "unit-test-placeholder",
  model: "configured-test-model",
  timeoutMs: 2_000,
} as const;

describe("OpenAI conversation summary adapter", () => {
  it("maps a schema-constrained memory summary without exposing SDK types", async () => {
    const client = new SummaryResponseClient({
      status: "completed",
      outputParsed: {
        conversationGoal: "Evaluate S-061",
        activeTopics: ["SPY"],
        importantEntities: [
          {
            entityType: "strategy",
            entityId: "S-061",
            label: "Candidate",
            notes: ["Research only"],
          },
        ],
        userDecisions: ["Keep validation sealed"],
        openQuestions: [],
        unresolvedActions: ["Review high volatility"],
        compactNarrative: "The conversation concerns S-061 research.",
      },
    });
    const result = await new OpenAiConversationSummaryGenerator(
      config,
      client,
    ).generate({
      previousSummary: null,
      maximumEstimatedTokens: 500,
      messages: [
        {
          id: "message-1",
          conversationId: "conversation-1",
          sequence: 1,
          role: "user",
          content: "Evaluate S-061.",
          metadata: null,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
    });
    expect(result).toMatchObject({
      status: "success",
      summary: { conversationGoal: "Evaluate S-061" },
    });
    expect(client.request).toMatchObject({
      operation: "conversation_summary",
      schemaName: "species_conversation_memory_summary",
    });
  });

  it("fails closed when structured output is absent or malformed", async () => {
    const empty = await new OpenAiConversationSummaryGenerator(
      config,
      new SummaryResponseClient({ status: "completed", outputParsed: null }),
    ).generate({
      previousSummary: null,
      maximumEstimatedTokens: 100,
      messages: [],
    });
    const malformed = await new OpenAiConversationSummaryGenerator(
      config,
      new SummaryResponseClient({ status: "completed", outputParsed: {} }),
    ).generate({
      previousSummary: null,
      maximumEstimatedTokens: 100,
      messages: [],
    });
    expect(empty).toEqual({ status: "failure", code: "malformed_output" });
    expect(malformed).toEqual({ status: "failure", code: "malformed_output" });
  });
});
