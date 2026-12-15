// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import { DataSource, IsNull, Repository } from "typeorm";
import {
  ChatNotFoundError,
  ChatValidationError,
} from "../../domain/chat-errors";
import type {
  ArtifactRecord,
  Conversation,
  ConversationMessage,
  ConversationSummary,
  HistoricalMessageMatch,
  JsonValue,
  PinnedConversationContext,
  ToolCallRecord,
  ToolCallStatus,
} from "../../domain/chat-model";
import type { ApprovalRequest } from "../../domain/approval-request";
import { cloneJsonValue } from "../../domain/approval-request";
import { isJsonValue } from "../../domain/chat-model";
import type {
  AppendMessageRecordInput,
  ArtifactRepository,
  ApprovalRequestRepository,
  ConversationRepository,
  ConversationSummaryRepository,
  CreateArtifactRecordInput,
  CreateConversationRecordInput,
  CreateConversationSummaryRecordInput,
  CreatePinnedContextRecordInput,
  CreateToolCallRecordInput,
  MessagePage,
  MessageRepository,
  PinnedContextRepository,
  ToolCallRepository,
  UpdateToolCallRecordInput,
  GetOrCreateConversationByReferenceInput,
} from "../../application/ports/chat-repositories";
import { ArtifactEntity } from "./artifact.entity";
import { ConversationSummaryEntity } from "./conversation-summary.entity";
import { ConversationEntity } from "./conversation.entity";
import { MessageEntity } from "./message.entity";
import { PinnedContextEntity } from "./pinned-context.entity";
import { ToolCallEntity } from "./tool-call.entity";
import { ApprovalRequestEntity } from "./approval-request.entity";

const readJsonValue = (value: unknown): JsonValue => {
  if (!isJsonValue(value)) {
    throw new ChatValidationError("Persisted chat JSON is invalid.");
  }
  return value;
};

const readNullableJsonValue = (value: unknown): JsonValue | null =>
  value === null ? null : readJsonValue(value);

const toConversation = (entity: ConversationEntity): Conversation => ({
  id: entity.id,
  title: entity.title,
  activeExperimentReference: entity.activeExperimentReference,
  createdAt: entity.createdAt,
  updatedAt: entity.updatedAt,
  archivedAt: entity.archivedAt,
  latestMessageSequence: entity.latestMessageSequence,
});

const toMessage = (entity: MessageEntity): ConversationMessage => ({
  id: entity.id,
  conversationId: entity.conversationId,
  sequence: entity.sequence,
  role: entity.role,
  content: entity.content,
  metadata: readNullableJsonValue(entity.metadata),
  createdAt: entity.createdAt,
});

const toSummary = (entity: ConversationSummaryEntity): ConversationSummary => ({
  id: entity.id,
  conversationId: entity.conversationId,
  throughMessageSequence: entity.throughMessageSequence,
  content: entity.content,
  createdAt: entity.createdAt,
  version: entity.version,
});

const toPinnedContext = (
  entity: PinnedContextEntity,
): PinnedConversationContext => ({
  id: entity.id,
  conversationId: entity.conversationId,
  label: entity.label,
  content: entity.content,
  createdAt: entity.createdAt,
});

const toToolCall = (entity: ToolCallEntity): ToolCallRecord => ({
  id: entity.id,
  conversationId: entity.conversationId,
  assistantMessageId: entity.assistantMessageId,
  toolName: entity.toolName,
  arguments: readJsonValue(entity.arguments),
  resultReference: entity.resultReference,
  compactResultSnapshot: readNullableJsonValue(entity.compactResultSnapshot),
  status: entity.status,
  errorCode: entity.errorCode,
  startedAt: entity.startedAt,
  completedAt: entity.completedAt,
});

const toArtifact = (entity: ArtifactEntity): ArtifactRecord => ({
  id: entity.id,
  artifactGroupId: entity.artifactGroupId,
  conversationId: entity.conversationId,
  sourceMessageId: entity.sourceMessageId,
  type: entity.type,
  title: entity.title,
  version: entity.version,
  contentReference: entity.contentReference,
  content: readJsonValue(entity.content),
  metadata: readNullableJsonValue(entity.metadata),
  createdAt: entity.createdAt,
});

const toApproval = (entity: ApprovalRequestEntity): ApprovalRequest => ({
  id: entity.id,
  conversationId: entity.conversationId,
  sourceMessageId: entity.sourceMessageId,
  toolCallId: entity.toolCallId,
  actionType: entity.actionType,
  toolName: entity.toolName,
  validatedArguments: cloneJsonValue(readJsonValue(entity.validatedArguments)),
  humanReadableSummary: entity.humanReadableSummary,
  status: entity.status,
  requestedByAgent: entity.requestedByAgent,
  createdAt: entity.createdAt,
  resolvedAt: entity.resolvedAt,
  resolutionMessage: entity.resolutionMessage,
  expiresAt: entity.expiresAt,
});

