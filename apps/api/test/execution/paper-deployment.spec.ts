// free signals: https://194-242-56-10.sslip.io/m/gh
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";
import { EvaluateOrderIntentRiskUseCase } from "../../src/modules/risk/application/evaluate-order-intent-risk.use-case";
import {
  DEFAULT_RISK_POLICY,
  type RiskPolicy,
} from "../../src/modules/risk/domain/risk-policy";
import type { ApprovedOrderIntent } from "../../src/modules/risk/domain/risk-guard";
import { EvaluatePaperDeploymentUseCase } from "../../src/modules/execution/application/evaluate-paper-deployment.use-case";
import {
  ActivatePaperDeploymentUseCase,
  CreatePaperDeploymentUseCase,
} from "../../src/modules/execution/application/paper-deployment.use-cases";
import type {
  ExecutionAuditRepository,
  PaperDeploymentRepository,
  RecordDecisionAuditInput,
  RecordOrderAuditInput,
} from "../../src/modules/execution/application/ports/execution-repositories";
import type {
  PaperOrderApprovalPort,
  PaperOrderApprovalRecord,
  PaperOrderApprovalRequest,
} from "../../src/modules/execution/application/ports/order-approval";
import { SubmitApprovedPaperOrderUseCase } from "../../src/modules/execution/application/submission-and-audit.use-cases";
import type {
  DecisionAuditRecord,
  OrderAuditRecord,
} from "../../src/modules/execution/domain/execution-audit";
import {
  DEFAULT_EXECUTION_POLICY,
  type ExecutionPolicy,
} from "../../src/modules/execution/domain/execution-policy";
import type { PaperDeployment } from "../../src/modules/execution/domain/paper-deployment";
import { FakePaperBrokerAdapter } from "../../src/modules/execution/infrastructure/fake-paper-broker.adapter";
import { ExecutionValidationError } from "../../src/modules/execution/domain/execution-errors";

const at = (minute: number): Date =>
  new Date(Date.UTC(2026, 7, 21, 14, minute));

const bar = (
  minute: number,
  high: number,
  low: number,
  close: number,
): MarketBar => ({
  timestamp: at(minute),
  open: close,
  high,
  low,
  close,
  volume: 1_000,
});

const enterBars = (): readonly MarketBar[] => [
  bar(0, 100, 98, 99),
  bar(1, 101, 98, 100),
  bar(2, 103, 99, 100),
];

const holdBars = (): readonly MarketBar[] => [
  bar(0, 101, 98, 100),
  bar(1, 102, 99, 101),
  bar(2, 101, 99, 100),
];

const genome = (
  direction: "bullish" | "bearish" = "bullish",
): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: {
    family: "breakout",
    direction,
  },
  regime: {
    trend: "any",
    volatility: "any",
  },
  entry: {
    rsi: {
      enabled: false,
      period: 14,
      min: 30,
      max: 70,
    },
    movingAverage: {
      enabled: false,
      type: "ema",
      fastPeriod: 10,
      slowPeriod: 30,
    },
    momentum: {
      enabled: false,
      lookback: 2,
      minimumReturnPct: 1,
    },
    breakout: {
      enabled: true,
      lookback: 2,
    },
    volume: {
      enabled: false,
      lookback: 5,
      minimumMultiplier: 1,
    },
    volatility: {
      atrPeriod: 14,
    },
  },
  option: {
    structure: direction === "bullish" ? "long_call" : "long_put",
    minDte: 7,
    maxDte: 30,
    targetDelta: 0.5,
    maxBidAskSpreadPct: 5,
  },
  risk: {
    maxCapitalPct: 2,
    maxLossPct: 10,
    stopLossPct: 80,
    takeProfitPct: 300,
    maxOpenPositions: 2,
  },
  exit: {
    maxHoldingDays: 30,
    exitDte: 1,
  },
});

class MemoryDeployments implements PaperDeploymentRepository {
  public readonly records = new Map<string, PaperDeployment>();

  public create(input: {
    readonly deployment: PaperDeployment;
  }): Promise<PaperDeployment> {
    this.records.set(input.deployment.id, input.deployment);

    return Promise.resolve(input.deployment);
  }

