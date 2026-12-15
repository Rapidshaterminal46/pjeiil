// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { calculateOrderIntentFingerprint } from "../../risk/domain/order-intent";
import type { OrderIntent } from "../../risk/domain/order-intent";
import { EvaluateOrderIntentRiskUseCase } from "../../risk/application/evaluate-order-intent-risk.use-case";
import type { RiskGuardDecision } from "../../risk/domain/risk-guard";
import type { RiskPolicy } from "../../risk/domain/risk-policy";
import type { MarketBar } from "../../strategies/domain/indicators";
import { buildRiskContext } from "./build-risk-context";
import type {
  ExecutionAuditRepository,
  PaperDeploymentRepository,
} from "./ports/execution-repositories";
import type { MarketDataPort } from "./ports/market-data.port";
import type {
  PaperOrderApprovalPort,
  PaperOrderApprovalRecord,
} from "./ports/order-approval";
import { translateDecisionToOrderIntent } from "../domain/decision-order";
import type {
  PaperAccountSnapshot,
  PositionSnapshot,
} from "../domain/decision-order";
import type { OrderAuditRecord } from "../domain/execution-audit";
import type { ExecutionPolicy } from "../domain/execution-policy";
import { requiresDecisionApproval } from "../domain/execution-policy";
import type {
  BrokerOrderReceipt,
  PaperBrokerPort,
} from "../domain/paper-broker";
import type { TradingDecision } from "../domain/trading-decision";
import { createTradingDecision } from "../domain/trading-decision";
import {
  calculateReferencePriceDeviationPct,
  calculateRequiredMarketBarCount,
  isMarketDataFresh,
  isValidBrokerOrderStatusTransition,
  type PaperRuntimePolicy,
  type PaperRuntimeStatus,
} from "../domain/paper-runtime";
import { SubmitApprovedPaperOrderUseCase } from "./submission-and-audit.use-cases";

export interface PaperRuntimeResult {
  readonly status: PaperRuntimeStatus;
  readonly errorCode: string | null;
  readonly deploymentId: string;
  readonly decision: TradingDecision | null;
  readonly orderIntentFingerprint: string | null;
  readonly approvalRequestId: string | null;
  readonly orderAuditId: string | null;
  readonly riskDecision: RiskGuardDecision | null;
  readonly brokerReceipt: BrokerOrderReceipt | null;
}

export interface RunPaperDeploymentCycleInput {
  readonly deploymentId: string;
  readonly approvalConversationId?: string;
  readonly currentTime: Date;
  readonly runtimePolicy: PaperRuntimePolicy;
  readonly executionPolicy: ExecutionPolicy;
  readonly riskPolicy: RiskPolicy;
}

interface FreshPaperContext {
  readonly account: PaperAccountSnapshot;
  readonly position: PositionSnapshot;
  readonly bars: readonly MarketBar[];
}

const providerErrorCode = (error: unknown): string => {
  if (error === null || typeof error !== "object" || !("code" in error))
    return "paper_runtime_failed";
  const code: unknown = error.code;
  return typeof code === "string" ? code : "paper_runtime_failed";
};

const emptyPosition = (symbol: string): PositionSnapshot => ({
  symbol,
  quantity: 0,
  marketValue: 0,
});

const result = (
  status: PaperRuntimeStatus,
  deploymentId: string,
  overrides: Partial<Omit<PaperRuntimeResult, "status" | "deploymentId">> = {},
): PaperRuntimeResult => ({
  status,
  deploymentId,
  errorCode: null,
  decision: null,
  orderIntentFingerprint: null,
  approvalRequestId: null,
  orderAuditId: null,
  riskDecision: null,
  brokerReceipt: null,
  ...overrides,
});

const loadFreshContext = async (
  symbol: string,
  requiredBars: number,
  currentTime: Date,
  policy: PaperRuntimePolicy,
  broker: PaperBrokerPort,
  marketData: MarketDataPort,
): Promise<FreshPaperContext> => {
  const requestBarCount = Math.min(
    policy.maximumBarCount,
    Math.max(requiredBars, requiredBars * 3),
  );
  const start = new Date(
    currentTime.getTime() - requestBarCount * 24 * 60 * 60 * 1_000,
  );
  const [account, positions, fetchedBars] = await Promise.all([
    broker.getAccountSnapshot(),
    broker.getPositions(),
    marketData.getRecentBars({
      symbol,
      timeframe: policy.timeframe,
      start,
      end: new Date(currentTime),
      limit: requestBarCount,
    }),
  ]);
  return {
    account,
    position:
      positions.find((position) => position.symbol === symbol) ??
      emptyPosition(symbol),
    bars: fetchedBars.slice(-requiredBars),
  };
};

