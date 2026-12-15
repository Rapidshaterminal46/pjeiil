// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";
import { EvaluateOrderIntentRiskUseCase } from "../../src/modules/risk/application/evaluate-order-intent-risk.use-case";
import { DEFAULT_RISK_POLICY } from "../../src/modules/risk/domain/risk-policy";
import type { ApprovedOrderIntent } from "../../src/modules/risk/domain/risk-guard";
import {
  ExecuteApprovedPaperActionUseCase,
  ReconcilePaperOrderUseCase,
  RunPaperDeploymentCycleUseCase,
} from "../../src/modules/execution/application/paper-runtime.use-cases";
import type {
  ExecutionAuditRepository,
  PaperDeploymentRepository,
  RecordDecisionAuditInput,
  RecordOrderAuditInput,
} from "../../src/modules/execution/application/ports/execution-repositories";
import type {
  MarketDataPort,
  RecentBarsRequest,
} from "../../src/modules/execution/application/ports/market-data.port";
import type {
  PaperOrderApprovalPort,
  PaperOrderApprovalRecord,
  PaperOrderApprovalRequest,
} from "../../src/modules/execution/application/ports/order-approval";
import { SubmitApprovedPaperOrderUseCase } from "../../src/modules/execution/application/submission-and-audit.use-cases";
import type {
  PaperAccountSnapshot,
  PositionSnapshot,
} from "../../src/modules/execution/domain/decision-order";
import type {
  DecisionAuditRecord,
  OrderAuditRecord,
} from "../../src/modules/execution/domain/execution-audit";
import { DEFAULT_EXECUTION_POLICY } from "../../src/modules/execution/domain/execution-policy";
import type {
  BrokerOrderReceipt,
  BrokerOrderReceiptStatus,
  PaperBrokerPort,
} from "../../src/modules/execution/domain/paper-broker";
import type { PaperDeployment } from "../../src/modules/execution/domain/paper-deployment";
import {
  calculateRequiredMarketBarCount,
  DEFAULT_PAPER_RUNTIME_POLICY,
  type PaperOrderStatusEvent,
} from "../../src/modules/execution/domain/paper-runtime";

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
const exitBars = (): readonly MarketBar[] => [
  bar(0, 102, 99, 101),
  bar(1, 101, 98, 100),
  bar(2, 100, 97, 100),
];

const genome = (
  direction: "bullish" | "bearish" = "bullish",
): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "breakout", direction },
  regime: { trend: "any", volatility: "any" },
  entry: {
    rsi: { enabled: false, period: 14, min: 30, max: 70 },
    movingAverage: {
      enabled: false,
      type: "ema",
      fastPeriod: 10,
      slowPeriod: 30,
    },
    momentum: { enabled: false, lookback: 2, minimumReturnPct: 1 },
    breakout: { enabled: true, lookback: 2 },
    volume: { enabled: false, lookback: 5, minimumMultiplier: 1 },
    volatility: { atrPeriod: 14 },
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
  exit: { maxHoldingDays: 30, exitDte: 1 },
});

class MemoryDeployments implements PaperDeploymentRepository {
  public constructor(public readonly deployment: PaperDeployment) {}
  public create(input: { readonly deployment: PaperDeployment }) {
    return Promise.resolve(input.deployment);
  }
  public findById(id: string): Promise<PaperDeployment | null> {
    return Promise.resolve(id === this.deployment.id ? this.deployment : null);
  }
  public list(): Promise<readonly PaperDeployment[]> {
    return Promise.resolve([this.deployment]);
  }
  public save(value: PaperDeployment): Promise<PaperDeployment> {
    return Promise.resolve(value);
  }
}

