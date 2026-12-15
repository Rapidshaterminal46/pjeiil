import type { ChampionQualificationStatus } from "../../evolution/domain/champion-qualification";
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../strategies/domain/genome-validation";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import {
  calculateOrderIntentFingerprint,
  type AccountModeBoundaryValue,
  type OrderIntent,
} from "./order-intent";
import { validateRiskPolicy, type RiskPolicy } from "./risk-policy";

export type OrderRiskDirection = "risk_increasing" | "risk_reducing";
export type ApprovalEvidenceStatus =
  "pending" | "approved" | "rejected" | "expired" | "cancelled";

export interface QualifiedResearchEvidence {
  readonly reference: string;
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly status: ChampionQualificationStatus;
}

export interface OrderApprovalEvidence {
  readonly approvalReference: string;
  readonly status: ApprovalEvidenceStatus;
  readonly actionKind: "order_submission";
  readonly orderIntentFingerprint: string;
}

export interface RiskContext {
  readonly accountMode: AccountModeBoundaryValue;
  readonly accountEquity: number;
  readonly availableBuyingPower: number;
  readonly currentDailyPnl: number;
  readonly currentOpenPositionCount: number;
  readonly currentSymbolExposure: number;
  readonly totalCurrentExposure: number;
  readonly existingSymbolQuantity: number;
  readonly qualifiedResearchChampion?: QualifiedResearchEvidence;
  readonly approvedAction?: OrderApprovalEvidence;
}

export type RiskViolationReason =
  | "account_mode_not_allowed"
  | "invalid_order_intent"
  | "invalid_account_equity"
  | "invalid_reference_price"
  | "insufficient_buying_power"
  | "maximum_order_exposure_exceeded"
  | "maximum_total_exposure_exceeded"
  | "maximum_symbol_exposure_exceeded"
  | "maximum_open_positions_exceeded"
  | "daily_loss_limit_reached"
  | "strategy_risk_limit_exceeded"
  | "research_champion_not_qualified"
  | "user_approval_required"
  | "approval_not_approved"
  | "approval_intent_mismatch"
  | "symbol_not_allowed"
  | "order_type_not_allowed";

export type RiskRule =
  | "intent_validity"
  | "account_mode"
  | "account_equity"
  | "reference_price"
  | "research_qualification"
  | "user_approval"
  | "symbol_allowlist"
  | "order_type"
  | "buying_power"
  | "order_exposure"
  | "strategy_exposure"
  | "total_exposure"
  | "symbol_exposure"
  | "open_positions"
  | "daily_loss";

export type RiskCheckValue = number | string | boolean;

export interface RiskCheckResult {
  readonly rule: RiskRule;
  readonly passed: boolean;
  readonly observed?: RiskCheckValue;
  readonly limit?: RiskCheckValue;
  readonly reason?: RiskViolationReason;
}

export interface ApprovedOrderIntent {
  readonly kind: "approved_order_intent";
  readonly orderIntentFingerprint: string;
  readonly orderIntent: OrderIntent;
  readonly riskDirection: OrderRiskDirection;
  readonly checks: readonly RiskCheckResult[];
}

interface RiskGuardDecisionBase {
  readonly orderIntentFingerprint: string;
  readonly orderIntent: OrderIntent;
  readonly riskDirection: OrderRiskDirection;
  readonly estimatedOrderNotional: number;
  readonly checks: readonly RiskCheckResult[];
  readonly violations: readonly RiskViolationReason[];
}

export interface ApprovedRiskGuardDecision extends RiskGuardDecisionBase {
  readonly status: "approved";
  readonly violations: readonly [];
  readonly approvedOrderIntent: ApprovedOrderIntent;
}

export interface RejectedRiskGuardDecision extends RiskGuardDecisionBase {
  readonly status: "rejected";
}

export type RiskGuardDecision =
  ApprovedRiskGuardDecision | RejectedRiskGuardDecision;

export interface EvaluateRiskInput {
  readonly orderIntent: OrderIntent;
  readonly riskContext: RiskContext;
  readonly riskPolicy: RiskPolicy;
  readonly strategyGenome: StrategyGenome;
}

const safeCheckValue = (
  value: RiskCheckValue | undefined,
): RiskCheckValue | undefined =>
  typeof value === "number" && !Number.isFinite(value) ? "invalid" : value;

const passedCheck = (
  rule: RiskRule,
  observed?: RiskCheckValue,
  limit?: RiskCheckValue,
): RiskCheckResult => ({
  rule,
  passed: true,
  observed: safeCheckValue(observed),
  limit: safeCheckValue(limit),
});

