// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { AppendConversationMessageUseCase } from "../../src/modules/chat/application/append-conversation-message.use-case";
import { BuildConversationContextUseCase } from "../../src/modules/chat/application/build-conversation-context.use-case";
import { CreateConversationUseCase } from "../../src/modules/chat/application/create-conversation.use-case";
import type { ConversationSummaryGenerator } from "../../src/modules/chat/application/ports/conversation-summary-generator";
import { SummarizeConversationUseCase } from "../../src/modules/chat/application/summarize-conversation.use-case";
import type { ConversationMemoryPolicy } from "../../src/modules/chat/domain/conversation-memory-policy";
import { ConservativeTokenEstimator } from "../../src/modules/chat/infrastructure/memory/conservative-token-estimator";
import {
  DeterministicConversationSummaryGenerator,
  DisabledConversationSummaryGenerator,
} from "../../src/modules/chat/infrastructure/memory/deterministic-conversation-summary.generator";
import { InMemoryChatStore } from "./in-memory-chat-store";

const memoryPolicy: ConversationMemoryPolicy = {
  summarizeAfterMessageCount: 3,
  recentMessageCount: 2,
  maxContextTokens: 200,
  summaryTokenBudget: 50,
  historicalSearchLimit: 5,
};

const createFixture = async (
  generator: ConversationSummaryGenerator = new DeterministicConversationSummaryGenerator(),
) => {
  const store = new InMemoryChatStore();
  const conversation = await new CreateConversationUseCase(
    store.conversationRepository,
  ).execute({ title: "Memory research" });
  const append = new AppendConversationMessageUseCase(store.messageRepository);
  const summarize = new SummarizeConversationUseCase(
    store.conversationRepository,
    store.messageRepository,
    store.summaryRepository,
    generator,
  );
  return { store, conversation, append, summarize };
};

describe("conversation summary snapshots", () => {
  it("creates append-only snapshots with exact coverage and preserves full history", async () => {
    const fixture = await createFixture();
    for (let index = 1; index <= 8; index += 1) {
      await fixture.append.execute({
        conversationId: fixture.conversation.id,
        role: index % 2 === 0 ? "assistant" : "user",
        content: `message ${index}`,
      });
    }

    const first = await fixture.summarize.execute(
      fixture.conversation.id,
      memoryPolicy,
    );
    expect(first).toMatchObject({
      status: "summary_created",
      summary: { version: 1, throughMessageSequence: 3 },
    });
    const second = await fixture.summarize.execute(
      fixture.conversation.id,
      memoryPolicy,
    );
    expect(second).toMatchObject({
      status: "summary_created",
      summary: { version: 2, throughMessageSequence: 6 },
    });
    expect(fixture.store.summaries).toHaveLength(2);
    expect(fixture.store.messages.map(({ sequence }) => sequence)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);

    const duplicate = await fixture.summarize.execute(
      fixture.conversation.id,
      memoryPolicy,
    );
    expect(duplicate.status).toBe("summary_not_needed");
    expect(fixture.store.summaries).toHaveLength(2);
  });

  it("leaves all messages untouched when the summary provider is unavailable", async () => {
    const fixture = await createFixture(
      new DisabledConversationSummaryGenerator(),
    );
    for (let index = 1; index <= 5; index += 1) {
      await fixture.append.execute({
        conversationId: fixture.conversation.id,
        role: "user",
        content: `durable ${index}`,
      });
    }
    const before = fixture.store.messages.map(({ content }) => content);
    const result = await fixture.summarize.execute(
      fixture.conversation.id,
      memoryPolicy,
    );
    expect(result.status).toBe("summary_provider_unavailable");
    expect(fixture.store.messages.map(({ content }) => content)).toEqual(
      before,
    );
    expect(fixture.store.summaries).toHaveLength(0);
  });
});