const decisionNeedsApproval = (
  decision: TradingDecision,
  executionPolicy: ExecutionPolicy,
  riskPolicy: RiskPolicy,
): boolean =>
  decision.action !== "hold" &&
  (requiresDecisionApproval(decision.action, executionPolicy) ||
    (riskPolicy.requireUserApproval &&
      !(
        decision.action === "exit_long" &&
        executionPolicy.allowAutomaticRiskReducingExit &&
        !executionPolicy.requireApprovalForExit
      )));

export class RunPaperDeploymentCycleUseCase {
  public constructor(
    private readonly deployments: PaperDeploymentRepository,
    private readonly audits: ExecutionAuditRepository,
    private readonly approvals: PaperOrderApprovalPort,
    private readonly broker: PaperBrokerPort,
    private readonly marketData: MarketDataPort,
    private readonly riskGuard: EvaluateOrderIntentRiskUseCase,
    private readonly submitOrder: SubmitApprovedPaperOrderUseCase,
  ) {}

  public async execute(
    input: RunPaperDeploymentCycleInput,
  ): Promise<PaperRuntimeResult> {
    const deployment = await this.deployments.findById(input.deploymentId);
    if (deployment === null || deployment.status !== "active")
      return result("deployment_inactive", input.deploymentId);
    try {
      const requiredBars = calculateRequiredMarketBarCount(
        deployment.strategyGenome,
        input.runtimePolicy,
      );
      const context = await loadFreshContext(
        deployment.symbol,
        requiredBars,
        input.currentTime,
        input.runtimePolicy,
        this.broker,
        this.marketData,
      );
      const latestBar = context.bars.at(-1);
      if (
        latestBar === undefined ||
        !isMarketDataFresh(
          latestBar.timestamp,
          input.currentTime,
          input.runtimePolicy,
        )
      ) {
        return result("market_data_stale", deployment.id);
      }
      const decision = createTradingDecision(
        deployment,
        context.bars,
        input.currentTime,
      );
      const translation = translateDecisionToOrderIntent(
        deployment,
        decision,
        context.account,
        context.position,
        {
          ...input.executionPolicy,
          maximumDecisionAgeMs: input.runtimePolicy.maximumMarketDataAgeMs,
        },
        input.riskPolicy,
        input.currentTime,
      );
      if (translation.status === "no_order") {
        const existingDecision = await this.audits.findDecisionByFingerprint(
          deployment.id,
          decision.decisionFingerprint,
        );

        if (existingDecision !== null) {
          return result("already_processed", deployment.id, {
            decision,
            orderIntentFingerprint: existingDecision.orderIntentFingerprint,
          });
        }

        const status: PaperRuntimeStatus =
          translation.reason === "signal_hold" ? "hold" : "no_order";

        await this.audits.recordDecision({
          decision,
          orderIntentFingerprint: null,
          outcome: status,
          createdAt: input.currentTime,
        });

        return result(status, deployment.id, {
          decision,
        });
      }
      const orderIntent = translation.orderIntent;
      const fingerprint = calculateOrderIntentFingerprint(orderIntent);
      const existingDecision = await this.audits.findDecisionByFingerprint(
        deployment.id,
        decision.decisionFingerprint,
      );

      if (existingDecision !== null) {
        if (
          existingDecision.orderIntentFingerprint === null ||
          existingDecision.orderIntentFingerprint !== fingerprint
        ) {
          return result("already_processed", deployment.id, {
            decision,
            orderIntentFingerprint: existingDecision.orderIntentFingerprint,
          });
        }

        const existingOrder = await this.audits.findLatestOrderByFingerprint(
          deployment.id,
          fingerprint,
        );

        if (
          existingOrder !== null &&
          existingOrder.brokerReceiptReference !== null &&
          existingOrder.brokerReceiptStatus !== null
        ) {
          return result("already_processed", deployment.id, {
            decision,
            orderIntentFingerprint: fingerprint,
            orderAuditId: existingOrder.id,
          });
        }

        if (input.approvalConversationId === undefined) {
          return result("approval_required", deployment.id, {
            decision,
            orderIntentFingerprint: fingerprint,
            orderAuditId: existingOrder?.id ?? null,
          });
        }

        let existingApproval = await this.approvals.findByIntent(
          input.approvalConversationId,
          deployment.id,
          fingerprint,
        );

        if (existingApproval === null) {
          existingApproval = await this.approvals.request({
            conversationId: input.approvalConversationId,
            deploymentId: deployment.id,
            orderIntentFingerprint: fingerprint,
            strategyId: deployment.strategyId,
            symbol: deployment.symbol,
            side: orderIntent.side,
            quantity: orderIntent.quantity,
            referencePrice: orderIntent.referencePrice,
          });

          return result("approval_required", deployment.id, {
            decision,
            orderIntentFingerprint: fingerprint,
            approvalRequestId: existingApproval.approvalReference,
            orderAuditId: existingOrder?.id ?? null,
          });
        }

        if (existingApproval.status === "pending") {
          return result("approval_pending", deployment.id, {
            decision,
            orderIntentFingerprint: fingerprint,
            approvalRequestId: existingApproval.approvalReference,
            orderAuditId: existingOrder?.id ?? null,
          });
        }

        if (existingApproval.status === "rejected") {
          const rejectionAgeMs =
            input.currentTime.getTime() - existingApproval.createdAt.getTime();

          if (rejectionAgeMs < input.runtimePolicy.rejectedApprovalCooldownMs) {
            return result("approval_rejected", deployment.id, {
              decision,
              orderIntentFingerprint: fingerprint,
              approvalRequestId: existingApproval.approvalReference,
              orderAuditId: existingOrder?.id ?? null,
            });
          }

          existingApproval = await this.approvals.request({
            conversationId: input.approvalConversationId,
            deploymentId: deployment.id,
            orderIntentFingerprint: fingerprint,
            strategyId: deployment.strategyId,
            symbol: deployment.symbol,
            side: orderIntent.side,
            quantity: orderIntent.quantity,
            referencePrice: orderIntent.referencePrice,
          });

          return result("approval_required", deployment.id, {
            decision,
            orderIntentFingerprint: fingerprint,
            approvalRequestId: existingApproval.approvalReference,
            orderAuditId: existingOrder?.id ?? null,
          });
        }

        if (existingApproval.status === "approved") {
          const approvalAgeMs =
            input.currentTime.getTime() - existingApproval.createdAt.getTime();

          if (
            approvalAgeMs < 0 ||
            approvalAgeMs > input.runtimePolicy.maximumApprovalAgeMs
          ) {
            existingApproval = await this.approvals.request({
              conversationId: input.approvalConversationId,
              deploymentId: deployment.id,
              orderIntentFingerprint: fingerprint,
              strategyId: deployment.strategyId,
              symbol: deployment.symbol,
              side: orderIntent.side,
              quantity: orderIntent.quantity,
              referencePrice: orderIntent.referencePrice,
            });

            return result("approval_required", deployment.id, {
              decision,
              orderIntentFingerprint: fingerprint,
              approvalRequestId: existingApproval.approvalReference,
              orderAuditId: existingOrder?.id ?? null,
            });
          }

          return result("submission_ready", deployment.id, {
            decision,
            orderIntentFingerprint: fingerprint,
            approvalRequestId: existingApproval.approvalReference,
            orderAuditId: existingOrder?.id ?? null,
          });
        }

        return result("approval_stale", deployment.id, {
          decision,
          orderIntentFingerprint: fingerprint,
          approvalRequestId: existingApproval.approvalReference,
          orderAuditId: existingOrder?.id ?? null,
        });
      }
      const needsApproval = decisionNeedsApproval(
        decision,
        input.executionPolicy,
        input.riskPolicy,
      );
      let approval: PaperOrderApprovalRecord | null = null;
      let runtimeStatus: PaperRuntimeStatus = "submission_ready";
      if (needsApproval) {
        if (input.approvalConversationId === undefined) {
          runtimeStatus = "approval_required";
        } else {
          approval = await this.approvals.findByIntent(
            input.approvalConversationId,
            deployment.id,
            fingerprint,
          );
          if (approval === null) {
            approval = await this.approvals.request({
              conversationId: input.approvalConversationId,
              deploymentId: deployment.id,
              orderIntentFingerprint: fingerprint,
              strategyId: deployment.strategyId,
              symbol: deployment.symbol,
              side: orderIntent.side,
              quantity: orderIntent.quantity,
              referencePrice: orderIntent.referencePrice,
            });
            runtimeStatus = "approval_required";
          } else if (approval.status === "pending") {
            runtimeStatus = "approval_pending";
          } else if (approval.status === "rejected") {
            const rejectionAgeMs =
              input.currentTime.getTime() - approval.createdAt.getTime();
            if (
              rejectionAgeMs >= input.runtimePolicy.rejectedApprovalCooldownMs
            ) {
              approval = await this.approvals.request({
                conversationId: input.approvalConversationId,
                deploymentId: deployment.id,
                orderIntentFingerprint: fingerprint,
                strategyId: deployment.strategyId,
                symbol: deployment.symbol,
                side: orderIntent.side,
                quantity: orderIntent.quantity,
                referencePrice: orderIntent.referencePrice,
              });
              runtimeStatus = "approval_required";
            } else {
              runtimeStatus = "approval_rejected";
            }
          } else if (approval.status === "approved") {
            const approvalAgeMs =
              input.currentTime.getTime() - approval.createdAt.getTime();

            if (
              approvalAgeMs < 0 ||
              approvalAgeMs > input.runtimePolicy.maximumApprovalAgeMs
            ) {
              approval = await this.approvals.request({
                conversationId: input.approvalConversationId,
                deploymentId: deployment.id,
                orderIntentFingerprint: fingerprint,
                strategyId: deployment.strategyId,
                symbol: deployment.symbol,
                side: orderIntent.side,
                quantity: orderIntent.quantity,
                referencePrice: orderIntent.referencePrice,
              });

              runtimeStatus = "approval_required";
            } else {
              runtimeStatus = "submission_ready";
            }
          } else {
            runtimeStatus = "approval_stale";
          }
        }
      }
      const riskDecision = needsApproval
        ? null
        : this.riskGuard.execute({
            orderIntent,
            riskContext: buildRiskContext(
              deployment,
              context.account,
              context.position,
              null,
            ),
            riskPolicy: { ...input.riskPolicy, requireUserApproval: false },
            strategyGenome: deployment.strategyGenome,
          });
      if (riskDecision?.status === "rejected") runtimeStatus = "risk_rejected";
      const decisionAudit = await this.audits.recordDecision({
        decision,
        orderIntentFingerprint: fingerprint,
        outcome: runtimeStatus,
        createdAt: input.currentTime,
      });
      const orderAudit = await this.audits.recordOrder({
        deploymentId: deployment.id,
        decisionFingerprint: decisionAudit.decisionFingerprint,
        orderIntent,
        orderIntentFingerprint: fingerprint,
        riskDecision,
        approvalReference: approval?.approvalReference ?? null,
        outcome: runtimeStatus,
        createdAt: input.currentTime,
      });
      if (riskDecision?.status === "approved") {
        const receipt = await this.submitOrder.execute({
          orderAuditId: orderAudit.id,
          order: riskDecision.approvedOrderIntent,
        });
        return result(
          receipt.status === "rejected" ? "broker_rejected" : "submitted",
          deployment.id,
          {
            decision,
            orderIntentFingerprint: fingerprint,
            orderAuditId: orderAudit.id,
            riskDecision,
            brokerReceipt: receipt,
          },
        );
      }
      return result(runtimeStatus, deployment.id, {
        decision,
        orderIntentFingerprint: fingerprint,
        approvalRequestId: approval?.approvalReference ?? null,
        orderAuditId: orderAudit.id,
        riskDecision,
      });
    } catch (error: unknown) {
      return result("failed", input.deploymentId, {
        errorCode: providerErrorCode(error),
      });
    }
  }
}