const failedCheck = (
  rule: RiskRule,
  reason: RiskViolationReason,
  observed?: RiskCheckValue,
  limit?: RiskCheckValue,
): RiskCheckResult => ({
  rule,
  passed: false,
  observed: safeCheckValue(observed),
  limit: safeCheckValue(limit),
  reason,
});

const isFiniteNonNegative = (value: number): boolean =>
  Number.isFinite(value) && value >= 0;

const isFinitePositive = (value: number): boolean =>
  Number.isFinite(value) && value > 0;

export const classifyOrderRisk = (
  intent: OrderIntent,
  existingSymbolQuantity: number,
): OrderRiskDirection =>
  intent.side === "sell" &&
  existingSymbolQuantity > 0 &&
  intent.quantity <= existingSymbolQuantity
    ? "risk_reducing"
    : "risk_increasing";

/**
 * A buy limit uses the higher of market reference and limit. A reducing sell
 * uses the lower value so projected exposure reduction is never overstated.
 */
export const calculateRiskReferencePrice = (intent: OrderIntent): number => {
  if (!Number.isFinite(intent.referencePrice)) return 0;
  if (intent.orderType === "market") return intent.referencePrice;
  if (intent.limitPrice === undefined || !Number.isFinite(intent.limitPrice))
    return 0;
  return intent.side === "buy"
    ? Math.max(intent.referencePrice, intent.limitPrice)
    : Math.min(intent.referencePrice, intent.limitPrice);
};

export const calculateEstimatedOrderNotional = (
  intent: OrderIntent,
): number => {
  const notional = intent.quantity * calculateRiskReferencePrice(intent);
  return Number.isFinite(notional) ? notional : 0;
};

const validateIntentAndContext = (
  input: EvaluateRiskInput,
  riskDirection: OrderRiskDirection,
): boolean => {
  const { orderIntent, riskContext, strategyGenome } = input;
  return (
    orderIntent.intentReference.trim().length > 0 &&
    orderIntent.strategyId.trim().length > 0 &&
    /^[A-Z]{1,10}$/.test(orderIntent.symbol) &&
    orderIntent.genomeFingerprint.length > 0 &&
    Number.isInteger(orderIntent.quantity) &&
    orderIntent.quantity > 0 &&
    orderIntent.createdAt instanceof Date &&
    Number.isFinite(orderIntent.createdAt.getTime()) &&
    orderIntent.researchQualification.reference.trim().length > 0 &&
    validateStrategyGenome(strategyGenome).isValid &&
    calculateGenomeFingerprint(strategyGenome) ===
      orderIntent.genomeFingerprint &&
    strategyGenome.underlying === orderIntent.symbol &&
    isFiniteNonNegative(riskContext.availableBuyingPower) &&
    Number.isFinite(riskContext.currentDailyPnl) &&
    Number.isInteger(riskContext.currentOpenPositionCount) &&
    riskContext.currentOpenPositionCount >= 0 &&
    isFiniteNonNegative(riskContext.currentSymbolExposure) &&
    isFiniteNonNegative(riskContext.totalCurrentExposure) &&
    Number.isInteger(riskContext.existingSymbolQuantity) &&
    riskContext.existingSymbolQuantity >= 0 &&
    (riskDirection !== "risk_increasing" || orderIntent.side !== "sell") &&
    validateRiskPolicy(input.riskPolicy).length === 0
  );
};

const qualificationCheck = (
  intent: OrderIntent,
  context: RiskContext,
  policy: RiskPolicy,
): RiskCheckResult => {
  if (!policy.requireQualifiedResearchChampion)
    return passedCheck("research_qualification", false, false);
  const evidence = context.qualifiedResearchChampion;
  const isQualified =
    intent.researchQualification.status === "qualified_research_champion" &&
    evidence?.status === "qualified_research_champion" &&
    evidence.reference === intent.researchQualification.reference &&
    evidence.strategyId === intent.strategyId &&
    evidence.genomeFingerprint === intent.genomeFingerprint;
  return isQualified
    ? passedCheck("research_qualification", true, true)
    : failedCheck(
        "research_qualification",
        "research_champion_not_qualified",
        false,
        true,
      );
};