class MemoryApprovals implements PaperOrderApprovalPort {
  public readonly records: PaperOrderApprovalRecord[] = [];
  public now = at(2);
  public request(
    input: PaperOrderApprovalRequest,
  ): Promise<PaperOrderApprovalRecord> {
    const record: PaperOrderApprovalRecord = {
      approvalReference: `approval-${this.records.length + 1}`,
      conversationId: input.conversationId,
      status: "pending",
      deploymentId: input.deploymentId,
      orderIntentFingerprint: input.orderIntentFingerprint,
      strategyId: input.strategyId,
      symbol: input.symbol,
      side: input.side,
      quantity: input.quantity,
      referencePrice: input.referencePrice,
      createdAt: new Date(this.now),
    };
    this.records.push(record);
    return Promise.resolve(record);
  }
  public find(id: string): Promise<PaperOrderApprovalRecord | null> {
    return Promise.resolve(
      this.records.find((approval) => approval.approvalReference === id) ??
        null,
    );
  }
  public findByIntent(
    conversationId: string,
    deploymentId: string,
    fingerprint: string,
  ): Promise<PaperOrderApprovalRecord | null> {
    return Promise.resolve(
      this.records.findLast(
        (approval) =>
          approval.conversationId === conversationId &&
          approval.deploymentId === deploymentId &&
          approval.orderIntentFingerprint === fingerprint,
      ) ?? null,
    );
  }
  public resolve(id: string, status: "approved" | "rejected"): void {
    const index = this.records.findIndex(
      (approval) => approval.approvalReference === id,
    );
    const approval = this.records.at(index);
    if (index >= 0 && approval !== undefined)
      this.records[index] = { ...approval, status };
  }
}

class MemoryAudits implements ExecutionAuditRepository {
  public readonly decisions: DecisionAuditRecord[] = [];
  public readonly orders: OrderAuditRecord[] = [];
  public readonly events: PaperOrderStatusEvent[] = [];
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
      brokerReceiptReference: null,
      brokerReceiptStatus: null,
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
  public listDecisions(deploymentId: string) {
    return Promise.resolve(
      this.decisions.filter((record) => record.deploymentId === deploymentId),
    );
  }
  public listOrders(deploymentId: string) {
    return Promise.resolve(
      this.orders.filter((record) => record.deploymentId === deploymentId),
    );
  }
  public findDecisionByFingerprint(
    deploymentId: string,
    fingerprint: string,
  ): Promise<DecisionAuditRecord | null> {
    return Promise.resolve(
      this.decisions.find(
        (record) =>
          record.deploymentId === deploymentId &&
          record.decisionFingerprint === fingerprint,
      ) ?? null,
    );
  }
  public findOrderById(id: string): Promise<OrderAuditRecord | null> {
    return Promise.resolve(
      this.orders.find((record) => record.id === id) ?? null,
    );
  }
  public findLatestOrderByFingerprint(
    deploymentId: string,
    fingerprint: string,
  ): Promise<OrderAuditRecord | null> {
    return Promise.resolve(
      this.orders.findLast(
        (record) =>
          record.deploymentId === deploymentId &&
          record.orderIntentFingerprint === fingerprint,
      ) ?? null,
    );
  }
  public updateOrderRisk(
    input: Parameters<ExecutionAuditRepository["updateOrderRisk"]>[0],
  ): Promise<OrderAuditRecord | null> {
    return this.update(input.orderAuditId, (record) => ({
      ...record,
      riskStatus: input.riskDecision.status,
      riskChecks: input.riskDecision.checks,
      riskViolations: input.riskDecision.violations,
      approvalReference: input.approvalReference,
      outcome: input.outcome,
    }));
  }
  public recordBrokerSubmission(
    input: Parameters<ExecutionAuditRepository["recordBrokerSubmission"]>[0],
  ): Promise<OrderAuditRecord | null> {
    const record = this.orders.findLast(
      (order) => order.orderIntentFingerprint === input.orderIntentFingerprint,
    );
    if (record === undefined) return Promise.resolve(null);
    return this.update(record.id, (current) => ({
      ...current,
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
    }));
  }
  public async reconcileOrderStatus(
    input: Parameters<ExecutionAuditRepository["reconcileOrderStatus"]>[0],
  ): Promise<OrderAuditRecord | null> {
    const updated = await this.update(input.orderAuditId, (record) => ({
      ...record,
      brokerReceiptReference: input.receipt.brokerOrderId,
      brokerReceiptStatus: input.receipt.status,
      brokerProvider: input.receipt.broker,
      brokerClientOrderId: input.receipt.clientOrderId,
      brokerRequestId: input.receipt.requestId,
      outcome:
        input.receipt.status === "rejected"
          ? "broker_rejected"
          : record.outcome,
    }));
    if (updated !== null)
      this.events.push({
        id: `event-${this.events.length + 1}`,
        orderAuditId: input.orderAuditId,
        brokerOrderId: input.receipt.brokerOrderId,
        status: input.receipt.status,
        observedAt: new Date(input.observedAt),
        requestId: input.receipt.requestId,
      });
    return updated;
  }
  public listOrderStatusEvents(orderAuditId: string) {
    return Promise.resolve(
      this.events.filter((event) => event.orderAuditId === orderAuditId),
    );
  }
  private update(
    id: string,
    updater: (record: OrderAuditRecord) => OrderAuditRecord,
  ): Promise<OrderAuditRecord | null> {
    const index = this.orders.findIndex((record) => record.id === id);
    const current = this.orders.at(index);
    if (index < 0 || current === undefined) return Promise.resolve(null);
    const updated = updater(current);
    this.orders[index] = updated;
    return Promise.resolve(updated);
  }
}