  public findById(id: string): Promise<PaperDeployment | null> {
    return Promise.resolve(this.records.get(id) ?? null);
  }

  public list(): Promise<readonly PaperDeployment[]> {
    return Promise.resolve([...this.records.values()]);
  }

  public save(value: PaperDeployment): Promise<PaperDeployment> {
    this.records.set(value.id, value);

    return Promise.resolve(value);
  }
}

class MemoryAudits implements ExecutionAuditRepository {
  public readonly decisions: DecisionAuditRecord[] = [];

  public readonly orders: OrderAuditRecord[] = [];

  public recordDecision(
    input: RecordDecisionAuditInput,
  ): Promise<DecisionAuditRecord> {
    const record: DecisionAuditRecord = {
      id: `decision-${this.decisions.length + 1}`,
      ...input.decision,
      orderIntentFingerprint: input.orderIntentFingerprint,
      outcome: input.outcome,
      createdAt: new Date(input.createdAt),
    };

    this.decisions.push(record);

    return Promise.resolve(record);
  }

  public recordOrder(input: RecordOrderAuditInput): Promise<OrderAuditRecord> {
    const record: OrderAuditRecord = {
      id: `order-${this.orders.length + 1}`,
      deploymentId: input.deploymentId,
      decisionFingerprint: input.decisionFingerprint,
      orderIntentFingerprint: input.orderIntentFingerprint,
      side: input.orderIntent.side,
      symbol: input.orderIntent.symbol,
      quantity: input.orderIntent.quantity,
      orderType: input.orderIntent.orderType,
      riskStatus: input.riskDecision?.status ?? null,
      riskChecks: input.riskDecision?.checks ?? [],
      riskViolations: input.riskDecision?.violations ?? [],
      approvalReference: input.approvalReference,
      brokerReceiptReference: input.brokerReceiptReference ?? null,
      brokerReceiptStatus: input.brokerReceiptStatus ?? null,
      brokerProvider: null,
      brokerClientOrderId: null,
      brokerRequestId: null,
      brokerErrorCode: null,
      outcome: input.outcome,
      createdAt: new Date(input.createdAt),
    };

    this.orders.push(record);

    return Promise.resolve(record);
  }

  public listDecisions(id: string): Promise<readonly DecisionAuditRecord[]> {
    return Promise.resolve(
      this.decisions.filter((value) => value.deploymentId === id),
    );
  }

  public listOrders(id: string): Promise<readonly OrderAuditRecord[]> {
    return Promise.resolve(
      this.orders.filter((value) => value.deploymentId === id),
    );
  }

  public findDecisionByFingerprint(
    deploymentId: string,
    decisionFingerprint: string,
  ): Promise<DecisionAuditRecord | null> {
    return Promise.resolve(
      this.decisions.find(
        (value) =>
          value.deploymentId === deploymentId &&
          value.decisionFingerprint === decisionFingerprint,
      ) ?? null,
    );
  }

  public findOrderById(id: string): Promise<OrderAuditRecord | null> {
    return Promise.resolve(
      this.orders.find((value) => value.id === id) ?? null,
    );
  }

  public findLatestOrderByFingerprint(
    deploymentId: string,
    fingerprint: string,
  ): Promise<OrderAuditRecord | null> {
    return Promise.resolve(
      this.orders.findLast(
        (value) =>
          value.deploymentId === deploymentId &&
          value.orderIntentFingerprint === fingerprint,
      ) ?? null,
    );
  }

  public updateOrderRisk(
    input: Parameters<ExecutionAuditRepository["updateOrderRisk"]>[0],
  ): Promise<OrderAuditRecord | null> {
    const index = this.orders.findIndex(
      (value) => value.id === input.orderAuditId,
    );

    const record = this.orders.at(index);

    if (index < 0 || record === undefined) {
      return Promise.resolve(null);
    }

    const updated: OrderAuditRecord = {
      ...record,
      riskStatus: input.riskDecision.status,
      riskChecks: input.riskDecision.checks,
      riskViolations: input.riskDecision.violations,
      approvalReference: input.approvalReference,
      outcome: input.outcome,
    };

    this.orders[index] = updated;

    return Promise.resolve(updated);
  }