@Injectable()
export class TypeOrmConversationRepository implements ConversationRepository {
  public constructor(
    @InjectRepository(ConversationEntity)
    private readonly repository: Repository<ConversationEntity>,
    private readonly dataSource: DataSource,
  ) {}

  public async create(
    input: CreateConversationRecordInput,
  ): Promise<Conversation> {
    const saved = await this.repository.save(
      this.repository.create({
        id: randomUUID(),
        title: input.title,
        activeExperimentReference: input.activeExperimentReference,
        archivedAt: null,
        latestMessageSequence: 0,
      }),
    );
    return toConversation(saved);
  }

  public async findById(conversationId: string): Promise<Conversation | null> {
    const entity = await this.repository.findOneBy({ id: conversationId });
    return entity === null ? null : toConversation(entity);
  }

  public async findByActiveExperimentReference(
    activeExperimentReference: string,
  ): Promise<Conversation | null> {
    const entity = await this.repository.findOne({
      where: {
        activeExperimentReference,
        archivedAt: IsNull(),
      },
      order: {
        createdAt: "ASC",
        id: "ASC",
      },
    });

    return entity === null ? null : toConversation(entity);
  }

  public getOrCreateByActiveExperimentReference(
    input: GetOrCreateConversationByReferenceInput,
  ): Promise<Conversation> {
    return this.dataSource.transaction(async (manager) => {
      await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        input.activeExperimentReference,
      ]);

      const conversations = manager.getRepository(ConversationEntity);

      const existing = await conversations.findOne({
        where: {
          activeExperimentReference: input.activeExperimentReference,
          archivedAt: IsNull(),
        },
        order: {
          createdAt: "ASC",
          id: "ASC",
        },
      });

      if (existing !== null) {
        return toConversation(existing);
      }

      const saved = await conversations.save(
        conversations.create({
          id: randomUUID(),
          title: input.title,
          activeExperimentReference: input.activeExperimentReference,
          archivedAt: null,
          latestMessageSequence: 0,
        }),
      );

      return toConversation(saved);
    });
  }

  public async list(
    includeArchived: boolean,
  ): Promise<readonly Conversation[]> {
    const entities = await this.repository.find({
      where: includeArchived ? {} : { archivedAt: IsNull() },
      order: { updatedAt: "DESC", id: "ASC" },
      take: 100,
    });
    return entities.map(toConversation);
  }

  public async archive(conversationId: string): Promise<Conversation | null> {
    const entity = await this.repository.findOneBy({ id: conversationId });
    if (entity === null) return null;
    entity.archivedAt ??= new Date();
    return toConversation(await this.repository.save(entity));
  }
}

@Injectable()
export class TypeOrmMessageRepository implements MessageRepository {
  public constructor(
    @InjectRepository(MessageEntity)
    private readonly repository: Repository<MessageEntity>,
    private readonly dataSource: DataSource,
  ) {}

  public appendAtomic(
    input: AppendMessageRecordInput,
  ): Promise<ConversationMessage> {
    return this.dataSource.transaction(async (manager) => {
      const conversations = manager.getRepository(ConversationEntity);
      const conversation = await conversations.findOne({
        where: { id: input.conversationId },
        lock: { mode: "pessimistic_write" },
      });
      if (conversation === null) {
        throw new ChatNotFoundError("Conversation not found.");
      }
      if (conversation.archivedAt !== null) {
        throw new ChatValidationError(
          "Messages cannot be appended to an archived conversation.",
        );
      }
      conversation.latestMessageSequence += 1;
      await conversations.save(conversation);
      const messages = manager.getRepository(MessageEntity);
      const saved = await messages.save(
        messages.create({
          id: randomUUID(),
          conversationId: input.conversationId,
          sequence: conversation.latestMessageSequence,
          role: input.role,
          content: input.content,
          metadata: input.metadata,
        }),
      );
      return toMessage(saved);
    });
  }

  public async findById(
    messageId: string,
  ): Promise<ConversationMessage | null> {
    const entity = await this.repository.findOneBy({ id: messageId });
    return entity === null ? null : toMessage(entity);
  }

  public async listBefore(
    conversationId: string,
    beforeSequence: number | null,
    limit: number,
  ): Promise<MessagePage> {
    const query = this.repository
      .createQueryBuilder("message")
      .where("message.conversation_id = :conversationId", { conversationId });
    if (beforeSequence !== null) {
      query.andWhere("message.sequence < :beforeSequence", { beforeSequence });
    }
    const entities = await query
      .orderBy("message.sequence", "DESC")
      .take(limit + 1)
      .getMany();
    const hasMore = entities.length > limit;
    const page = entities.slice(0, limit).reverse().map(toMessage);
    return {
      messages: page,
      nextBeforeSequence:
        hasMore && page.length > 0 ? (page[0]?.sequence ?? null) : null,
    };
  }