class FixedMarketData implements MarketDataPort {
  public constructor(
    public bars: readonly MarketBar[],
    public latest: MarketBar = bars.at(-1) ?? bar(2, 100, 99, 100),
  ) {}
  public getLatestBar(): Promise<MarketBar> {
    return Promise.resolve({
      ...this.latest,
      timestamp: new Date(this.latest.timestamp),
    });
  }
  public getRecentBars(
    request: RecentBarsRequest,
  ): Promise<readonly MarketBar[]> {
    void request;
    return Promise.resolve(
      this.bars.map((value) => ({
        ...value,
        timestamp: new Date(value.timestamp),
      })),
    );
  }
}

class RuntimeBroker implements PaperBrokerPort {
  public submissions: ApprovedOrderIntent[] = [];
  public status: BrokerOrderReceiptStatus = "accepted";
  public constructor(
    public account: PaperAccountSnapshot,
    public positions: readonly PositionSnapshot[],
  ) {}
  public getAccountSnapshot(): Promise<PaperAccountSnapshot> {
    return Promise.resolve({
      ...this.account,
      timestamp: new Date(this.account.timestamp),
    });
  }
  public getPositions(): Promise<readonly PositionSnapshot[]> {
    return Promise.resolve(this.positions.map((position) => ({ ...position })));
  }
  public submitApprovedOrder(
    order: ApprovedOrderIntent,
  ): Promise<BrokerOrderReceipt> {
    const existing = this.submissions.find(
      (value) => value.orderIntentFingerprint === order.orderIntentFingerprint,
    );
    if (existing === undefined) this.submissions.push(order);
    return Promise.resolve(this.receipt(order.orderIntentFingerprint));
  }
  public getOrderByClientOrderId(
    clientOrderId: string,
    fingerprint: string,
  ): Promise<BrokerOrderReceipt | null> {
    if (
      !this.submissions.some(
        (order) => order.orderIntentFingerprint === fingerprint,
      )
    )
      return Promise.resolve(null);
    const receipt = this.receipt(fingerprint);
    return Promise.resolve(
      receipt.clientOrderId === clientOrderId ? receipt : null,
    );
  }
  private receipt(fingerprint: string): BrokerOrderReceipt {
    return {
      brokerOrderId: `broker-${fingerprint.slice(0, 12)}`,
      broker: "fake_paper",
      clientOrderId: `client-${fingerprint.slice(0, 12)}`,
      status: this.status,
      submittedAt: at(3),
      orderIntentFingerprint: fingerprint,
      requestId: null,
    };
  }
}