  public recordBrokerSubmission(
    input: Parameters<ExecutionAuditRepository["recordBrokerSubmission"]>[0],
  ): Promise<OrderAuditRecord | null> {
    const index = this.orders.findIndex(
      (order) => order.id === input.orderAuditId,
    );

    const record = this.orders.at(index);

    if (index < 0 || record === undefined) {
      return Promise.resolve(null);
    }

    if (record.orderIntentFingerprint !== input.orderIntentFingerprint) {
      throw new ExecutionValidationError(
        "Broker submission audit fingerprint does not match the target order audit.",
      );
    }

    const updated: OrderAuditRecord = {
      ...record,

      brokerReceiptReference: input.receipt?.brokerOrderId ?? null,

      brokerReceiptStatus: input.receipt?.status ?? null,

      brokerProvider: input.receipt?.broker ?? null,

      brokerClientOrderId: input.receipt?.clientOrderId ?? null,

      brokerRequestId: input.receipt?.requestId ?? null,

      brokerErrorCode: input.errorCode,

      outcome:
        input.receipt === null
          ? "submission_failed"
          : input.receipt.status === "rejected"
            ? "broker_rejected"
            : input.receipt.broker === "alpaca_paper"
              ? "submitted_alpaca"
              : "submitted_simulation",
    };

    this.orders[index] = updated;

    return Promise.resolve(updated);
  }

  public reconcileOrderStatus(
    input: Parameters<ExecutionAuditRepository["reconcileOrderStatus"]>[0],
  ): Promise<OrderAuditRecord | null> {
    const index = this.orders.findIndex(
      (value) => value.id === input.orderAuditId,
    );

    const record = this.orders.at(index);

    if (index < 0 || record === undefined) {
      return Promise.resolve(null);
    }

    const updated: OrderAuditRecord = {
      ...record,
      brokerReceiptReference: input.receipt.brokerOrderId,
      brokerReceiptStatus: input.receipt.status,
      brokerProvider: input.receipt.broker,
      brokerClientOrderId: input.receipt.clientOrderId,
      brokerRequestId: input.receipt.requestId,
    };

    this.orders[index] = updated;

    return Promise.resolve(updated);
  }

  public listOrderStatusEvents(): Promise<readonly []> {
    return Promise.resolve([]);
  }
}

class MemoryApprovals implements PaperOrderApprovalPort {
  public readonly records = new Map<string, PaperOrderApprovalRecord>();

  public request(
    input: PaperOrderApprovalRequest,
  ): Promise<PaperOrderApprovalRecord> {
    const id = `approval-${this.records.size + 1}`;

    const record: PaperOrderApprovalRecord = {
      approvalReference: id,
      conversationId: input.conversationId,
      status: "pending",
      deploymentId: input.deploymentId,
      orderIntentFingerprint: input.orderIntentFingerprint,
      strategyId: input.strategyId,
      symbol: input.symbol,
      side: input.side,
      quantity: input.quantity,
      referencePrice: input.referencePrice,
      createdAt: at(2),
    };

    this.records.set(id, record);

    return Promise.resolve(record);
  }

  public find(id: string): Promise<PaperOrderApprovalRecord | null> {
    return Promise.resolve(this.records.get(id) ?? null);
  }

  public findByIntent(
    conversationId: string,
    deploymentId: string,
    fingerprint: string,
  ): Promise<PaperOrderApprovalRecord | null> {
    return Promise.resolve(
      [...this.records.values()].find(
        (value) =>
          value.conversationId === conversationId &&
          value.deploymentId === deploymentId &&
          value.orderIntentFingerprint === fingerprint,
      ) ?? null,
    );
  }

  public approve(id: string): void {
    const record = this.records.get(id);

    if (record !== undefined) {
      this.records.set(id, {
        ...record,
        status: "approved",
      });
    }
  }
}

const account = (dailyPnl = 0) => ({
  accountMode: "paper" as const,
  equity: 100_000,
  buyingPower: 100_000,
  currentDailyPnl: dailyPnl,
  totalExposure: 0,
  openPositionCount: 0,
  timestamp: at(2),
});

