// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { AppEnvironment } from "../../config/environment";
import { AppendConversationMessageUseCase } from "./application/append-conversation-message.use-case";
import { ArchiveConversationUseCase } from "./application/archive-conversation.use-case";
import { BuildConversationContextUseCase } from "./application/build-conversation-context.use-case";
import { CreateArtifactRecordUseCase } from "./application/create-artifact-record.use-case";
import { CreateConversationUseCase } from "./application/create-conversation.use-case";
import { GenerateResearchReportUseCase } from "./application/generate-research-report.use-case";
import { GetConversationUseCase } from "./application/get-conversation.use-case";
import { ListConversationMessagesUseCase } from "./application/list-conversation-messages.use-case";
import { ListConversationsUseCase } from "./application/list-conversations.use-case";
import { PinConversationContextUseCase } from "./application/pin-conversation-context.use-case";
import type { ConversationSummaryGenerator } from "./application/ports/conversation-summary-generator";
import type { ResearchReportGenerator } from "./application/ports/research-report-generator";
import type {
  ArtifactRepository,
  ConversationRepository,
  ConversationSummaryRepository,
  MessageRepository,
  PinnedContextRepository,
  ToolCallRepository,
  ApprovalRequestRepository,
} from "./application/ports/chat-repositories";
import type { TokenEstimator } from "./application/ports/token-estimator";
import { RecordToolCallUseCase } from "./application/record-tool-call.use-case";
import { RunChatAgentTurnUseCase } from "./application/run-chat-agent-turn.use-case";
import { AgentActivityStore } from "./application/agent-activity.store";
import { SearchConversationHistoryUseCase } from "./application/search-conversation-history.use-case";
import { SummarizeConversationUseCase } from "./application/summarize-conversation.use-case";
import { ToolRegistry } from "./application/tool-registry";
import {
  GetConversationSummaryAgentTool,
  SearchConversationHistoryAgentTool,
} from "./application/tools/chat-memory-agent.tools";
import { UpdateToolCallUseCase } from "./application/update-tool-call.use-case";
import { GenerateResearchReportAgentTool } from "./application/tools/research-report-agent.tool";
import { RequestActionApprovalUseCase } from "./application/request-action-approval.use-case";
import {
  ApproveActionRequestUseCase,
  RejectActionRequestUseCase,
} from "./application/resolve-action-approval.use-cases";
import {
  GetApprovalRequestUseCase,
  GetArtifactUseCase,
  ListApprovalRequestsUseCase,
  ListArtifactsUseCase,
  ListToolCallsUseCase,
} from "./application/read-chat-records.use-cases";
import type { ChatAgentProvider } from "./domain/chat-agent";
import { createChatAgentProvider } from "./infrastructure/agent/chat-agent-provider.factory";
import { ConservativeTokenEstimator } from "./infrastructure/memory/conservative-token-estimator";
import { DisabledConversationSummaryGenerator } from "./infrastructure/memory/deterministic-conversation-summary.generator";
import { OpenAiConversationSummaryGenerator } from "./infrastructure/memory/openai-conversation-summary.generator";
import { ArtifactEntity } from "./infrastructure/persistence/artifact.entity";
import { ApprovalRequestEntity } from "./infrastructure/persistence/approval-request.entity";
import { ConversationSummaryEntity } from "./infrastructure/persistence/conversation-summary.entity";
import { ConversationEntity } from "./infrastructure/persistence/conversation.entity";
import { MessageEntity } from "./infrastructure/persistence/message.entity";
import { PinnedContextEntity } from "./infrastructure/persistence/pinned-context.entity";
import { ToolCallEntity } from "./infrastructure/persistence/tool-call.entity";
import {
  TypeOrmArtifactRepository,
  TypeOrmConversationRepository,
  TypeOrmConversationSummaryRepository,
  TypeOrmMessageRepository,
  TypeOrmPinnedContextRepository,
  TypeOrmToolCallRepository,
  TypeOrmApprovalRequestRepository,
} from "./infrastructure/persistence/typeorm-chat.repositories";
import { ChatController } from "./presentation/chat.controller";
import { ChatRecordsController } from "./presentation/chat-records.controller";
import { DisabledResearchReportGenerator } from "./infrastructure/reports/disabled-research-report.generator";
import { OpenAiResearchReportGenerator } from "./infrastructure/reports/openai-research-report.generator";
import { ExperimentsModule } from "../experiments/experiments.module";
import { QueryResearchEvidenceUseCase } from "../experiments/application/read-research.use-cases";
import { createResearchEvidenceAgentTools } from "./application/tools/research-evidence-agent.tools";
import { GetOrCreatePaperApprovalConversationUseCase } from "./application/get-or-create-paper-approval-conversation.use-case";

