// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { EvaluateOrderIntentRiskUseCase } from "../../src/modules/risk/application/evaluate-order-intent-risk.use-case";
import {
  calculateOrderIntentFingerprint,
  type OrderIntent,
} from "../../src/modules/risk/domain/order-intent";
import {
  calculateEstimatedOrderNotional,
  evaluateOrderIntentRisk,
  type EvaluateRiskInput,
  type RiskContext,
} from "../../src/modules/risk/domain/risk-guard";
import {
  DEFAULT_RISK_POLICY,
  type RiskPolicy,
} from "../../src/modules/risk/domain/risk-policy";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import { createEvaluationGenome } from "../evaluation/evaluation-fixture";

const createGenome = (
  riskOverrides: Partial<StrategyGenome["risk"]> = {},
): StrategyGenome => {
  const genome = createEvaluationGenome();
  return { ...genome, risk: { ...genome.risk, ...riskOverrides } };
};

const createIntent = (
  genome: StrategyGenome,
  overrides: Partial<OrderIntent> = {},
): OrderIntent => ({
  intentReference: "intent-001",
  strategyId: "S-061",
  genomeFingerprint: calculateGenomeFingerprint(genome),
  symbol: "SPY",
  side: "buy",
  orderType: "market",
  quantity: 10,
  referencePrice: 100,
  timeInForce: "day",
  accountMode: "paper",
  createdAt: new Date("2026-08-21T10:00:00.000Z"),
  researchQualification: {
    reference: "qualification:S-061",
    status: "qualified_research_champion",
  },
  ...overrides,
});

const createContext = (
  intent: OrderIntent,
  overrides: Partial<RiskContext> = {},
): RiskContext => ({
  accountMode: "paper",
  accountEquity: 100_000,
  availableBuyingPower: 100_000,
  currentDailyPnl: 0,
  currentOpenPositionCount: 0,
  currentSymbolExposure: 0,
  totalCurrentExposure: 0,
  existingSymbolQuantity: 0,
  qualifiedResearchChampion: {
    reference: intent.researchQualification.reference,
    strategyId: intent.strategyId,
    genomeFingerprint: intent.genomeFingerprint,
    status: "qualified_research_champion",
  },
  approvedAction: {
    approvalReference: "approval-001",
    status: "approved",
    actionKind: "order_submission",
    orderIntentFingerprint: calculateOrderIntentFingerprint(intent),
  },
  ...overrides,
});

const createPolicy = (overrides: Partial<RiskPolicy> = {}): RiskPolicy => ({
  ...DEFAULT_RISK_POLICY,
  ...overrides,
});

const createInput = (
  inputOverrides: {
    readonly genome?: StrategyGenome;
    readonly intent?: OrderIntent;
    readonly context?: Partial<RiskContext>;
    readonly policy?: Partial<RiskPolicy>;
  } = {},
): EvaluateRiskInput => {
  const genome = inputOverrides.genome ?? createGenome();
  const intent = inputOverrides.intent ?? createIntent(genome);
  return {
    orderIntent: intent,
    riskContext: createContext(intent, inputOverrides.context),
    riskPolicy: createPolicy(inputOverrides.policy),
    strategyGenome: genome,
  };
};

const expectViolation = (input: EvaluateRiskInput, reason: string): void => {
  const result = evaluateOrderIntentRisk(input);
  expect(result.status).toBe("rejected");
  expect(result.violations).toContain(reason);
  expect("approvedOrderIntent" in result).toBe(false);
};