export interface ExecuteApprovedPaperActionInput {
  readonly approvalRequestId: string;
  readonly currentTime: Date;
  readonly runtimePolicy: PaperRuntimePolicy;
  readonly executionPolicy: ExecutionPolicy;
  readonly riskPolicy: RiskPolicy;
}

const reconstructOrderIntent = (
  approval: PaperOrderApprovalRecord,
  orderAudit: OrderAuditRecord,
  deployment: Awaited<ReturnType<PaperDeploymentRepository["findById"]>>,
): OrderIntent | null => {
  if (
    deployment === null ||
    approval.strategyId === null ||
    approval.symbol === null ||
    approval.side === null ||
    approval.quantity === null ||
    approval.referencePrice === null ||
    approval.orderIntentFingerprint === null
  ) {
    return null;
  }
  const orderIntent: OrderIntent = {
    intentReference: `order-intent:${orderAudit.decisionFingerprint}`,
    strategyId: approval.strategyId,
    genomeFingerprint: deployment.genomeFingerprint,
    symbol: approval.symbol,
    side: approval.side,
    orderType: orderAudit.orderType,
    quantity: approval.quantity,
    referencePrice: approval.referencePrice,
    ...(orderAudit.orderType === "limit"
      ? { limitPrice: approval.referencePrice }
      : {}),
    timeInForce: "day",
    accountMode: "paper",
    createdAt: new Date(orderAudit.createdAt),
    researchQualification: {
      reference: deployment.qualificationReference,
      status: deployment.qualificationStatus,
    },
    decisionReference: `decision:${orderAudit.decisionFingerprint}`,
  };
  return calculateOrderIntentFingerprint(orderIntent) ===
    approval.orderIntentFingerprint
    ? orderIntent
    : null;
};