export const CHAT_CONVERSATION_REPOSITORY = Symbol(
  "CHAT_CONVERSATION_REPOSITORY",
);
export const CHAT_MESSAGE_REPOSITORY = Symbol("CHAT_MESSAGE_REPOSITORY");
export const CHAT_SUMMARY_REPOSITORY = Symbol("CHAT_SUMMARY_REPOSITORY");
export const CHAT_PINNED_CONTEXT_REPOSITORY = Symbol(
  "CHAT_PINNED_CONTEXT_REPOSITORY",
);
export const CHAT_TOOL_CALL_REPOSITORY = Symbol("CHAT_TOOL_CALL_REPOSITORY");
export const CHAT_ARTIFACT_REPOSITORY = Symbol("CHAT_ARTIFACT_REPOSITORY");
export const CHAT_SUMMARY_GENERATOR = Symbol("CHAT_SUMMARY_GENERATOR");
export const CHAT_TOKEN_ESTIMATOR = Symbol("CHAT_TOKEN_ESTIMATOR");
export const CHAT_AGENT_PROVIDER = Symbol("CHAT_AGENT_PROVIDER");
export const CHAT_APPROVAL_REPOSITORY = Symbol("CHAT_APPROVAL_REPOSITORY");
export const CHAT_REPORT_GENERATOR = Symbol("CHAT_REPORT_GENERATOR");

const repositoryProviders = [
  {
    provide: CHAT_CONVERSATION_REPOSITORY,
    useExisting: TypeOrmConversationRepository,
  },
  { provide: CHAT_MESSAGE_REPOSITORY, useExisting: TypeOrmMessageRepository },
  {
    provide: CHAT_SUMMARY_REPOSITORY,
    useExisting: TypeOrmConversationSummaryRepository,
  },
  {
    provide: CHAT_PINNED_CONTEXT_REPOSITORY,
    useExisting: TypeOrmPinnedContextRepository,
  },
  {
    provide: CHAT_TOOL_CALL_REPOSITORY,
    useExisting: TypeOrmToolCallRepository,
  },
  { provide: CHAT_ARTIFACT_REPOSITORY, useExisting: TypeOrmArtifactRepository },
  {
    provide: CHAT_APPROVAL_REPOSITORY,
    useExisting: TypeOrmApprovalRequestRepository,
  },
];

