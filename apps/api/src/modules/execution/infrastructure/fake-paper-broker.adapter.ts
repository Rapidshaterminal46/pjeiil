// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { ApprovedOrderIntent } from "../../risk/domain/risk-guard";
import type {
  PaperAccountSnapshot,
  PositionSnapshot,
} from "../domain/decision-order";
import {
  deterministicBrokerOrderId,
  type BrokerOrderReceipt,
  type PaperBrokerPort,
} from "../domain/paper-broker";

/** Explicit test adapter only; it is never wired as a production broker. */
export class FakePaperBrokerAdapter implements PaperBrokerPort {
  public readonly submissions: ApprovedOrderIntent[] = [];
  private readonly receipts = new Map<string, BrokerOrderReceipt>();

  public constructor(
    private readonly account: PaperAccountSnapshot,
    private readonly positions: readonly PositionSnapshot[],
    private readonly submittedAt: Date,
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
    const existing = this.receipts.get(order.orderIntentFingerprint);
    if (existing !== undefined) return Promise.resolve(existing);
    this.submissions.push(order);
    const receipt: BrokerOrderReceipt = {
      brokerOrderId: deterministicBrokerOrderId(order.orderIntentFingerprint),
      broker: "fake_paper",
      clientOrderId: `fake-${order.orderIntentFingerprint.slice(0, 48)}`,
      status: "accepted",
      submittedAt: new Date(this.submittedAt),
      orderIntentFingerprint: order.orderIntentFingerprint,
      requestId: null,
    };
    this.receipts.set(order.orderIntentFingerprint, receipt);
    return Promise.resolve(receipt);
  }

  public getOrderByClientOrderId(
    clientOrderId: string,
    orderIntentFingerprint: string,
  ): Promise<BrokerOrderReceipt | null> {
    const receipt = this.receipts.get(orderIntentFingerprint) ?? null;
    return Promise.resolve(
      receipt?.clientOrderId === clientOrderId ? receipt : null,
    );
  }
}