export class ExecuteApprovedPaperActionUseCase {
  public constructor(
    private readonly deployments: PaperDeploymentRepository,
    private readonly audits: ExecutionAuditRepository,
    private readonly approvals: PaperOrderApprovalPort,
    private readonly broker: PaperBrokerPort,
    private readonly marketData: MarketDataPort,
    private readonly riskGuard: EvaluateOrderIntentRiskUseCase,
    private readonly submitOrder: SubmitApprovedPaperOrderUseCase,
  ) {}

  public async execute(
    input: ExecuteApprovedPaperActionInput,
  ): Promise<PaperRuntimeResult> {
    const approval = await this.approvals.find(input.approvalRequestId);
    if (approval === null || approval.deploymentId === null)
      return result("approval_stale", "unknown");
    const deployment = await this.deployments.findById(approval.deploymentId);
    if (deployment === null || deployment.status !== "active")
      return result("deployment_inactive", approval.deploymentId);
    if (approval.status === "pending")
      return result("approval_pending", deployment.id, {
        approvalRequestId: approval.approvalReference,
      });
    if (approval.status === "rejected")
      return result("approval_rejected", deployment.id, {
        approvalRequestId: approval.approvalReference,
      });
    const approvalAgeMs =
      input.currentTime.getTime() - approval.createdAt.getTime();
    if (
      approval.status !== "approved" ||
      approvalAgeMs < 0 ||
      approvalAgeMs > input.runtimePolicy.maximumApprovalAgeMs
    ) {
      return result("approval_stale", deployment.id, {
        approvalRequestId: approval.approvalReference,
      });
    }
    if (approval.orderIntentFingerprint === null)
      return result("approval_stale", deployment.id);
    const orderAudit = await this.audits.findLatestOrderByFingerprint(
      deployment.id,
      approval.orderIntentFingerprint,
    );
    if (orderAudit === null) return result("approval_stale", deployment.id);
    if (
      orderAudit.brokerReceiptReference !== null &&
      orderAudit.brokerReceiptStatus !== null
    ) {
      return result("already_processed", deployment.id, {
        orderIntentFingerprint: approval.orderIntentFingerprint,
        approvalRequestId: approval.approvalReference,
        orderAuditId: orderAudit.id,
      });
    }
    const orderIntent = reconstructOrderIntent(
      approval,
      orderAudit,
      deployment,
    );
    if (orderIntent === null) return result("approval_stale", deployment.id);
    try {
      const [account, positions, latestBar] = await Promise.all([
        this.broker.getAccountSnapshot(),
        this.broker.getPositions(),
        this.marketData.getLatestBar(deployment.symbol),
      ]);
      if (
        !isMarketDataFresh(
          latestBar.timestamp,
          input.currentTime,
          input.runtimePolicy,
        ) ||
        calculateReferencePriceDeviationPct(
          orderIntent.referencePrice,
          latestBar.close,
        ) > input.runtimePolicy.maximumReferencePriceDeviationPct
      ) {
        return result("approval_stale", deployment.id, {
          orderIntentFingerprint: approval.orderIntentFingerprint,
          approvalRequestId: approval.approvalReference,
          orderAuditId: orderAudit.id,
        });
      }
      const position =
        positions.find((candidate) => candidate.symbol === deployment.symbol) ??
        emptyPosition(deployment.symbol);
      if (
        (orderIntent.side === "buy" &&
          position.quantity > 0 &&
          !input.executionPolicy.allowPyramiding) ||
        (orderIntent.side === "sell" &&
          (position.quantity === 0 || orderIntent.quantity > position.quantity))
      ) {
        return result("no_order", deployment.id, {
          orderIntentFingerprint: approval.orderIntentFingerprint,
          approvalRequestId: approval.approvalReference,
          orderAuditId: orderAudit.id,
        });
      }
      const riskDecision = this.riskGuard.execute({
        orderIntent,
        riskContext: buildRiskContext(deployment, account, position, approval),
        riskPolicy: { ...input.riskPolicy, requireUserApproval: true },
        strategyGenome: deployment.strategyGenome,
      });
      await this.audits.updateOrderRisk({
        orderAuditId: orderAudit.id,
        riskDecision,
        approvalReference: approval.approvalReference,
        outcome:
          riskDecision.status === "approved"
            ? "submission_ready"
            : "risk_rejected",
      });
      if (riskDecision.status === "rejected")
        return result("risk_rejected", deployment.id, {
          orderIntentFingerprint: approval.orderIntentFingerprint,
          approvalRequestId: approval.approvalReference,
          orderAuditId: orderAudit.id,
          riskDecision,
        });
      const receipt = await this.submitOrder.execute({
        orderAuditId: orderAudit.id,
        order: riskDecision.approvedOrderIntent,
      });
      return result(
        receipt.status === "rejected" ? "broker_rejected" : "submitted",
        deployment.id,
        {
          orderIntentFingerprint: approval.orderIntentFingerprint,
          approvalRequestId: approval.approvalReference,
          orderAuditId: orderAudit.id,
          riskDecision,
          brokerReceipt: receipt,
        },
      );
    } catch (error: unknown) {
      return result("failed", deployment.id, {
        errorCode: providerErrorCode(error),
        orderIntentFingerprint: approval.orderIntentFingerprint,
        approvalRequestId: approval.approvalReference,
        orderAuditId: orderAudit.id,
      });
    }
  }
}