@Module({
  imports: [
    ExperimentsModule,
    TypeOrmModule.forFeature([
      ConversationEntity,
      MessageEntity,
      ConversationSummaryEntity,
      PinnedContextEntity,
      ToolCallEntity,
      ArtifactEntity,
      ApprovalRequestEntity,
    ]),
  ],
  controllers: [ChatController, ChatRecordsController],
  providers: [
    AgentActivityStore,
    TypeOrmConversationRepository,
    TypeOrmMessageRepository,
    TypeOrmConversationSummaryRepository,
    TypeOrmPinnedContextRepository,
    TypeOrmToolCallRepository,
    TypeOrmArtifactRepository,
    TypeOrmApprovalRequestRepository,
    ...repositoryProviders,
    {
      provide: CHAT_TOKEN_ESTIMATOR,
      useClass: ConservativeTokenEstimator,
    },
    {
      provide: CHAT_SUMMARY_GENERATOR,
      inject: [ConfigService],
      useFactory: (
        configService: ConfigService<AppEnvironment, true>,
      ): ConversationSummaryGenerator => {
        const config = configService.getOrThrow("intelligence", {
          infer: true,
        });
        if (
          config.provider === "disabled" ||
          config.model === null ||
          !config.capabilities.supportsStructuredOutput
        ) {
          return new DisabledConversationSummaryGenerator();
        }
        return new OpenAiConversationSummaryGenerator({
          apiKey: config.apiKey,
          model: config.model,
          timeoutMs: config.timeoutMs,
          baseUrl: config.baseUrl,
          provider: config.provider,
        });
      },
    },
    {
      provide: CHAT_AGENT_PROVIDER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnvironment, true>) =>
        createChatAgentProvider(
          configService.getOrThrow("intelligence", { infer: true }),
        ),
    },
    {
      provide: CHAT_REPORT_GENERATOR,
      inject: [ConfigService],
      useFactory: (
        configService: ConfigService<AppEnvironment, true>,
      ): ResearchReportGenerator => {
        const config = configService.getOrThrow("intelligence", {
          infer: true,
        });
        if (
          config.provider === "disabled" ||
          config.model === null ||
          !config.capabilities.supportsStructuredOutput
        ) {
          return new DisabledResearchReportGenerator();
        }
        return new OpenAiResearchReportGenerator({
          apiKey: config.apiKey,
          model: config.model,
          timeoutMs: config.timeoutMs,
          baseUrl: config.baseUrl,
          provider: config.provider,
        });
      },
    },
    {
      provide: CreateConversationUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) =>
        new CreateConversationUseCase(repository),
    },
    {
      provide: GetOrCreatePaperApprovalConversationUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) =>
        new GetOrCreatePaperApprovalConversationUseCase(repository),
    },
    {
      provide: ListConversationsUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) =>
        new ListConversationsUseCase(repository),
    },
    {
      provide: GetConversationUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) =>
        new GetConversationUseCase(repository),
    },
    {
      provide: ArchiveConversationUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY],
      useFactory: (repository: ConversationRepository) =>
        new ArchiveConversationUseCase(repository),
    },
    {
      provide: AppendConversationMessageUseCase,
      inject: [CHAT_MESSAGE_REPOSITORY],
      useFactory: (repository: MessageRepository) =>
        new AppendConversationMessageUseCase(repository),
    },
    {
      provide: ListConversationMessagesUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY, CHAT_MESSAGE_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        messages: MessageRepository,
      ) => new ListConversationMessagesUseCase(conversations, messages),
    },
    {
      provide: SearchConversationHistoryUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY, CHAT_MESSAGE_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        messages: MessageRepository,
      ) => new SearchConversationHistoryUseCase(conversations, messages),
    },
    {
      provide: ToolRegistry,
      inject: [
        SearchConversationHistoryUseCase,
        CHAT_SUMMARY_REPOSITORY,
        GenerateResearchReportUseCase,
        QueryResearchEvidenceUseCase,
      ],
      useFactory: (
        searchHistory: SearchConversationHistoryUseCase,
        summaries: ConversationSummaryRepository,
        reports: GenerateResearchReportUseCase,
        researchEvidence: QueryResearchEvidenceUseCase,
      ) =>
        new ToolRegistry([
          new SearchConversationHistoryAgentTool(searchHistory),
          new GetConversationSummaryAgentTool(summaries),
          new GenerateResearchReportAgentTool(reports),
          ...createResearchEvidenceAgentTools(researchEvidence),
        ]),
    },
    {
      provide: SummarizeConversationUseCase,
      inject: [
        CHAT_CONVERSATION_REPOSITORY,
        CHAT_MESSAGE_REPOSITORY,
        CHAT_SUMMARY_REPOSITORY,
        CHAT_SUMMARY_GENERATOR,
      ],
      useFactory: (
        conversations: ConversationRepository,
        messages: MessageRepository,
        summaries: ConversationSummaryRepository,
        generator: ConversationSummaryGenerator,
      ) =>
        new SummarizeConversationUseCase(
          conversations,
          messages,
          summaries,
          generator,
        ),
    },
    {
      provide: BuildConversationContextUseCase,
      inject: [
        CHAT_MESSAGE_REPOSITORY,
        CHAT_SUMMARY_REPOSITORY,
        CHAT_PINNED_CONTEXT_REPOSITORY,
        CHAT_TOKEN_ESTIMATOR,
      ],
      useFactory: (
        messages: MessageRepository,
        summaries: ConversationSummaryRepository,
        pinned: PinnedContextRepository,
        estimator: TokenEstimator,
      ) =>
        new BuildConversationContextUseCase(
          messages,
          summaries,
          pinned,
          estimator,
        ),
    },
    {
      provide: PinConversationContextUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY, CHAT_PINNED_CONTEXT_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        pinned: PinnedContextRepository,
      ) => new PinConversationContextUseCase(conversations, pinned),
    },
    {
      provide: RecordToolCallUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY, CHAT_TOOL_CALL_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        toolCalls: ToolCallRepository,
      ) => new RecordToolCallUseCase(conversations, toolCalls),
    },
    {
      provide: UpdateToolCallUseCase,
      inject: [CHAT_TOOL_CALL_REPOSITORY],
      useFactory: (toolCalls: ToolCallRepository) =>
        new UpdateToolCallUseCase(toolCalls),
    },
    {
      provide: CreateArtifactRecordUseCase,
      inject: [
        CHAT_CONVERSATION_REPOSITORY,
        CHAT_MESSAGE_REPOSITORY,
        CHAT_ARTIFACT_REPOSITORY,
      ],
      useFactory: (
        conversations: ConversationRepository,
        messages: MessageRepository,
        artifacts: ArtifactRepository,
      ) => new CreateArtifactRecordUseCase(conversations, messages, artifacts),
    },
    {
      provide: GenerateResearchReportUseCase,
      inject: [
        CHAT_CONVERSATION_REPOSITORY,
        CHAT_MESSAGE_REPOSITORY,
        CHAT_ARTIFACT_REPOSITORY,
        CHAT_REPORT_GENERATOR,
      ],
      useFactory: (
        conversations: ConversationRepository,
        messages: MessageRepository,
        artifacts: ArtifactRepository,
        generator: ResearchReportGenerator,
      ) =>
        new GenerateResearchReportUseCase(
          conversations,
          messages,
          artifacts,
          generator,
        ),
    },
    {
      provide: RequestActionApprovalUseCase,
      inject: [
        CHAT_CONVERSATION_REPOSITORY,
        CHAT_MESSAGE_REPOSITORY,
        CHAT_TOOL_CALL_REPOSITORY,
        CHAT_APPROVAL_REPOSITORY,
      ],
      useFactory: (
        conversations: ConversationRepository,
        messages: MessageRepository,
        toolCalls: ToolCallRepository,
        approvals: ApprovalRequestRepository,
      ) =>
        new RequestActionApprovalUseCase(
          conversations,
          messages,
          toolCalls,
          approvals,
        ),
    },
    {
      provide: ApproveActionRequestUseCase,
      inject: [CHAT_APPROVAL_REPOSITORY],
      useFactory: (approvals: ApprovalRequestRepository) =>
        new ApproveActionRequestUseCase(approvals),
    },
    {
      provide: RejectActionRequestUseCase,
      inject: [CHAT_APPROVAL_REPOSITORY],
      useFactory: (approvals: ApprovalRequestRepository) =>
        new RejectActionRequestUseCase(approvals),
    },
    {
      provide: ListApprovalRequestsUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY, CHAT_APPROVAL_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        approvals: ApprovalRequestRepository,
      ) => new ListApprovalRequestsUseCase(conversations, approvals),
    },
    {
      provide: GetApprovalRequestUseCase,
      inject: [CHAT_APPROVAL_REPOSITORY],
      useFactory: (approvals: ApprovalRequestRepository) =>
        new GetApprovalRequestUseCase(approvals),
    },
    {
      provide: ListArtifactsUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY, CHAT_ARTIFACT_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        artifacts: ArtifactRepository,
      ) => new ListArtifactsUseCase(conversations, artifacts),
    },
    {
      provide: GetArtifactUseCase,
      inject: [CHAT_ARTIFACT_REPOSITORY],
      useFactory: (artifacts: ArtifactRepository) =>
        new GetArtifactUseCase(artifacts),
    },
    {
      provide: ListToolCallsUseCase,
      inject: [CHAT_CONVERSATION_REPOSITORY, CHAT_TOOL_CALL_REPOSITORY],
      useFactory: (
        conversations: ConversationRepository,
        toolCalls: ToolCallRepository,
      ) => new ListToolCallsUseCase(conversations, toolCalls),
    },
    {
      provide: RunChatAgentTurnUseCase,
      inject: [
        AppendConversationMessageUseCase,
        SummarizeConversationUseCase,
        BuildConversationContextUseCase,
        RecordToolCallUseCase,
        UpdateToolCallUseCase,
        ToolRegistry,
        CHAT_AGENT_PROVIDER,
        CHAT_TOKEN_ESTIMATOR,
        AgentActivityStore,
      ],
      useFactory: (
        appendMessage: AppendConversationMessageUseCase,
        summarizeConversation: SummarizeConversationUseCase,
        buildContext: BuildConversationContextUseCase,
        recordToolCall: RecordToolCallUseCase,
        updateToolCall: UpdateToolCallUseCase,
        toolRegistry: ToolRegistry,
        provider: ChatAgentProvider,
        estimator: TokenEstimator,
        activityStore: AgentActivityStore,
      ) =>
        new RunChatAgentTurnUseCase(
          appendMessage,
          summarizeConversation,
          buildContext,
          recordToolCall,
          updateToolCall,
          toolRegistry,
          provider,
          estimator,
          activityStore,
        ),
    },
  ],
  exports: [
    CreateConversationUseCase,
    GetOrCreatePaperApprovalConversationUseCase,
    AppendConversationMessageUseCase,
    ListConversationMessagesUseCase,
    SearchConversationHistoryUseCase,
    SummarizeConversationUseCase,
    BuildConversationContextUseCase,
    PinConversationContextUseCase,
    RecordToolCallUseCase,
    UpdateToolCallUseCase,
    CreateArtifactRecordUseCase,
    GenerateResearchReportUseCase,
    RequestActionApprovalUseCase,
    ApproveActionRequestUseCase,
    RejectActionRequestUseCase,
    ListApprovalRequestsUseCase,
    GetApprovalRequestUseCase,
    ListArtifactsUseCase,
    GetArtifactUseCase,
    ListToolCallsUseCase,
    RunChatAgentTurnUseCase,
  ],
})
export class ChatModule {}
