import { calculateOrderIntentFingerprint } from "../../risk/domain/order-intent";
import type { RiskGuardDecision } from "../../risk/domain/risk-guard";
import type { RiskPolicy } from "../../risk/domain/risk-policy";
import { EvaluateOrderIntentRiskUseCase } from "../../risk/application/evaluate-order-intent-risk.use-case";
import type { MarketBar } from "../../strategies/domain/indicators";
import {
  translateDecisionToOrderIntent,
  type NoOrderReason,
  type PaperAccountSnapshot,
  type PositionSnapshot,
} from "../domain/decision-order";
import type { DeploymentEvaluationStatus } from "../domain/execution-audit";
import type { ExecutionPolicy } from "../domain/execution-policy";
import { requiresDecisionApproval } from "../domain/execution-policy";
import type { PaperDeployment } from "../domain/paper-deployment";
import { ExecutionNotFoundError } from "../domain/execution-errors";
import {
  createTradingDecision,
  type TradingDecision,
} from "../domain/trading-decision";
import type { ApprovedOrderIntent } from "../../risk/domain/risk-guard";
import { buildRiskContext } from "./build-risk-context";
import type {
  ExecutionAuditRepository,
  PaperDeploymentRepository,
} from "./ports/execution-repositories";
import type {
  PaperOrderApprovalPort,
  PaperOrderApprovalRecord,
} from "./ports/order-approval";

export interface EvaluatePaperDeploymentInput {
  readonly deploymentId: string;
  readonly bars: readonly MarketBar[];
  readonly account: PaperAccountSnapshot;
  readonly position: PositionSnapshot;
  readonly executionPolicy: ExecutionPolicy;
  readonly riskPolicy: RiskPolicy;
  readonly currentTime: Date;
  readonly approvalConversationId?: string;
  readonly approvalRequestId?: string;
}

export interface PaperDeploymentEvaluationResult {
  readonly status: DeploymentEvaluationStatus;
  readonly reason: NoOrderReason | "approval_context_required" | null;
  readonly deployment: PaperDeployment;
  readonly decision: TradingDecision | null;
  readonly orderIntentFingerprint: string | null;
  readonly approvalRequestId: string | null;
  readonly riskDecision: RiskGuardDecision | null;
  readonly approvedOrderIntent: ApprovedOrderIntent | null;
}

const approvalRequired = (
  decision: TradingDecision,
  executionPolicy: ExecutionPolicy,
  riskPolicy: RiskPolicy,
): boolean => {
  if (decision.action === "hold") return false;
  return decision.action === "exit_long" &&
    executionPolicy.allowAutomaticRiskReducingExit &&
    !executionPolicy.requireApprovalForExit
    ? false
    : requiresDecisionApproval(decision.action, executionPolicy) ||
        riskPolicy.requireUserApproval;
};

export class EvaluatePaperDeploymentUseCase {
  public constructor(
    private readonly deployments: PaperDeploymentRepository,
    private readonly audits: ExecutionAuditRepository,
    private readonly approvals: PaperOrderApprovalPort,
    private readonly riskGuard: EvaluateOrderIntentRiskUseCase,
  ) {}

  private async recordDecision(
    decision: TradingDecision,
    orderIntentFingerprint: string | null,
    outcome: DeploymentEvaluationStatus,
    createdAt: Date,
  ): Promise<void> {
    await this.audits.recordDecision({
      decision,
      orderIntentFingerprint,
      outcome,
      createdAt,
    });
  }

  private async resolveApproval(
    input: EvaluatePaperDeploymentInput,
    deployment: PaperDeployment,
    fingerprint: string,
    side: "buy" | "sell",
    quantity: number,
    referencePrice: number,
  ): Promise<PaperOrderApprovalRecord | null> {
    if (input.approvalRequestId !== undefined) {
      const existing = await this.approvals.find(input.approvalRequestId);
      if (
        existing !== null &&
        existing.deploymentId === deployment.id &&
        existing.orderIntentFingerprint === fingerprint
      ) {
        return existing;
      }
    }
    if (input.approvalConversationId === undefined) return null;
    return this.approvals.request({
      conversationId: input.approvalConversationId,
      deploymentId: deployment.id,
      orderIntentFingerprint: fingerprint,
      strategyId: deployment.strategyId,
      symbol: deployment.symbol,
      side,
      quantity,
      referencePrice,
    });
  }

