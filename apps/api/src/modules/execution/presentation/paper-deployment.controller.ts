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
import { toStrategyGenome } from "../../strategies/contracts/strategy-genome.dto";
import { DEFAULT_RISK_POLICY } from "../../risk/domain/risk-policy";
import { EvaluatePaperDeploymentUseCase } from "../application/evaluate-paper-deployment.use-case";
import {
  ActivatePaperDeploymentUseCase,
  CreatePaperDeploymentUseCase,
  CreateQualifiedPaperDeploymentUseCase,
  GetPaperDeploymentUseCase,
  ListPaperDeploymentsUseCase,
  PausePaperDeploymentUseCase,
  StopPaperDeploymentUseCase,
} from "../application/paper-deployment.use-cases";
import { GetDeploymentAuditTrailUseCase } from "../application/submission-and-audit.use-cases";
import {
  ExecutionNotFoundError,
  ExecutionValidationError,
} from "../domain/execution-errors";
import { DEFAULT_EXECUTION_POLICY } from "../domain/execution-policy";
import { DEFAULT_PAPER_RUNTIME_POLICY } from "../domain/paper-runtime";
import {
  ExecuteApprovedPaperActionUseCase,
  ReconcilePaperOrderUseCase,
  RunPaperDeploymentCycleUseCase,
} from "../application/paper-runtime.use-cases";
import {
  CreatePaperDeploymentRequestDto,
  EvaluatePaperDeploymentRequestDto,
} from "./dto/paper-deployment.request.dto";
import {
  PaperDeploymentAuditsResponseDto,
  PaperDeploymentEvaluationResponseDto,
  PaperDeploymentResponseDto,
  toEvaluationResponse,
  toPaperDeploymentResponse,
  toReconciliationResponse,
  toRuntimeResponse,
  PaperOrderReconciliationResponseDto,
  PaperRuntimeResponseDto,
} from "./dto/paper-deployment.response.dto";
import { GetOrCreatePaperApprovalConversationUseCase } from "../../chat/application/get-or-create-paper-approval-conversation.use-case";

const mapExecutionError = (error: unknown): never => {
  if (error instanceof ExecutionNotFoundError)
    throw new NotFoundException(error.message);
  if (error instanceof ExecutionValidationError)
    throw new BadRequestException(error.message);
  throw error;
};

@ApiTags("paper deployments")
@Controller("paper/deployments")
export class PaperDeploymentController {
  public constructor(
    private readonly createDeployment: CreatePaperDeploymentUseCase,
    private readonly createQualifiedDeployment: CreateQualifiedPaperDeploymentUseCase,
    private readonly listDeployments: ListPaperDeploymentsUseCase,
    private readonly getDeployment: GetPaperDeploymentUseCase,
    private readonly activateDeployment: ActivatePaperDeploymentUseCase,
    private readonly pauseDeployment: PausePaperDeploymentUseCase,
    private readonly stopDeployment: StopPaperDeploymentUseCase,
    private readonly evaluateDeployment: EvaluatePaperDeploymentUseCase,
    private readonly getAudits: GetDeploymentAuditTrailUseCase,
    private readonly getOrCreatePaperApprovalConversation: GetOrCreatePaperApprovalConversationUseCase,
    private readonly runCycle: RunPaperDeploymentCycleUseCase,
    private readonly executeApprovedAction: ExecuteApprovedPaperActionUseCase,
    private readonly reconcileOrder: ReconcilePaperOrderUseCase,
  ) {}