  public async listRecent(
    conversationId: string,
    limit: number,
  ): Promise<readonly ConversationMessage[]> {
    const entities = await this.repository.find({
      where: { conversationId },
      order: { sequence: "DESC" },
      take: limit,
    });
    return entities.reverse().map(toMessage);
  }

  public async findRange(
    conversationId: string,
    afterSequence: number,
    throughSequence: number,
  ): Promise<readonly ConversationMessage[]> {
    const entities = await this.repository
      .createQueryBuilder("message")
      .where("message.conversation_id = :conversationId", { conversationId })
      .andWhere("message.sequence > :afterSequence", { afterSequence })
      .andWhere("message.sequence <= :throughSequence", { throughSequence })
      .orderBy("message.sequence", "ASC")
      .getMany();
    return entities.map(toMessage);
  }

  public async search(
    conversationId: string,
    queryText: string,
    limit: number,
  ): Promise<readonly HistoricalMessageMatch[]> {
    const queryBuilder = this.repository
      .createQueryBuilder("message")
      .where("message.conversation_id = :conversationId", { conversationId });
    queryText
      .split(/\s+/)
      .filter((term) => term.length > 0)
      .forEach((term, index) => {
        const parameterName = `queryTerm${index}`;
        const escapedTerm = term.replace(/[!%_]/g, "!$&");
        queryBuilder.andWhere(
          `message.content ILIKE :${parameterName} ESCAPE '!'`,
          { [parameterName]: `%${escapedTerm}%` },
        );
      });
    const entities = await queryBuilder
      .orderBy("message.sequence", "DESC")
      .take(limit)
      .getMany();
    return entities.map((entity) => ({
      messageId: entity.id,
      sequence: entity.sequence,
      role: entity.role,
      content: entity.content,
      createdAt: entity.createdAt,
    }));
  }
}

@Injectable()
export class TypeOrmConversationSummaryRepository implements ConversationSummaryRepository {
  public constructor(
    @InjectRepository(ConversationSummaryEntity)
    private readonly repository: Repository<ConversationSummaryEntity>,
  ) {}

  public async findLatest(
    conversationId: string,
  ): Promise<ConversationSummary | null> {
    const entity = await this.repository.findOne({
      where: { conversationId },
      order: { throughMessageSequence: "DESC" },
    });
    return entity === null ? null : toSummary(entity);
  }

  public async create(
    input: CreateConversationSummaryRecordInput,
  ): Promise<ConversationSummary> {
    const saved = await this.repository.save(
      this.repository.create({ id: randomUUID(), ...input }),
    );
    return toSummary(saved);
  }

  public async list(
    conversationId: string,
  ): Promise<readonly ConversationSummary[]> {
    const entities = await this.repository.find({
      where: { conversationId },
      order: { version: "ASC" },
    });
    return entities.map(toSummary);
  }
}

@Injectable()
export class TypeOrmPinnedContextRepository implements PinnedContextRepository {
  public constructor(
    @InjectRepository(PinnedContextEntity)
    private readonly repository: Repository<PinnedContextEntity>,
  ) {}

  public async create(
    input: CreatePinnedContextRecordInput,
  ): Promise<PinnedConversationContext> {
    return toPinnedContext(
      await this.repository.save(
        this.repository.create({ id: randomUUID(), ...input }),
      ),
    );
  }

  public async list(
    conversationId: string,
  ): Promise<readonly PinnedConversationContext[]> {
    const entities = await this.repository.find({
      where: { conversationId },
      order: { createdAt: "ASC", id: "ASC" },
    });
    return entities.map(toPinnedContext);
  }
}

const terminalToolCallStatuses: readonly ToolCallStatus[] = [
  "completed",
  "failed",
  "cancelled",
];

@Injectable()
export class TypeOrmToolCallRepository implements ToolCallRepository {
  public constructor(
    @InjectRepository(ToolCallEntity)
    private readonly repository: Repository<ToolCallEntity>,
  ) {}

  public async create(
    input: CreateToolCallRecordInput,
  ): Promise<ToolCallRecord> {
    return toToolCall(
      await this.repository.save(
        this.repository.create({
          id: randomUUID(),
          ...input,
          resultReference: null,
          compactResultSnapshot: null,
          status: "requested",
          errorCode: null,
          startedAt: new Date(),
          completedAt: null,
        }),
      ),
    );
  }

  public async findById(toolCallId: string): Promise<ToolCallRecord | null> {
    const entity = await this.repository.findOneBy({ id: toolCallId });
    return entity === null ? null : toToolCall(entity);
  }