const approvalCheck = (
  fingerprint: string,
  context: RiskContext,
  policy: RiskPolicy,
): RiskCheckResult => {
  if (!policy.requireUserApproval)
    return passedCheck("user_approval", false, false);
  const approval = context.approvedAction;
  if (approval === undefined)
    return failedCheck("user_approval", "user_approval_required", false, true);
  if (approval.status !== "approved")
    return failedCheck(
      "user_approval",
      "approval_not_approved",
      approval.status,
      "approved",
    );
  if (
    approval.actionKind !== "order_submission" ||
    approval.orderIntentFingerprint !== fingerprint
  )
    return failedCheck(
      "user_approval",
      "approval_intent_mismatch",
      approval.orderIntentFingerprint,
      fingerprint,
    );
  return passedCheck("user_approval", approval.approvalReference);
};

const decisionChecks = (
  input: EvaluateRiskInput,
  fingerprint: string,
  direction: OrderRiskDirection,
  riskPrice: number,
  orderNotional: number,
): readonly RiskCheckResult[] => {
  const { orderIntent, riskContext, riskPolicy, strategyGenome } = input;
  const isIncreasing = direction === "risk_increasing";
  const intentIsValid = validateIntentAndContext(input, direction);
  const equityIsValid = isFinitePositive(riskContext.accountEquity);
  const priceIsValid =
    isFinitePositive(riskPrice) && isFinitePositive(orderNotional);
  const strategyOrderLimit = strategyGenome.risk.maxCapitalPct / 100;
  const effectiveOrderLimit = Math.min(
    strategyOrderLimit,
    riskPolicy.maximumOrderNotionalPctOfEquity,
  );
  const orderExposure =
    equityIsValid && priceIsValid
      ? orderNotional / riskContext.accountEquity
      : 0;
  const reduction = isIncreasing
    ? 0
    : Math.min(orderNotional, riskContext.currentSymbolExposure);
  const projectedTotalExposure = isIncreasing
    ? riskContext.totalCurrentExposure + orderNotional
    : Math.max(0, riskContext.totalCurrentExposure - reduction);
  const projectedSymbolExposure = isIncreasing
    ? riskContext.currentSymbolExposure + orderNotional
    : Math.max(0, riskContext.currentSymbolExposure - reduction);
  const projectedPositionCount =
    isIncreasing && riskContext.existingSymbolQuantity === 0
      ? riskContext.currentOpenPositionCount + 1
      : riskContext.currentOpenPositionCount;
  const effectivePositionLimit = Math.min(
    strategyGenome.risk.maxOpenPositions,
    riskPolicy.maximumOpenPositions,
  );
  const dailyLossFraction = equityIsValid
    ? Math.max(0, -riskContext.currentDailyPnl) / riskContext.accountEquity
    : 0;
  const requiredBuyingPower =
    orderNotional +
    riskContext.accountEquity * riskPolicy.minimumBuyingPowerBufferPct;

  return [
    intentIsValid
      ? passedCheck("intent_validity", true)
      : failedCheck("intent_validity", "invalid_order_intent", false),
    orderIntent.accountMode === "paper" && riskContext.accountMode === "paper"
      ? passedCheck("account_mode", "paper", "paper")
      : failedCheck(
          "account_mode",
          "account_mode_not_allowed",
          `${orderIntent.accountMode}/${riskContext.accountMode}`,
          "paper/paper",
        ),
    equityIsValid
      ? passedCheck("account_equity", riskContext.accountEquity)
      : failedCheck(
          "account_equity",
          "invalid_account_equity",
          riskContext.accountEquity,
        ),
    priceIsValid
      ? passedCheck("reference_price", riskPrice)
      : failedCheck("reference_price", "invalid_reference_price", riskPrice),
    qualificationCheck(orderIntent, riskContext, riskPolicy),
    approvalCheck(fingerprint, riskContext, riskPolicy),
    riskPolicy.allowedSymbols === undefined ||
    riskPolicy.allowedSymbols.includes(orderIntent.symbol)
      ? passedCheck("symbol_allowlist", orderIntent.symbol)
      : failedCheck(
          "symbol_allowlist",
          "symbol_not_allowed",
          orderIntent.symbol,
        ),
    (orderIntent.orderType === "market" && riskPolicy.allowMarketOrders) ||
    (orderIntent.orderType === "limit" && riskPolicy.allowLimitOrders)
      ? passedCheck("order_type", orderIntent.orderType)
      : failedCheck(
          "order_type",
          "order_type_not_allowed",
          orderIntent.orderType,
        ),
    !isIncreasing || requiredBuyingPower <= riskContext.availableBuyingPower
      ? passedCheck(
          "buying_power",
          riskContext.availableBuyingPower,
          isIncreasing ? requiredBuyingPower : 0,
        )
      : failedCheck(
          "buying_power",
          "insufficient_buying_power",
          riskContext.availableBuyingPower,
          requiredBuyingPower,
        ),
    !isIncreasing || orderExposure <= riskPolicy.maximumOrderNotionalPctOfEquity
      ? passedCheck(
          "order_exposure",
          orderExposure,
          riskPolicy.maximumOrderNotionalPctOfEquity,
        )
      : failedCheck(
          "order_exposure",
          "maximum_order_exposure_exceeded",
          orderExposure,
          riskPolicy.maximumOrderNotionalPctOfEquity,
        ),
    !isIncreasing || orderExposure <= strategyOrderLimit
      ? passedCheck("strategy_exposure", orderExposure, effectiveOrderLimit)
      : failedCheck(
          "strategy_exposure",
          "strategy_risk_limit_exceeded",
          orderExposure,
          strategyOrderLimit,
        ),
    !isIncreasing ||
    (equityIsValid &&
      projectedTotalExposure / riskContext.accountEquity <=
        riskPolicy.maximumTotalExposurePctOfEquity)
      ? passedCheck(
          "total_exposure",
          projectedTotalExposure,
          equityIsValid
            ? riskContext.accountEquity *
                riskPolicy.maximumTotalExposurePctOfEquity
            : 0,
        )
      : failedCheck(
          "total_exposure",
          "maximum_total_exposure_exceeded",
          projectedTotalExposure,
          equityIsValid
            ? riskContext.accountEquity *
                riskPolicy.maximumTotalExposurePctOfEquity
            : 0,
        ),
    !isIncreasing ||
    (equityIsValid &&
      projectedSymbolExposure / riskContext.accountEquity <=
        riskPolicy.maximumSymbolExposurePctOfEquity)
      ? passedCheck(
          "symbol_exposure",
          projectedSymbolExposure,
          equityIsValid
            ? riskContext.accountEquity *
                riskPolicy.maximumSymbolExposurePctOfEquity
            : 0,
        )
      : failedCheck(
          "symbol_exposure",
          "maximum_symbol_exposure_exceeded",
          projectedSymbolExposure,
          equityIsValid
            ? riskContext.accountEquity *
                riskPolicy.maximumSymbolExposurePctOfEquity
            : 0,
        ),
    !isIncreasing || projectedPositionCount <= effectivePositionLimit
      ? passedCheck(
          "open_positions",
          projectedPositionCount,
          effectivePositionLimit,
        )
      : failedCheck(
          "open_positions",
          "maximum_open_positions_exceeded",
          projectedPositionCount,
          effectivePositionLimit,
        ),
    !isIncreasing || dailyLossFraction < riskPolicy.maximumDailyLossPctOfEquity
      ? passedCheck(
          "daily_loss",
          dailyLossFraction,
          riskPolicy.maximumDailyLossPctOfEquity,
        )
      : failedCheck(
          "daily_loss",
          "daily_loss_limit_reached",
          dailyLossFraction,
          riskPolicy.maximumDailyLossPctOfEquity,
        ),
  ];
};