const account = (
  dailyPnl = 0,
  buyingPower = 100_000,
): PaperAccountSnapshot => ({
  accountMode: "paper",
  equity: 100_000,
  buyingPower,
  currentDailyPnl: dailyPnl,
  totalExposure: 0,
  openPositionCount: 0,
  timestamp: at(2),
});
const position = (quantity = 0): PositionSnapshot => ({
  symbol: "SPY",
  quantity,
  marketValue: quantity * 100,
  ...(quantity > 0 ? { averageEntryPrice: 100 } : {}),
});

const harness = (
  bars: readonly MarketBar[],
  strategyGenome = genome(),
  positions: readonly PositionSnapshot[] = [],
) => {
  const deployment: PaperDeployment = {
    id: "deployment-1",
    environment: "paper",
    strategyId: "S-061",
    genomeFingerprint: calculateGenomeFingerprint(strategyGenome),
    symbol: "SPY",
    status: "active",
    qualificationReference: "qualification:q-1",
    qualificationStatus: "qualified_research_champion",
    strategyGenome,
    createdAt: at(0),
    activatedAt: at(1),
    stoppedAt: null,
  };
  const deployments = new MemoryDeployments(deployment);
  const audits = new MemoryAudits();
  const approvals = new MemoryApprovals();
  const broker = new RuntimeBroker(account(), positions);
  const marketData = new FixedMarketData(bars);
  const submit = new SubmitApprovedPaperOrderUseCase(broker, audits);
  const riskGuard = new EvaluateOrderIntentRiskUseCase();
  return {
    deployment,
    deployments,
    audits,
    approvals,
    broker,
    marketData,
    cycle: new RunPaperDeploymentCycleUseCase(
      deployments,
      audits,
      approvals,
      broker,
      marketData,
      riskGuard,
      submit,
    ),
    execute: new ExecuteApprovedPaperActionUseCase(
      deployments,
      audits,
      approvals,
      broker,
      marketData,
      riskGuard,
      submit,
    ),
    reconcile: new ReconcilePaperOrderUseCase(audits, broker),
  };
};

const cycleInput = () => ({
  deploymentId: "deployment-1",
  approvalConversationId: "conversation-1",
  currentTime: at(2),
  runtimePolicy: DEFAULT_PAPER_RUNTIME_POLICY,
  executionPolicy: DEFAULT_EXECUTION_POLICY,
  riskPolicy: DEFAULT_RISK_POLICY,
});

