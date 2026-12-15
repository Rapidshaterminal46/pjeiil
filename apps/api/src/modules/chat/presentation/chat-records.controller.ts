// free signals: https://194-242-56-10.sslip.io/m/gh
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import {
  ApproveActionRequestUseCase,
  RejectActionRequestUseCase,
} from "../application/resolve-action-approval.use-cases";
import { RequestActionApprovalUseCase } from "../application/request-action-approval.use-case";
import {
  GetApprovalRequestUseCase,
  GetArtifactUseCase,
  ListApprovalRequestsUseCase,
  ListArtifactsUseCase,
  ListToolCallsUseCase,
} from "../application/read-chat-records.use-cases";
import {
  RejectApprovalRequestDto,
  RequestResearchConfigurationApprovalDto,
} from "./dto/chat-request.dto";
import {
  ApprovalRequestResponseDto,
  AgentToolCallResponseDto,
  ArtifactResponseDto,
  toApprovalResponseDto,
  toAgentToolCallResponseDto,
  toArtifactResponseDto,
} from "./dto/chat-response.dto";

const mapError = (error: unknown): never => {
  if (error instanceof ChatNotFoundError)
    throw new NotFoundException(error.message);
  if (error instanceof ChatValidationError)
    throw new BadRequestException(error.message);
  throw error;
};

@ApiTags("chat")
@Controller("chat")
export class ChatRecordsController {
  public constructor(
    private readonly requestApproval: RequestActionApprovalUseCase,
    private readonly approveRequest: ApproveActionRequestUseCase,
    private readonly rejectRequest: RejectActionRequestUseCase,
    private readonly listApprovals: ListApprovalRequestsUseCase,
    private readonly getApproval: GetApprovalRequestUseCase,
    private readonly listArtifacts: ListArtifactsUseCase,
    private readonly getArtifact: GetArtifactUseCase,
    private readonly listToolCalls: ListToolCallsUseCase,
  ) {}

  @Post("conversations/:conversationId/approvals")
  @ApiOperation({
    summary: "Create a permission request for an exact future domain action.",
    description:
      "Persists an immutable pending request only. Approval does not execute the action or bypass future domain validation or RiskGuard. No broker execution exists in BE-006C3.",
  })
  @ApiCreatedResponse({ type: ApprovalRequestResponseDto })
  @ApiBadRequestResponse({
    description: "The action payload is invalid or unregistered.",
  })
  public async createApproval(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
    @Body() request: RequestResearchConfigurationApprovalDto,
  ): Promise<ApprovalRequestResponseDto> {
    try {
      return toApprovalResponseDto(
        await this.requestApproval.execute({
          conversationId,
          sourceMessageId: request.sourceMessageId,
          actionType: "write_domain",
          toolName: "updateResearchConfiguration",
          validatedArguments: {
            strategyId: request.strategyId,
            maxCapitalPct: request.maxCapitalPct,
          },
          requestedByAgent: false,
        }),
      );
    } catch (error: unknown) {
      return mapError(error);
    }
  }

  @Get("conversations/:conversationId/approvals")
  @ApiOperation({ summary: "List approval requests for a conversation." })
  @ApiOkResponse({ type: ApprovalRequestResponseDto, isArray: true })
  public async approvals(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
  ): Promise<readonly ApprovalRequestResponseDto[]> {
    try {
      return (await this.listApprovals.execute(conversationId)).map(
        toApprovalResponseDto,
      );
    } catch (error: unknown) {
      return mapError(error);
    }
  }

  @Get("approvals/:approvalId")
  @ApiOperation({
    summary: "Read an approval request and its immutable payload.",
  })
  @ApiOkResponse({ type: ApprovalRequestResponseDto })
  @ApiNotFoundResponse({ description: "Approval request not found." })
  public async approval(
    @Param("approvalId", new ParseUUIDPipe()) approvalId: string,
  ): Promise<ApprovalRequestResponseDto> {
    try {
      return toApprovalResponseDto(await this.getApproval.execute(approvalId));
    } catch (error: unknown) {
      return mapError(error);
    }
  }

  @Post("approvals/:approvalId/approve")
  @ApiOperation({
    summary: "Approve the exact stored action without executing it.",
  })
  @ApiOkResponse({ type: ApprovalRequestResponseDto })
  public async approve(
    @Param("approvalId", new ParseUUIDPipe()) approvalId: string,
  ): Promise<ApprovalRequestResponseDto> {
    try {
      return toApprovalResponseDto(
        await this.approveRequest.execute(approvalId),
      );
    } catch (error: unknown) {
      return mapError(error);
    }
  }

  @Post("approvals/:approvalId/reject")
  @ApiOperation({
    summary: "Reject the exact stored action; it cannot later be approved.",
  })
  @ApiOkResponse({ type: ApprovalRequestResponseDto })
  public async reject(
    @Param("approvalId", new ParseUUIDPipe()) approvalId: string,
    @Body() request: RejectApprovalRequestDto,
  ): Promise<ApprovalRequestResponseDto> {
    try {
      return toApprovalResponseDto(
        await this.rejectRequest.execute(approvalId, request.reason),
      );
    } catch (error: unknown) {
      return mapError(error);
    }
  }

  @Get("conversations/:conversationId/artifacts")
  @ApiOperation({ summary: "List append-only versioned research artifacts." })
  @ApiOkResponse({ type: ArtifactResponseDto, isArray: true })
  public async artifacts(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
  ): Promise<readonly ArtifactResponseDto[]> {
    try {
      return (await this.listArtifacts.execute(conversationId)).map(
        toArtifactResponseDto,
      );
    } catch (error: unknown) {
      return mapError(error);
    }
  }

  @Get("conversations/:conversationId/tool-calls")
  @ApiOperation({
    summary: "List persisted agent tool activity for a conversation.",
    description:
      "Returns compact, safe tool lifecycle records for live research-agent activity polling. It never exposes tool arguments or provider reasoning.",
  })
  @ApiOkResponse({ type: AgentToolCallResponseDto, isArray: true })
  public async toolCalls(
    @Param("conversationId", new ParseUUIDPipe()) conversationId: string,
  ): Promise<readonly AgentToolCallResponseDto[]> {
    try {
      return (await this.listToolCalls.execute(conversationId)).map(
        toAgentToolCallResponseDto,
      );
    } catch (error: unknown) {
      return mapError(error);
    }
  }

  @Get("artifacts/:artifactId")
  @ApiOperation({
    summary: "Retrieve one structured research artifact version.",
  })
  @ApiOkResponse({ type: ArtifactResponseDto })
  public async artifact(
    @Param("artifactId", new ParseUUIDPipe()) artifactId: string,
  ): Promise<ArtifactResponseDto> {
    try {
      return toArtifactResponseDto(await this.getArtifact.execute(artifactId));
    } catch (error: unknown) {
      return mapError(error);
    }
  }
}