  public async update(
    toolCallId: string,
    input: UpdateToolCallRecordInput,
  ): Promise<ToolCallRecord | null> {
    const entity = await this.repository.findOneBy({ id: toolCallId });
    if (entity === null) return null;
    entity.status = input.status;
    entity.resultReference = input.resultReference ?? entity.resultReference;
    entity.compactResultSnapshot =
      input.compactResultSnapshot ?? entity.compactResultSnapshot;
    entity.errorCode = input.errorCode ?? entity.errorCode;
    entity.completedAt = terminalToolCallStatuses.includes(input.status)
      ? new Date()
      : null;
    return toToolCall(await this.repository.save(entity));
  }

  public async list(
    conversationId: string,
  ): Promise<readonly ToolCallRecord[]> {
    const entities = await this.repository.find({
      where: { conversationId },
      order: { startedAt: "ASC", id: "ASC" },
    });
    return entities.map(toToolCall);
  }
}

@Injectable()
export class TypeOrmArtifactRepository implements ArtifactRepository {
  public constructor(
    @InjectRepository(ArtifactEntity)
    private readonly repository: Repository<ArtifactEntity>,
    private readonly dataSource: DataSource,
  ) {}

  public createNextVersion(
    input: CreateArtifactRecordInput,
  ): Promise<ArtifactRecord> {
    return this.dataSource.transaction(async (manager) => {
      const artifacts = manager.getRepository(ArtifactEntity);
      const id = randomUUID();
      const artifactGroupId = input.artifactGroupId ?? id;
      await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        artifactGroupId,
      ]);
      const latest = await artifacts.findOne({
        where: { artifactGroupId },
        order: { version: "DESC" },
      });
      const saved = await artifacts.save(
        artifacts.create({
          id,
          artifactGroupId,
          conversationId: input.conversationId,
          sourceMessageId: input.sourceMessageId,
          type: input.type,
          title: input.title,
          version: (latest?.version ?? 0) + 1,
          contentReference: input.contentReference ?? `artifact:${id}`,
          content: input.content,
          metadata: input.metadata,
        }),
      );
      return toArtifact(saved);
    });
  }

  public async findById(artifactId: string): Promise<ArtifactRecord | null> {
    const entity = await this.repository.findOneBy({ id: artifactId });
    return entity === null ? null : toArtifact(entity);
  }

  public async findLatestByGroup(
    artifactGroupId: string,
  ): Promise<ArtifactRecord | null> {
    const entity = await this.repository.findOne({
      where: { artifactGroupId },
      order: { version: "DESC" },
    });
    return entity === null ? null : toArtifact(entity);
  }

  public async list(
    conversationId: string,
  ): Promise<readonly ArtifactRecord[]> {
    const entities = await this.repository.find({
      where: { conversationId },
      order: { createdAt: "ASC", id: "ASC" },
    });
    return entities.map(toArtifact);
  }
}

@Injectable()
export class TypeOrmApprovalRequestRepository implements ApprovalRequestRepository {
  public constructor(
    @InjectRepository(ApprovalRequestEntity)
    private readonly repository: Repository<ApprovalRequestEntity>,
    private readonly dataSource: DataSource,
  ) {}

  public async create(
    input: Parameters<ApprovalRequestRepository["create"]>[0],
  ): Promise<ApprovalRequest> {
    const saved = await this.repository.save(
      this.repository.create({
        id: randomUUID(),
        ...input,
        validatedArguments: cloneJsonValue(input.validatedArguments),
        status: "pending",
        resolvedAt: null,
        resolutionMessage: null,
      }),
    );
    return toApproval(saved);
  }

  public async findById(approvalId: string): Promise<ApprovalRequest | null> {
    const entity = await this.repository.findOneBy({ id: approvalId });
    return entity === null ? null : toApproval(entity);
  }

  public async list(
    conversationId: string,
  ): Promise<readonly ApprovalRequest[]> {
    const entities = await this.repository.find({
      where: { conversationId },
      order: { createdAt: "DESC", id: "ASC" },
    });
    return entities.map(toApproval);
  }

  public resolve(
    approvalId: string,
    input: Parameters<ApprovalRequestRepository["resolve"]>[1],
  ): Promise<ApprovalRequest | null> {
    return this.dataSource.transaction(async (manager) => {
      const approvals = manager.getRepository(ApprovalRequestEntity);
      const entity = await approvals.findOne({
        where: { id: approvalId },
        lock: { mode: "pessimistic_write" },
      });
      if (entity === null) return null;
      if (entity.status === input.status) return toApproval(entity);
      if (entity.status !== "pending") return toApproval(entity);
      entity.status = input.status;
      entity.resolutionMessage = input.resolutionMessage;
      entity.resolvedAt = new Date();
      return toApproval(await approvals.save(entity));
    });
  }
}
