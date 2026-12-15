// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { AppendConversationMessageUseCase } from "../../src/modules/chat/application/append-conversation-message.use-case";
import { ArchiveConversationUseCase } from "../../src/modules/chat/application/archive-conversation.use-case";
import { CreateArtifactRecordUseCase } from "../../src/modules/chat/application/create-artifact-record.use-case";
import { CreateConversationUseCase } from "../../src/modules/chat/application/create-conversation.use-case";
import { ListConversationMessagesUseCase } from "../../src/modules/chat/application/list-conversation-messages.use-case";
import { RecordToolCallUseCase } from "../../src/modules/chat/application/record-tool-call.use-case";
import { SearchConversationHistoryUseCase } from "../../src/modules/chat/application/search-conversation-history.use-case";
import { UpdateToolCallUseCase } from "../../src/modules/chat/application/update-tool-call.use-case";
import { InMemoryChatStore } from "./in-memory-chat-store";

const createFixture = async () => {
  const store = new InMemoryChatStore();
  const create = new CreateConversationUseCase(store.conversationRepository);
  const first = await create.execute({ title: "Primary" });
  const second = await create.execute({ title: "Isolated" });
  const append = new AppendConversationMessageUseCase(store.messageRepository);
  return { store, first, second, append };
};

describe("chat persistence application contracts", () => {
  it("assigns stable unique sequences and paginates with a sequence cursor", async () => {
    const { store, first, append } = await createFixture();
    const appended = await Promise.all(
      Array.from({ length: 7 }, (_, index) =>
        append.execute({
          conversationId: first.id,
          role: index % 2 === 0 ? "user" : "assistant",
          content: `message ${index + 1}`,
        }),
      ),
    );
    expect(appended.map(({ sequence }) => sequence)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(new Set(appended.map(({ sequence }) => sequence)).size).toBe(7);

    const list = new ListConversationMessagesUseCase(
      store.conversationRepository,
      store.messageRepository,
    );
    const newest = await list.execute({ conversationId: first.id, limit: 3 });
    expect(newest.messages.map(({ sequence }) => sequence)).toEqual([5, 6, 7]);
    expect(newest.nextBeforeSequence).toBe(5);
    const previous = await list.execute({
      conversationId: first.id,
      beforeSequence: newest.nextBeforeSequence ?? undefined,
      limit: 3,
    });
    expect(previous.messages.map(({ sequence }) => sequence)).toEqual([
      2, 3, 4,
    ]);
    expect(previous.nextBeforeSequence).toBe(2);
  });

  it("searches text deterministically within one conversation only", async () => {
    const { store, first, second, append } = await createFixture();
    for (const content of [
      "Research S-061 on SPY.",
      "High volatility affected S-061.",
      "Nova noted a separate decision.",
    ]) {
      await append.execute({ conversationId: first.id, role: "user", content });
    }
    await append.execute({
      conversationId: second.id,
      role: "user",
      content: "S-061 must not leak from another conversation.",
    });
    const search = new SearchConversationHistoryUseCase(
      store.conversationRepository,
      store.messageRepository,
    );
    const result = await search.execute({
      conversationId: first.id,
      query: "S-061",
      limit: 10,
    });
    expect(result.map(({ sequence }) => sequence)).toEqual([2, 1]);
    expect(
      result.every(({ content }) => !content.includes("must not leak")),
    ).toBe(true);
  });

  it("persists requested-running-completed and requested-failed tool audit states", async () => {
    const { store, first } = await createFixture();
    const record = new RecordToolCallUseCase(
      store.conversationRepository,
      store.toolCallRepository,
    );
    const update = new UpdateToolCallUseCase(store.toolCallRepository);
    const completed = await record.execute({
      conversationId: first.id,
      toolName: "evaluation.read",
      arguments: { evaluationId: "ev-9281" },
    });
    expect(completed.status).toBe("requested");
    expect(
      (await update.execute({ toolCallId: completed.id, status: "running" }))
        .status,
    ).toBe("running");
    const finished = await update.execute({
      toolCallId: completed.id,
      status: "completed",
      resultReference: "evaluation:ev-9281",
      compactResultSnapshot: {
        returnDecimal: 0.182,
        drawdownDecimal: -0.064,
        tradeCount: 47,
      },
    });
    expect(finished).toMatchObject({
      status: "completed",
      resultReference: "evaluation:ev-9281",
      compactResultSnapshot: { tradeCount: 47 },
    });
    expect(finished.completedAt).toBeInstanceOf(Date);

    const failed = await record.execute({
      conversationId: first.id,
      toolName: "history.search",
      arguments: { query: "S-061" },
    });
    expect(
      await update.execute({
        toolCallId: failed.id,
        status: "failed",
        errorCode: "provider_unavailable",
      }),
    ).toMatchObject({ status: "failed", errorCode: "provider_unavailable" });
  });

  it("associates stable artifact metadata with its conversation and source message", async () => {
    const { store, first, append } = await createFixture();
    const source = await append.execute({
      conversationId: first.id,
      role: "assistant",
      content: "Research report ready.",
    });
    const input = {
      conversationId: first.id,
      sourceMessageId: source.id,
      type: "research_report",
      title: "S-061 comparison",
      version: 1,
      contentReference: "artifact:report-001",
      metadata: { strategyId: "S-061" },
    } as const;
    const snapshot = JSON.stringify(input);
    const artifact = await new CreateArtifactRecordUseCase(
      store.conversationRepository,
      store.messageRepository,
      store.artifactRepository,
    ).execute(input);
    expect(artifact).toMatchObject(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("archives without deleting persisted messages", async () => {
    const { store, first, append } = await createFixture();
    await append.execute({
      conversationId: first.id,
      role: "user",
      content: "Retain this after archive.",
    });
    const archived = await new ArchiveConversationUseCase(
      store.conversationRepository,
    ).execute(first.id);
    expect(archived.archivedAt).toBeInstanceOf(Date);
    expect(store.messages).toHaveLength(1);
  });
});