describe("conversation context builder", () => {
  it("combines a summary through 400 with only recent 401-424 and current 425", async () => {
    const fixture = await createFixture();
    for (let sequence = 1; sequence <= 425; sequence += 1) {
      await fixture.append.execute({
        conversationId: fixture.conversation.id,
        role: sequence % 2 === 0 ? "assistant" : "user",
        content: `m${sequence}`,
      });
    }
    await fixture.store.summaryRepository.create({
      conversationId: fixture.conversation.id,
      throughMessageSequence: 400,
      version: 1,
      content: {
        activeTopics: ["long memory"],
        importantEntities: [],
        userDecisions: [],
        openQuestions: [],
        unresolvedActions: [],
        compactNarrative: "Messages one through four hundred.",
      },
    });
    const current = fixture.store.messages[424];
    if (current === undefined)
      throw new Error("Missing current message fixture.");
    const builder = new BuildConversationContextUseCase(
      fixture.store.messageRepository,
      fixture.store.summaryRepository,
      fixture.store.pinnedContextRepository,
      new ConservativeTokenEstimator(),
    );
    const policy = {
      ...memoryPolicy,
      recentMessageCount: 25,
      maxContextTokens: 1_000,
    };

    const context = await builder.execute({
      conversationId: fixture.conversation.id,
      currentMessage: current,
      policy,
    });
    expect(context.summaryThroughMessageSequence).toBe(400);
    expect(context.recentMessages.map(({ sequence }) => sequence)).toEqual(
      Array.from({ length: 24 }, (_, index) => index + 401),
    );
    expect(context.currentMessage.sequence).toBe(425);
    expect(context.recentMessages.some(({ sequence }) => sequence <= 400)).toBe(
      false,
    );
  });

  it("injects relevant old history and pinned/domain context without duplicates", async () => {
    const fixture = await createFixture();
    for (let sequence = 1; sequence <= 7; sequence += 1) {
      await fixture.append.execute({
        conversationId: fixture.conversation.id,
        role: "user",
        content:
          sequence === 2 ? "S-061 prior decision" : `message ${sequence}`,
      });
    }
    const pinned = await fixture.store.pinnedContextRepository.create({
      conversationId: fixture.conversation.id,
      label: "active experiment",
      content: "experiment:exp-7",
    });
    const old = fixture.store.messages[1];
    const recentDuplicate = fixture.store.messages[5];
    const current = fixture.store.messages[6];
    if (
      old === undefined ||
      recentDuplicate === undefined ||
      current === undefined
    ) {
      throw new Error("Incomplete context fixture.");
    }
    const builder = new BuildConversationContextUseCase(
      fixture.store.messageRepository,
      fixture.store.summaryRepository,
      fixture.store.pinnedContextRepository,
      new ConservativeTokenEstimator(),
    );
    const input = {
      conversationId: fixture.conversation.id,
      currentMessage: current,
      policy: memoryPolicy,
      relevantHistoricalMessages: [old, recentDuplicate, current],
      additionalPinnedContext: [pinned],
      domainEvidenceReferences: [
        {
          reference: "strategy:S-061",
          description: "Canonical strategy state",
        },
      ],
    } as const;
    const snapshot = JSON.stringify(input);
    const first = await builder.execute(input);
    const second = await builder.execute(input);

    expect(first).toEqual(second);
    expect(
      first.relevantHistoricalMessages.map(({ sequence }) => sequence),
    ).toEqual([2]);
    expect(first.pinnedContext).toHaveLength(1);
    expect(first.domainEvidenceReferences).toHaveLength(1);
    expect(first.currentMessage.sequence).toBe(7);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("drops whole low-priority items under budget pressure and always preserves current", async () => {
    const fixture = await createFixture();
    for (let sequence = 1; sequence <= 4; sequence += 1) {
      await fixture.append.execute({
        conversationId: fixture.conversation.id,
        role: "user",
        content: "x".repeat(80),
      });
    }
    const current = fixture.store.messages[3];
    if (current === undefined) throw new Error("Missing current message.");
    const builder = new BuildConversationContextUseCase(
      fixture.store.messageRepository,
      fixture.store.summaryRepository,
      fixture.store.pinnedContextRepository,
      new ConservativeTokenEstimator(),
    );
    const result = await builder.execute({
      conversationId: fixture.conversation.id,
      currentMessage: current,
      policy: { ...memoryPolicy, maxContextTokens: 21, summaryTokenBudget: 10 },
      relevantHistoricalMessages: fixture.store.messages.slice(0, 2),
    });
    expect(result.currentMessage).toEqual(current);
    expect(result.relevantHistoricalMessages).toHaveLength(0);
    expect(result.recentMessages).toHaveLength(0);
    expect(result.estimatedTokens).toBe(20);
  });
});

describe("conservative token estimator", () => {
  it("is deterministic, monotonic, integral, and explicitly approximate", () => {
    const estimator = new ConservativeTokenEstimator();
    expect(estimator.estimate("")).toBe(0);
    expect(estimator.estimate("abcd")).toBe(1);
    expect(estimator.estimate("abcdefgh")).toBe(2);
    expect(estimator.estimate("abcdefgh")).toBe(2);
    expect(Number.isInteger(estimator.estimate("larger content"))).toBe(true);
    expect(estimator.estimate("larger content")).toBeGreaterThanOrEqual(0);
  });
});