export interface ReconcilePaperOrderInput {
  readonly orderAuditId: string;
  readonly observedAt: Date;
}

export interface ReconcilePaperOrderResult {
  readonly status:
    "reconciled" | "already_current" | "not_submitted" | "failed";
  readonly errorCode: string | null;
  readonly orderAudit: OrderAuditRecord | null;
}

export class ReconcilePaperOrderUseCase {
  public constructor(
    private readonly audits: ExecutionAuditRepository,
    private readonly broker: PaperBrokerPort,
  ) {}

  public async execute(
    input: ReconcilePaperOrderInput,
  ): Promise<ReconcilePaperOrderResult> {
    const order = await this.audits.findOrderById(input.orderAuditId);
    if (
      order === null ||
      order.brokerClientOrderId === null ||
      order.brokerReceiptReference === null ||
      order.brokerReceiptStatus === null
    ) {
      return { status: "not_submitted", errorCode: null, orderAudit: order };
    }
    try {
      const receipt = await this.broker.getOrderByClientOrderId(
        order.brokerClientOrderId,
        order.orderIntentFingerprint,
      );
      if (receipt === null)
        return {
          status: "failed",
          errorCode: "broker_order_not_found",
          orderAudit: order,
        };
      if (
        !isValidBrokerOrderStatusTransition(
          order.brokerReceiptStatus,
          receipt.status,
        )
      ) {
        return {
          status: "failed",
          errorCode: "invalid_broker_status_transition",
          orderAudit: order,
        };
      }
      if (receipt.status === order.brokerReceiptStatus)
        return {
          status: "already_current",
          errorCode: null,
          orderAudit: order,
        };
      const updated = await this.audits.reconcileOrderStatus({
        orderAuditId: order.id,
        receipt,
        observedAt: input.observedAt,
      });
      return { status: "reconciled", errorCode: null, orderAudit: updated };
    } catch (error: unknown) {
      return {
        status: "failed",
        errorCode: providerErrorCode(error),
        orderAudit: order,
      };
    }
  }
}
