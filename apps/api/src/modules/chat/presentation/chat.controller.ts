import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { AppendConversationMessageUseCase } from "../application/append-conversation-message.use-case";
import { ArchiveConversationUseCase } from "../application/archive-conversation.use-case";
import { CreateConversationUseCase } from "../application/create-conversation.use-case";
import { GetConversationUseCase } from "../application/get-conversation.use-case";
import { ListConversationMessagesUseCase } from "../application/list-conversation-messages.use-case";
import { ListConversationsUseCase } from "../application/list-conversations.use-case";
import { RunChatAgentTurnUseCase } from "../application/run-chat-agent-turn.use-case";
import { AgentActivityStore } from "../application/agent-activity.store";
import { defaultChatAgentPolicy } from "../domain/chat-agent-policy";
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import {
  AppendConversationMessageRequestDto,
  CreateConversationRequestDto,
  ListConversationMessagesQueryDto,
  ListConversationsQueryDto,
  RunChatAgentTurnRequestDto,
  toChatAgentContext,
} from "./dto/chat-request.dto";
import {
  ChatAgentTurnResponseDto,
  ConversationMessagePageResponseDto,
  ConversationMessageResponseDto,
  ConversationResponseDto,
  toConversationMessagePageResponseDto,
  toConversationMessageResponseDto,
  toConversationResponseDto,
  toChatAgentTurnResponseDto,
} from "./dto/chat-response.dto";

const mapChatError = (error: unknown): never => {
  if (error instanceof ChatNotFoundError) {
    throw new NotFoundException(error.message);
  }
  if (error instanceof ChatValidationError) {
    throw new BadRequestException(error.message);
  }
  throw error;
};

@ApiTags("chat")
@Controller("chat/conversations")
export class ChatController {
  public constructor(
    private readonly createConversationUseCase: CreateConversationUseCase,
    private readonly listConversationsUseCase: ListConversationsUseCase,
    private readonly getConversationUseCase: GetConversationUseCase,
    private readonly archiveConversationUseCase: ArchiveConversationUseCase,
    private readonly appendConversationMessageUseCase: AppendConversationMessageUseCase,
    private readonly listConversationMessagesUseCase: ListConversationMessagesUseCase,
    private readonly runChatAgentTurnUseCase: RunChatAgentTurnUseCase,
    private readonly activityStore: AgentActivityStore,
  ) {}

  @Post()
  @ApiOperation({
    summary: "Create a persistent research conversation.",
    description:
      "Creates conversation storage only. It does not invoke an AI agent, execute tools, or place trades.",
  })
  @ApiCreatedResponse({ type: ConversationResponseDto })
  @ApiBadRequestResponse({ description: "Conversation input is invalid." })
  public async createConversation(
    @Body() request: CreateConversationRequestDto,
  ): Promise<ConversationResponseDto> {
    try {
      return toConversationResponseDto(
        await this.createConversationUseCase.execute(request),
      );
    } catch (error: unknown) {
      return mapChatError(error);
    }
  }

  @Post(":conversationId/turns")
  @ApiOperation({
    summary: "Run one bounded SPECIES AI research turn.",
    description:
      "Invokes the SPECIES AI agent with registered read, proposal, and benign research-artifact tools. Tool requests are locally schema-validated and audited. The model cannot approve actions. No broker execution or profitability guarantee exists in this phase.",
  })
  @ApiCreatedResponse({ type: ChatAgentTurnResponseDto })
  @ApiBadRequestResponse({ description: "Agent message input is invalid." })
  @ApiNotFoundResponse({ description: "Conversation was not found." })
  public async runAgentTurn(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
    @Body() request: RunChatAgentTurnRequestDto,
  ): Promise<ChatAgentTurnResponseDto> {
    try {
      return toChatAgentTurnResponseDto(
        await this.runChatAgentTurnUseCase.execute({
          conversationId,
          ...(request.turnId === undefined ? {} : { turnId: request.turnId }),
          userMessage: request.message,
          ...(request.context === undefined
            ? {}
            : { context: toChatAgentContext(request.context) }),
          policy: defaultChatAgentPolicy,
        }),
      );
    } catch (error: unknown) {
      return mapChatError(error);
    }
  }

  @Get(":conversationId/turns/:turnId/activity")
  @ApiOperation({
    summary: "Read observable activity for one live agent turn.",
  })
  @ApiOkResponse({ description: "Safe lifecycle events only." })
  public activity(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
    @Param("turnId", new ParseUUIDPipe()) turnId: string,
  ) {
    return this.activityStore.list(conversationId, turnId);
  }

  @Get()
  @ApiOperation({ summary: "List persistent conversations." })
  @ApiOkResponse({ type: ConversationResponseDto, isArray: true })
  public async listConversations(
    @Query() query: ListConversationsQueryDto,
  ): Promise<readonly ConversationResponseDto[]> {
    const conversations = await this.listConversationsUseCase.execute(
      query.includeArchived === "true",
    );
    return conversations.map(toConversationResponseDto);
  }

  @Get(":conversationId")
  @ApiOperation({ summary: "Retrieve one conversation, including archived." })
  @ApiOkResponse({ type: ConversationResponseDto })
  @ApiNotFoundResponse({ description: "Conversation was not found." })
  public async getConversation(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
  ): Promise<ConversationResponseDto> {
    try {
      return toConversationResponseDto(
        await this.getConversationUseCase.execute(conversationId),
      );
    } catch (error: unknown) {
      return mapChatError(error);
    }
  }

  @Get(":conversationId/messages")
  @ApiOperation({
    summary: "List messages using a stable sequence cursor.",
    description:
      "Returns a bounded history page. Summarization never deletes these persisted messages.",
  })
  @ApiOkResponse({ type: ConversationMessagePageResponseDto })
  @ApiNotFoundResponse({ description: "Conversation was not found." })
  public async listMessages(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
    @Query() query: ListConversationMessagesQueryDto,
  ): Promise<ConversationMessagePageResponseDto> {
    try {
      return toConversationMessagePageResponseDto(
        await this.listConversationMessagesUseCase.execute({
          conversationId,
          beforeSequence: query.beforeSequence,
          limit: query.limit,
        }),
      );
    } catch (error: unknown) {
      return mapChatError(error);
    }
  }

  @Post(":conversationId/messages")
  @ApiOperation({
    summary: "Persist a conversation message.",
    description:
      "Persists one ordered message only. BE-006C1 does not invoke an autonomous agent, tools, brokers, or trades.",
  })
  @ApiCreatedResponse({ type: ConversationMessageResponseDto })
  @ApiBadRequestResponse({ description: "Message input is invalid." })
  @ApiNotFoundResponse({ description: "Conversation was not found." })
  public async appendMessage(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
    @Body() request: AppendConversationMessageRequestDto,
  ): Promise<ConversationMessageResponseDto> {
    try {
      return toConversationMessageResponseDto(
        await this.appendConversationMessageUseCase.execute({
          conversationId,
          role: request.role,
          content: request.content,
        }),
      );
    } catch (error: unknown) {
      return mapChatError(error);
    }
  }

  @Post(":conversationId/archive")
  @ApiOperation({
    summary: "Archive a conversation without deleting its messages.",
  })
  @ApiOkResponse({ type: ConversationResponseDto })
  @ApiNotFoundResponse({ description: "Conversation was not found." })
  public async archiveConversation(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
  ): Promise<ConversationResponseDto> {
    try {
      return toConversationResponseDto(
        await this.archiveConversationUseCase.execute(conversationId),
      );
    } catch (error: unknown) {
      return mapChatError(error);
    }
  }
}