  @Post("from-research/:strategyId")
  @ApiOperation({
    summary: "Create a paper deployment from persisted qualification truth.",
    description:
      "Loads the exact qualified research champion and genome from the research database; the client cannot forge qualification evidence.",
  })
  @ApiCreatedResponse({ type: PaperDeploymentResponseDto })
  public async createFromResearch(
    @Param("strategyId", new ParseUUIDPipe()) strategyId: string,
  ): Promise<PaperDeploymentResponseDto> {
    try {
      return toPaperDeploymentResponse(
        await this.createQualifiedDeployment.execute(strategyId, new Date()),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Post()
  @ApiOperation({
    summary:
      "Create a paper-only deployment for a qualified research champion.",
    description:
      "Creation and activation never place an order. No Alpaca connection exists in BE-007B.",
  })
  @ApiCreatedResponse({ type: PaperDeploymentResponseDto })
  @ApiBadRequestResponse({
    description:
      "Qualification, genome, symbol, or paper-mode validation failed.",
  })
  public async create(
    @Body() request: CreatePaperDeploymentRequestDto,
  ): Promise<PaperDeploymentResponseDto> {
    try {
      return toPaperDeploymentResponse(
        await this.createDeployment.execute({
          ...request,
          strategyGenome: toStrategyGenome(request.strategyGenome),
          createdAt: new Date(),
        }),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Get()
  @ApiOperation({ summary: "List persisted paper deployments." })
  @ApiOkResponse({ type: PaperDeploymentResponseDto, isArray: true })
  public async list(): Promise<readonly PaperDeploymentResponseDto[]> {
    return (await this.listDeployments.execute()).map(
      toPaperDeploymentResponse,
    );
  }

  @Get(":deploymentId")
  @ApiOperation({ summary: "Retrieve one persisted paper deployment." })
  @ApiOkResponse({ type: PaperDeploymentResponseDto })
  @ApiNotFoundResponse({ description: "Deployment not found." })
  public async get(
    @Param("deploymentId", new ParseUUIDPipe()) deploymentId: string,
  ): Promise<PaperDeploymentResponseDto> {
    try {
      return toPaperDeploymentResponse(
        await this.getDeployment.execute(deploymentId),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Post(":deploymentId/activate")
  @ApiOperation({
    summary: "Activate observation for a paper deployment.",
    description:
      "Activation produces no decision, OrderIntent, or broker submission.",
  })
  @ApiOkResponse({ type: PaperDeploymentResponseDto })
  public async activate(
    @Param("deploymentId", new ParseUUIDPipe()) deploymentId: string,
  ): Promise<PaperDeploymentResponseDto> {
    try {
      return toPaperDeploymentResponse(
        await this.activateDeployment.execute(deploymentId, new Date()),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Post(":deploymentId/pause")
  @ApiOperation({ summary: "Pause a paper deployment without trading." })
  @ApiOkResponse({ type: PaperDeploymentResponseDto })
  public async pause(
    @Param("deploymentId", new ParseUUIDPipe()) deploymentId: string,
  ): Promise<PaperDeploymentResponseDto> {
    try {
      return toPaperDeploymentResponse(
        await this.pauseDeployment.execute(deploymentId, new Date()),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Post(":deploymentId/stop")
  @ApiOperation({
    summary: "Stop a paper deployment without deleting its audit history.",
  })
  @ApiOkResponse({ type: PaperDeploymentResponseDto })
  public async stop(
    @Param("deploymentId", new ParseUUIDPipe()) deploymentId: string,
  ): Promise<PaperDeploymentResponseDto> {
    try {
      return toPaperDeploymentResponse(
        await this.stopDeployment.execute(deploymentId, new Date()),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Post(":deploymentId/evaluate")
  @ApiOperation({
    summary: "Evaluate supplied paper-market context deterministically.",
    description:
      "Uses the canonical strategy signal engine, exact approval binding, and RiskGuard. An approved result is submission-ready only; this endpoint has no broker call.",
  })
  @ApiOkResponse({ type: PaperDeploymentEvaluationResponseDto })
  public async evaluate(
    @Param("deploymentId", new ParseUUIDPipe()) deploymentId: string,
    @Body() request: EvaluatePaperDeploymentRequestDto,
  ): Promise<PaperDeploymentEvaluationResponseDto> {
    try {
      return toEvaluationResponse(
        await this.evaluateDeployment.execute({
          deploymentId,
          bars: request.bars.map((bar) => ({
            ...bar,
            timestamp: new Date(bar.timestamp),
          })),
          account: {
            ...request.account,
            timestamp: new Date(request.account.timestamp),
          },
          position: { ...request.position },
          executionPolicy: DEFAULT_EXECUTION_POLICY,
          riskPolicy: DEFAULT_RISK_POLICY,
          currentTime: new Date(request.currentTime),
          approvalConversationId: request.approvalConversationId,
          approvalRequestId: request.approvalRequestId,
        }),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Get(":deploymentId/audits")
  @ApiOperation({
    summary: "Retrieve deterministic decision and order-intent audits.",
  })
  @ApiOkResponse({ type: PaperDeploymentAuditsResponseDto })
  public async audits(
    @Param("deploymentId", new ParseUUIDPipe()) deploymentId: string,
  ): Promise<PaperDeploymentAuditsResponseDto> {
    return this.getAudits.execute(deploymentId);
  }

  @Post(":deploymentId/run-cycle")
  @ApiOperation({
    summary: "Run one explicit Alpaca PAPER deployment cycle.",
    description:
      "Loads fresh broker state and bars, evaluates the canonical deterministic strategy, and creates or reuses a backend-owned approval conversation when human approval is required. It accepts no order fields and never auto-approves an entry.",
  })
  @ApiOkResponse({ type: PaperRuntimeResponseDto })
  public async cycle(
    @Param("deploymentId", new ParseUUIDPipe())
    deploymentId: string,
  ): Promise<PaperRuntimeResponseDto> {
    try {
      const deployment = await this.getDeployment.execute(deploymentId);

      const approvalConversation =
        deployment.status === "active"
          ? await this.getOrCreatePaperApprovalConversation.execute({
              deploymentId: deployment.id,
              strategyId: deployment.strategyId,
              symbol: deployment.symbol,
            })
          : null;

      return toRuntimeResponse(
        await this.runCycle.execute({
          deploymentId,
          ...(approvalConversation === null
            ? {}
            : {
                approvalConversationId: approvalConversation.id,
              }),
          currentTime: new Date(),
          runtimePolicy: DEFAULT_PAPER_RUNTIME_POLICY,
          executionPolicy: DEFAULT_EXECUTION_POLICY,
          riskPolicy: DEFAULT_RISK_POLICY,
        }),
      );
    } catch (error: unknown) {
      return mapExecutionError(error);
    }
  }

  @Post("approvals/:approvalId/execute")
  @ApiOperation({
    summary: "Execute one exact human-approved Alpaca PAPER action.",
    description:
      "Accepts an approval ID only. It refreshes account, position, and price evidence, checks approval age/deviation, reruns RiskGuard, and only then may submit an ApprovedOrderIntent.",
  })
  @ApiOkResponse({ type: PaperRuntimeResponseDto })
  public async executeApproval(
    @Param("approvalId", new ParseUUIDPipe()) approvalId: string,
  ): Promise<PaperRuntimeResponseDto> {
    return toRuntimeResponse(
      await this.executeApprovedAction.execute({
        approvalRequestId: approvalId,
        currentTime: new Date(),
        runtimePolicy: DEFAULT_PAPER_RUNTIME_POLICY,
        executionPolicy: DEFAULT_EXECUTION_POLICY,
        riskPolicy: DEFAULT_RISK_POLICY,
      }),
    );
  }

  @Post("orders/:orderAuditId/reconcile")
  @ApiOperation({
    summary: "Reconcile a locally audited Alpaca PAPER order.",
    description:
      "Loads the broker reference from local audit state; no arbitrary broker order ID or order payload is accepted.",
  })
  @ApiOkResponse({ type: PaperOrderReconciliationResponseDto })
  public async reconcile(
    @Param("orderAuditId", new ParseUUIDPipe()) orderAuditId: string,
  ): Promise<PaperOrderReconciliationResponseDto> {
    return toReconciliationResponse(
      await this.reconcileOrder.execute({
        orderAuditId,
        observedAt: new Date(),
      }),
    );
  }
}