  public async execute(
    input: EvaluatePaperDeploymentInput,
  ): Promise<PaperDeploymentEvaluationResult> {
    const deployment = await this.deployments.findById(input.deploymentId);
    if (deployment === null || deployment.status !== "active") {
      if (deployment === null) {
        throw new ExecutionNotFoundError("Paper deployment not found.");
      }
      return {
        status: "deployment_inactive",
        reason: null,
        deployment,
        decision: null,
        orderIntentFingerprint: null,
        approvalRequestId: null,
        riskDecision: null,
        approvedOrderIntent: null,
      };
    }
    const decision = createTradingDecision(
      deployment,
      input.bars,
      input.currentTime,
    );
    const translation = translateDecisionToOrderIntent(
      deployment,
      decision,
      input.account,
      input.position,
      input.executionPolicy,
      input.riskPolicy,
      input.currentTime,
    );
    if (translation.status === "no_order") {
      const status: DeploymentEvaluationStatus =
        translation.reason === "stale_decision"
          ? "stale_decision"
          : translation.reason === "signal_hold"
            ? "hold"
            : "no_order";
      await this.recordDecision(decision, null, status, input.currentTime);
      return {
        status,
        reason: translation.reason,
        deployment,
        decision,
        orderIntentFingerprint: null,
        approvalRequestId: null,
        riskDecision: null,
        approvedOrderIntent: null,
      };
    }
    const { orderIntent } = translation;
    const fingerprint = calculateOrderIntentFingerprint(orderIntent);
    const needsApproval = approvalRequired(
      decision,
      input.executionPolicy,
      input.riskPolicy,
    );
    let approval: PaperOrderApprovalRecord | null = null;
    if (needsApproval) {
      approval = await this.resolveApproval(
        input,
        deployment,
        fingerprint,
        orderIntent.side,
        orderIntent.quantity,
        orderIntent.referencePrice,
      );
      if (approval === null || approval.status !== "approved") {
        await Promise.all([
          this.recordDecision(
            decision,
            fingerprint,
            "approval_required",
            input.currentTime,
          ),
          this.audits.recordOrder({
            deploymentId: deployment.id,
            decisionFingerprint: decision.decisionFingerprint,
            orderIntent,
            orderIntentFingerprint: fingerprint,
            riskDecision: null,
            approvalReference: approval?.approvalReference ?? null,
            outcome: "approval_required",
            createdAt: input.currentTime,
          }),
        ]);
        return {
          status: "approval_required",
          reason: approval === null ? "approval_context_required" : null,
          deployment,
          decision,
          orderIntentFingerprint: fingerprint,
          approvalRequestId: approval?.approvalReference ?? null,
          riskDecision: null,
          approvedOrderIntent: null,
        };
      }
    }
    const effectiveRiskPolicy: RiskPolicy = {
      ...input.riskPolicy,
      requireUserApproval: needsApproval,
    };
    const riskDecision = this.riskGuard.execute({
      orderIntent,
      riskContext: buildRiskContext(
        deployment,
        input.account,
        input.position,
        approval,
      ),
      riskPolicy: effectiveRiskPolicy,
      strategyGenome: deployment.strategyGenome,
    });
    const outcome: DeploymentEvaluationStatus =
      riskDecision.status === "approved"
        ? "approved_for_submission"
        : "risk_rejected";
    await Promise.all([
      this.recordDecision(decision, fingerprint, outcome, input.currentTime),
      this.audits.recordOrder({
        deploymentId: deployment.id,
        decisionFingerprint: decision.decisionFingerprint,
        orderIntent,
        orderIntentFingerprint: fingerprint,
        riskDecision,
        approvalReference: approval?.approvalReference ?? null,
        outcome,
        createdAt: input.currentTime,
      }),
    ]);
    return {
      status: outcome,
      reason: null,
      deployment,
      decision,
      orderIntentFingerprint: fingerprint,
      approvalRequestId: approval?.approvalReference ?? null,
      riskDecision,
      approvedOrderIntent:
        riskDecision.status === "approved"
          ? riskDecision.approvedOrderIntent
          : null,
    };
  }
}