describe("paper runtime orchestration", () => {
  it("calculates a bounded conservative enabled-indicator lookback", () => {
    const value = calculateRequiredMarketBarCount(genome(), {
      ...DEFAULT_PAPER_RUNTIME_POLICY,
      indicatorWarmupBars: 3,
    });
    expect(value).toBe(17);
  });

  it("deduplicates repeated HOLD cycles with no order, approval, or broker write", async () => {
    const runtime = harness(holdBars());
    const first = await runtime.cycle.execute(cycleInput());
    const second = await runtime.cycle.execute(cycleInput());
    expect(first.status).toBe("hold");
    expect(second.status).toBe("already_processed");
    expect(runtime.audits.decisions).toHaveLength(1);
    expect(runtime.audits.orders).toHaveLength(0);
    expect(runtime.approvals.records).toHaveLength(0);
    expect(runtime.broker.submissions).toHaveLength(0);
  });

  it("creates one exact pending approval for an actionable entry", async () => {
    const runtime = harness(enterBars());
    const first = await runtime.cycle.execute(cycleInput());
    const second = await runtime.cycle.execute(cycleInput());
    expect(first.status).toBe("approval_required");
    expect(first.approvalRequestId).toBe("approval-1");
    expect(second.status).toBe("approval_pending");
    expect(runtime.approvals.records).toHaveLength(1);
    expect(runtime.broker.submissions).toHaveLength(0);
  });

  it("requires human approval, refreshes risk, submits once, and is idempotent", async () => {
    const runtime = harness(enterBars());
    const proposed = await runtime.cycle.execute(cycleInput());
    runtime.approvals.resolve(proposed.approvalRequestId ?? "", "approved");
    const input = {
      approvalRequestId: proposed.approvalRequestId ?? "",
      currentTime: at(3),
      runtimePolicy: DEFAULT_PAPER_RUNTIME_POLICY,
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
    };
    const submitted = await runtime.execute.execute(input);
    const repeated = await runtime.execute.execute(input);
    expect(submitted.status).toBe("submitted");
    expect(submitted.riskDecision?.status).toBe("approved");
    expect(repeated.status).toBe("already_processed");
    expect(runtime.broker.submissions).toHaveLength(1);
  });

  it("blocks pending, rejected, stale, deviated, changed-position, and changed-risk approvals", async () => {
    const pending = harness(enterBars());
    const pendingProposal = await pending.cycle.execute(cycleInput());
    const executeInput = {
      approvalRequestId: pendingProposal.approvalRequestId ?? "",
      currentTime: at(3),
      runtimePolicy: DEFAULT_PAPER_RUNTIME_POLICY,
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
    };
    expect((await pending.execute.execute(executeInput)).status).toBe(
      "approval_pending",
    );
    pending.approvals.resolve(executeInput.approvalRequestId, "rejected");
    expect((await pending.execute.execute(executeInput)).status).toBe(
      "approval_rejected",
    );

    const stale = harness(enterBars());
    const staleProposal = await stale.cycle.execute(cycleInput());
    stale.approvals.resolve(staleProposal.approvalRequestId ?? "", "approved");
    expect(
      (
        await stale.execute.execute({
          ...executeInput,
          approvalRequestId: staleProposal.approvalRequestId ?? "",
          currentTime: new Date(
            at(2).getTime() +
              DEFAULT_PAPER_RUNTIME_POLICY.maximumApprovalAgeMs +
              1,
          ),
        })
      ).status,
    ).toBe("approval_stale");

    const deviated = harness(enterBars());
    const deviatedProposal = await deviated.cycle.execute(cycleInput());
    deviated.approvals.resolve(
      deviatedProposal.approvalRequestId ?? "",
      "approved",
    );
    deviated.marketData.latest = { ...bar(3, 110, 109, 110) };
    expect(
      (
        await deviated.execute.execute({
          ...executeInput,
          approvalRequestId: deviatedProposal.approvalRequestId ?? "",
        })
      ).status,
    ).toBe("approval_stale");

    const positioned = harness(enterBars());
    const positionedProposal = await positioned.cycle.execute(cycleInput());
    positioned.approvals.resolve(
      positionedProposal.approvalRequestId ?? "",
      "approved",
    );
    positioned.broker.positions = [position(2)];
    expect(
      (
        await positioned.execute.execute({
          ...executeInput,
          approvalRequestId: positionedProposal.approvalRequestId ?? "",
        })
      ).status,
    ).toBe("no_order");

    const underfunded = harness(enterBars());
    const underfundedProposal = await underfunded.cycle.execute(cycleInput());
    underfunded.approvals.resolve(
      underfundedProposal.approvalRequestId ?? "",
      "approved",
    );
    underfunded.broker.account = account(0, 1_000);
    const underfundedResult = await underfunded.execute.execute({
      ...executeInput,
      approvalRequestId: underfundedProposal.approvalRequestId ?? "",
    });
    expect(underfundedResult.status).toBe("risk_rejected");
    expect(underfundedResult.riskDecision?.violations).toContain(
      "insufficient_buying_power",
    );

    const risky = harness(enterBars());
    const riskyProposal = await risky.cycle.execute(cycleInput());
    risky.approvals.resolve(riskyProposal.approvalRequestId ?? "", "approved");
    risky.broker.account = account(-3_000, 100_000);
    const riskyResult = await risky.execute.execute({
      ...executeInput,
      approvalRequestId: riskyProposal.approvalRequestId ?? "",
    });
    expect(riskyResult.status).toBe("risk_rejected");
    expect(riskyResult.riskDecision?.violations).toContain(
      "daily_loss_limit_reached",
    );
    expect(risky.broker.submissions).toHaveLength(0);
  });

  it("allows a fresh RiskGuard-approved reducing exit without entry-style approval", async () => {
    const runtime = harness(exitBars(), genome("bearish"), [position(20)]);
    runtime.broker.account = {
      ...account(-3_000),
      totalExposure: 2_000,
      openPositionCount: 1,
    };
    const output = await runtime.cycle.execute(cycleInput());
    expect(output.status).toBe("submitted");
    expect(output.riskDecision?.status).toBe("approved");
    if (output.riskDecision?.status !== "approved")
      throw new Error("Expected an approved reducing exit.");
    expect(output.riskDecision.approvedOrderIntent.riskDirection).toBe(
      "risk_reducing",
    );
    expect(runtime.approvals.records).toHaveLength(0);
    expect(runtime.broker.submissions).toHaveLength(1);
  });

  it("reconciles forward status transitions and blocks terminal regression", async () => {
    const runtime = harness(enterBars());
    const proposal = await runtime.cycle.execute(cycleInput());
    runtime.approvals.resolve(proposal.approvalRequestId ?? "", "approved");
    const submitted = await runtime.execute.execute({
      approvalRequestId: proposal.approvalRequestId ?? "",
      currentTime: at(3),
      runtimePolicy: DEFAULT_PAPER_RUNTIME_POLICY,
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
    });
    runtime.broker.status = "partially_filled";
    expect(
      (
        await runtime.reconcile.execute({
          orderAuditId: submitted.orderAuditId ?? "",
          observedAt: at(4),
        })
      ).status,
    ).toBe("reconciled");
    runtime.broker.status = "filled";
    expect(
      (
        await runtime.reconcile.execute({
          orderAuditId: submitted.orderAuditId ?? "",
          observedAt: at(5),
        })
      ).status,
    ).toBe("reconciled");
    runtime.broker.status = "accepted";
    const regression = await runtime.reconcile.execute({
      orderAuditId: submitted.orderAuditId ?? "",
      observedAt: at(6),
    });
    expect(regression).toMatchObject({
      status: "failed",
      errorCode: "invalid_broker_status_transition",
    });
    expect(runtime.audits.events.map((event) => event.status)).toEqual([
      "partially_filled",
      "filled",
    ]);
  });

  it("persists a broker rejection as a rejection rather than submission success", async () => {
    const runtime = harness(enterBars());
    const proposal = await runtime.cycle.execute(cycleInput());
    runtime.approvals.resolve(proposal.approvalRequestId ?? "", "approved");
    runtime.broker.status = "rejected";
    const output = await runtime.execute.execute({
      approvalRequestId: proposal.approvalRequestId ?? "",
      currentTime: at(3),
      runtimePolicy: DEFAULT_PAPER_RUNTIME_POLICY,
      executionPolicy: DEFAULT_EXECUTION_POLICY,
      riskPolicy: DEFAULT_RISK_POLICY,
    });
    expect(output.status).toBe("broker_rejected");
    expect(runtime.audits.orders.at(-1)?.brokerReceiptStatus).toBe("rejected");
    expect(runtime.audits.orders.at(-1)?.outcome).toBe("broker_rejected");
  });

  it("rejects stale market evidence before persisting a decision", async () => {
    const runtime = harness(holdBars());
    const output = await runtime.cycle.execute({
      ...cycleInput(),
      currentTime: new Date(
        at(2).getTime() +
          DEFAULT_PAPER_RUNTIME_POLICY.maximumMarketDataAgeMs +
          1,
      ),
    });
    expect(output.status).toBe("market_data_stale");
    expect(runtime.audits.decisions).toHaveLength(0);
  });
});