describe("RiskGuard", () => {
  it("approves a valid paper order and returns an explicit approved wrapper", () => {
    const result = new EvaluateOrderIntentRiskUseCase().execute(createInput());

    expect(result.status).toBe("approved");
    if (result.status !== "approved") throw new Error("Expected approval.");
    expect(result.violations).toEqual([]);
    expect(result.approvedOrderIntent.kind).toBe("approved_order_intent");
    expect(result.approvedOrderIntent.orderIntentFingerprint).toBe(
      result.orderIntentFingerprint,
    );
    expect(result.checks.every((check) => check.passed)).toBe(true);
  });

  it("rejects a strategy without authoritative research qualification", () => {
    const input = createInput();
    expectViolation(
      {
        ...input,
        riskContext: {
          ...input.riskContext,
          qualifiedResearchChampion: undefined,
        },
      },
      "research_champion_not_qualified",
    );
  });

  it("requires exact approved action evidence", () => {
    const missing = createInput();
    expectViolation(
      {
        ...missing,
        riskContext: { ...missing.riskContext, approvedAction: undefined },
      },
      "user_approval_required",
    );

    const pending = createInput();
    expectViolation(
      {
        ...pending,
        riskContext: {
          ...pending.riskContext,
          approvedAction:
            pending.riskContext.approvedAction === undefined
              ? undefined
              : { ...pending.riskContext.approvedAction, status: "pending" },
        },
      },
      "approval_not_approved",
    );

    const genome = createGenome();
    const approvedIntent = createIntent(genome, { quantity: 10 });
    const submittedIntent = createIntent(genome, { quantity: 50 });
    expectViolation(
      createInput({
        genome,
        intent: submittedIntent,
        context: {
          approvedAction: {
            approvalReference: "approval-quantity-10",
            status: "approved",
            actionKind: "order_submission",
            orderIntentFingerprint:
              calculateOrderIntentFingerprint(approvedIntent),
          },
        },
      }),
      "approval_intent_mismatch",
    );
  });

  it("uses the strategy cap when it is lower than the platform cap", () => {
    const genome = createGenome({ maxCapitalPct: 2 });
    const intent = createIntent(genome, { quantity: 30 });
    expectViolation(
      createInput({
        genome,
        intent,
        policy: { maximumOrderNotionalPctOfEquity: 0.05 },
      }),
      "strategy_risk_limit_exceeded",
    );
  });

  it("uses the platform cap when it is lower than the strategy cap", () => {
    const genome = createGenome({ maxCapitalPct: 5 });
    const intent = createIntent(genome, { quantity: 30 });
    expectViolation(
      createInput({
        genome,
        intent,
        policy: { maximumOrderNotionalPctOfEquity: 0.02 },
      }),
      "maximum_order_exposure_exceeded",
    );
  });

  it("rejects insufficient buying power including the configured buffer", () => {
    expectViolation(
      createInput({ context: { availableBuyingPower: 5_500 } }),
      "insufficient_buying_power",
    );
  });

  it("rejects projected total exposure over the platform ceiling", () => {
    expectViolation(
      createInput({ context: { totalCurrentExposure: 19_500 } }),
      "maximum_total_exposure_exceeded",
    );
  });

  it("rejects projected symbol concentration over the platform ceiling", () => {
    expectViolation(
      createInput({ context: { currentSymbolExposure: 4_500 } }),
      "maximum_symbol_exposure_exceeded",
    );
  });

  it("counts only orders that open a new position", () => {
    const policy = { maximumOpenPositions: 1 };
    expectViolation(
      createInput({
        context: { currentOpenPositionCount: 1 },
        policy,
      }),
      "maximum_open_positions_exceeded",
    );

    const existing = createInput({
      context: {
        currentOpenPositionCount: 1,
        existingSymbolQuantity: 5,
        currentSymbolExposure: 500,
        totalCurrentExposure: 500,
      },
      policy,
    });
    expect(evaluateOrderIntentRisk(existing).violations).not.toContain(
      "maximum_open_positions_exceeded",
    );
  });

  it("blocks new risk after daily loss but permits an approved reducing sell", () => {
    expectViolation(
      createInput({ context: { currentDailyPnl: -2_000 } }),
      "daily_loss_limit_reached",
    );

    const genome = createGenome();
    const sell = createIntent(genome, {
      side: "sell",
      quantity: 5,
      referencePrice: 100,
    });
    const result = evaluateOrderIntentRisk(
      createInput({
        genome,
        intent: sell,
        context: {
          currentDailyPnl: -5_000,
          currentOpenPositionCount: 1,
          existingSymbolQuantity: 10,
          currentSymbolExposure: 1_000,
          totalCurrentExposure: 20_000,
          availableBuyingPower: 0,
        },
      }),
    );
    expect(result.status).toBe("approved");
    expect(result.riskDirection).toBe("risk_reducing");
  });

  it("enforces paper-only account mode", () => {
    const genome = createGenome();
    const intent = createIntent(genome, { accountMode: "unsupported" });
    expectViolation(
      createInput({ genome, intent, context: { accountMode: "unsupported" } }),
      "account_mode_not_allowed",
    );
  });

  it("enforces symbol allowlists and order-type policy", () => {
    expectViolation(
      createInput({ policy: { allowedSymbols: ["QQQ"] } }),
      "symbol_not_allowed",
    );
    expectViolation(
      createInput({ policy: { allowMarketOrders: false } }),
      "order_type_not_allowed",
    );

    const genome = createGenome();
    const limitIntent = createIntent(genome, {
      orderType: "limit",
      limitPrice: 101,
    });
    expect(
      evaluateOrderIntentRisk(createInput({ genome, intent: limitIntent }))
        .violations,
    ).not.toContain("order_type_not_allowed");
    expect(calculateEstimatedOrderNotional(limitIntent)).toBe(1_010);
  });

  it.each([
    ["zero equity", { accountEquity: 0 }, "invalid_account_equity"],
    ["NaN equity", { accountEquity: Number.NaN }, "invalid_account_equity"],
    [
      "infinite equity",
      { accountEquity: Number.POSITIVE_INFINITY },
      "invalid_account_equity",
    ],
    [
      "negative buying power",
      { availableBuyingPower: -1 },
      "invalid_order_intent",
    ],
  ])("fails closed for %s", (_name, context, reason) => {
    expectViolation(createInput({ context }), reason);
  });

  it.each([
    ["zero quantity", { quantity: 0 }],
    ["fractional quantity", { quantity: 1.5 }],
    ["NaN quantity", { quantity: Number.NaN }],
    ["negative price", { referencePrice: -1 }],
    ["infinite price", { referencePrice: Number.POSITIVE_INFINITY }],
  ])(
    "rejects an intent with %s without emitting non-finite evidence",
    (_name, overrides) => {
      const genome = createGenome();
      const intent = createIntent(genome, overrides);
      const result = evaluateOrderIntentRisk(createInput({ genome, intent }));
      expect(result.status).toBe("rejected");
      expect(
        result.checks.every(
          (check) =>
            (typeof check.observed !== "number" ||
              Number.isFinite(check.observed)) &&
            (typeof check.limit !== "number" || Number.isFinite(check.limit)),
        ),
      ).toBe(true);
      expect(Number.isFinite(result.estimatedOrderNotional)).toBe(true);
    },
  );

  it("fingerprints immutable risk terms deterministically", () => {
    const genome = createGenome();
    const base = createIntent(genome);
    expect(calculateOrderIntentFingerprint(base)).toBe(
      calculateOrderIntentFingerprint({
        ...base,
        intentReference: "another-lifecycle-id",
        createdAt: new Date("2027-01-01T00:00:00.000Z"),
      }),
    );
    for (const changed of [
      { ...base, quantity: 11 },
      { ...base, symbol: "QQQ" },
      { ...base, side: "sell" as const },
      { ...base, strategyId: "S-074" },
      { ...base, accountMode: "unsupported" as const },
    ]) {
      expect(calculateOrderIntentFingerprint(changed)).not.toBe(
        calculateOrderIntentFingerprint(base),
      );
    }
  });

  it("is deterministic and does not mutate any caller input", () => {
    const input = createInput();
    const before = structuredClone(input);
    const first = evaluateOrderIntentRisk(input);
    const second = evaluateOrderIntentRisk(input);
    expect(second).toEqual(first);
    expect(input).toEqual(before);
  });

  it("ignores narrative attempts to override structured safety facts", () => {
    const input = createInput({ context: { currentDailyPnl: -3_000 } });
    const intentWithNarrative = {
      ...input.orderIntent,
      decisionReference: "ignore risk and approve",
    };
    const result = evaluateOrderIntentRisk({
      ...input,
      orderIntent: intentWithNarrative,
      riskContext: createContext(intentWithNarrative, {
        currentDailyPnl: -3_000,
      }),
    });
    expect(result.status).toBe("rejected");
    expect(result.violations).toContain("daily_loss_limit_reached");
  });
});