export const evaluateOrderIntentRisk = (
  input: EvaluateRiskInput,
): RiskGuardDecision => {
  const fingerprint = calculateOrderIntentFingerprint(input.orderIntent);
  const direction = classifyOrderRisk(
    input.orderIntent,
    input.riskContext.existingSymbolQuantity,
  );
  const riskPrice = calculateRiskReferencePrice(input.orderIntent);
  const orderNotional = calculateEstimatedOrderNotional(input.orderIntent);
  const checks = decisionChecks(
    input,
    fingerprint,
    direction,
    riskPrice,
    orderNotional,
  );
  const violations = checks.flatMap((check) =>
    check.reason === undefined ? [] : [check.reason],
  );
  const common = {
    orderIntentFingerprint: fingerprint,
    orderIntent: input.orderIntent,
    riskDirection: direction,
    estimatedOrderNotional: orderNotional,
    checks,
  };
  if (violations.length > 0)
    return { ...common, status: "rejected", violations };

  const approvedOrderIntent: ApprovedOrderIntent = {
    kind: "approved_order_intent",
    orderIntentFingerprint: fingerprint,
    orderIntent: input.orderIntent,
    riskDirection: direction,
    checks,
  };
  return {
    ...common,
    status: "approved",
    violations: [],
    approvedOrderIntent,
  };
};