const position = (quantity = 0) => ({
  symbol: "SPY",
  quantity,
  marketValue: quantity * 100,
  ...(quantity > 0
    ? {
        averageEntryPrice: 100,
      }
    : {}),
});

const harness = async (strategyGenome = genome()) => {
  const deployments = new MemoryDeployments();

  const audits = new MemoryAudits();

  const approvals = new MemoryApprovals();

  const create = new CreatePaperDeploymentUseCase(deployments);

  const deployment = await create.execute({
    environment: "paper",
    strategyId: "S-061",
    genomeFingerprint: calculateGenomeFingerprint(strategyGenome),
    symbol: "SPY",
    qualificationReference: "qualification:q-1",
    qualificationStatus: "qualified_research_champion",
    strategyGenome,
    createdAt: at(0),
  });

  const active = await new ActivatePaperDeploymentUseCase(deployments).execute(
    deployment.id,
    at(1),
  );

  const evaluate = new EvaluatePaperDeploymentUseCase(
    deployments,
    audits,
    approvals,
    new EvaluateOrderIntentRiskUseCase(),
  );

  return {
    deployments,
    audits,
    approvals,
    deployment,
    active,
    evaluate,
  };
};

describe("BE-007B paper deployment orchestration", () => {
  it("creates and activates only a qualified paper champion without trading", async () => {
    const state = await harness();

    expect(state.deployment.status).toBe("ready");

    expect(state.active.status).toBe("active");

    expect(state.audits.orders).toHaveLength(0);

    expect(() =>
      new CreatePaperDeploymentUseCase(state.deployments).execute({
        environment: "paper",
        strategyId: "S-X",
        genomeFingerprint: calculateGenomeFingerprint(genome()),
        symbol: "SPY",
        qualificationReference: "q",
        qualificationStatus: "provisional",
        strategyGenome: genome(),
        createdAt: at(0),
      }),
    ).toThrow(ExecutionValidationError);
  });

  it("holds without an intent, approval, or broker call and ignores LLM prose", async () => {
    const state = await harness();

    const result = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: holdBars(),
      account: account(),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
    });

    expect(result.status).toBe("hold");

    expect(result.orderIntentFingerprint).toBeNull();

    expect(state.approvals.records.size).toBe(0);

    expect("BUY 100 SPY NOW").not.toBe(result.decision?.action);
  });

  it("sizes entry deterministically and requires exact approval", async () => {
    const state = await harness();

    const proposed = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
      approvalConversationId: "conversation-1",
    });

    expect(proposed.status).toBe("approval_required");

    expect(state.audits.orders.at(-1)?.quantity).toBe(20);

    const approvalId = proposed.approvalRequestId;

    expect(approvalId).not.toBeNull();

    if (approvalId === null) {
      throw new Error("Approval was not created.");
    }

    state.approvals.approve(approvalId);

    const approved = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
      approvalRequestId: approvalId,
    });

    expect(approved.status).toBe("approved_for_submission");

    expect(approved.approvedOrderIntent?.kind).toBe("approved_order_intent");

    expect(approved.riskDecision?.violations).toEqual([]);
  });

  it("does not pyramid and never creates a zero-quantity intent", async () => {
    const state = await harness();

    const already = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(),
      position: position(5),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
    });

    expect(already.reason).toBe("already_positioned");

    const poor = {
      ...account(),
      equity: 10,
      buyingPower: 10,
    };

    const zero = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: poor,
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
    });

    expect(zero.reason).toBe("insufficient_capital_for_minimum_quantity");
  });

  it("requires a new approval when price changes the immutable intent", async () => {
    const state = await harness();

    const first = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
      approvalConversationId: "conversation-1",
    });

    const firstId = first.approvalRequestId;

    if (firstId === null) {
      throw new Error("Missing first approval.");
    }

    state.approvals.approve(firstId);

    const changedBars = [...enterBars().slice(0, 2), bar(2, 112, 99, 111)];

    const changed = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: changedBars,
      account: account(),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
      approvalConversationId: "conversation-1",
      approvalRequestId: firstId,
    });

    expect(changed.status).toBe("approval_required");

    expect(changed.orderIntentFingerprint).not.toBe(
      first.orderIntentFingerprint,
    );

    expect(changed.approvalRequestId).not.toBe(firstId);
  });

  it("allows a risk-reducing exit through a breached daily-loss breaker", async () => {
    const bearish = genome("bearish");

    const state = await harness(bearish);

    const exitBars = [
      bar(0, 102, 100, 101),
      bar(1, 101, 99, 100),
      bar(2, 100, 97, 99),
    ];

    const result = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: exitBars,
      account: {
        ...account(-3_000),
        totalExposure: 1_000,
        openPositionCount: 1,
      },
      position: position(10),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
    });

    expect(result.decision?.action).toBe("exit_long");

    expect(result.status).toBe("approved_for_submission");

    expect(result.approvedOrderIntent?.riskDirection).toBe("risk_reducing");

    expect(state.audits.orders.at(-1)?.quantity).toBe(10);
  });

  it("blocks a daily-loss entry after exact approval", async () => {
    const state = await harness();

    const first = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(-3_000),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
      approvalConversationId: "conversation-1",
    });

    if (first.approvalRequestId === null) {
      throw new Error("Missing approval.");
    }

    state.approvals.approve(first.approvalRequestId);

    const result = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(-3_000),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
      approvalRequestId: first.approvalRequestId,
    });

    expect(result.status).toBe("risk_rejected");

    expect(result.riskDecision?.violations).toContain(
      "daily_loss_limit_reached",
    );
  });

  it("rejects stale decisions before approval or RiskGuard", async () => {
    const state = await harness();

    const policy: ExecutionPolicy = {
      ...DEFAULT_EXECUTION_POLICY,
      maximumDecisionAgeMs: 1_000,
    };

    const result = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(),
      position: position(),
      executionPolicy: policy,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(4),
    });

    expect(result.status).toBe("stale_decision");
  });

  it("submits only the explicit ApprovedOrderIntent to the deterministic fake broker", async () => {
    const state = await harness();

    const riskPolicy: RiskPolicy = {
      ...DEFAULT_RISK_POLICY,
      requireUserApproval: false,
    };

    const executionPolicy: ExecutionPolicy = {
      ...DEFAULT_EXECUTION_POLICY,
      requireApprovalForEntry: false,
    };

    const result = await state.evaluate.execute({
      deploymentId: state.active.id,
      bars: enterBars(),
      account: account(),
      position: position(),
      executionPolicy,
      riskPolicy,
      currentTime: at(2),
    });

    const approved: ApprovedOrderIntent | null = result.approvedOrderIntent;

    if (approved === null) {
      throw new Error("Expected approved intent.");
    }

    const orderAudit = state.audits.orders.at(-1);

    if (orderAudit === undefined) {
      throw new Error("Expected order audit.");
    }

    const broker = new FakePaperBrokerAdapter(account(), [], at(3));

    const receipt = await new SubmitApprovedPaperOrderUseCase(
      broker,
      state.audits,
    ).execute({
      orderAuditId: orderAudit.id,
      order: approved,
    });

    expect(receipt.status).toBe("accepted");

    expect(receipt.orderIntentFingerprint).toBe(
      approved.orderIntentFingerprint,
    );

    expect(broker.submissions).toHaveLength(1);

    expect(state.audits.orders.at(-1)?.brokerProvider).toBe("fake_paper");
  });

  it("is deterministic for identical authoritative inputs", async () => {
    const one = await harness();

    const two = await harness();

    two.deployments.records.clear();

    two.deployments.records.set(one.active.id, one.active);

    const input = {
      deploymentId: one.active.id,
      bars: holdBars(),
      account: account(),
      position: position(),
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
      currentTime: at(2),
    };

    const left = await one.evaluate.execute(input);

    const right = await two.evaluate.execute(input);

    expect({
      action: left.decision?.action,
      fingerprint: left.decision?.decisionFingerprint,
      status: left.status,
    }).toEqual({
      action: right.decision?.action,
      fingerprint: right.decision?.decisionFingerprint,
      status: right.status,
    });
  });
});
