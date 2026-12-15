// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { ApprovedOrderIntent } from "../../risk/domain/risk-guard";
import type {
  BrokerOrderReceipt,
  PaperBrokerPort,
} from "../domain/paper-broker";
import { ExecutionNotFoundError } from "../domain/execution-errors";
import type {
  DecisionAuditRecord,
  OrderAuditRecord,
} from "../domain/execution-audit";
import type { PaperOrderStatusEvent } from "../domain/paper-runtime";
import type {
  ExecutionAuditRepository,
  PaperDeploymentRepository,
} from "./ports/execution-repositories";

const providerErrorCode = (error: unknown): string => {
  if (error === null || typeof error !== "object" || !("code" in error))
    return "broker_unknown_error";
  const code: unknown = error.code;
  return typeof code === "string" ? code : "broker_unknown_error";
};

export interface SubmitApprovedPaperOrderInput {
  readonly orderAuditId: string;
  readonly order: ApprovedOrderIntent;
}

export class SubmitApprovedPaperOrderUseCase {
  public constructor(
    private readonly broker: PaperBrokerPort,
    private readonly audits?: ExecutionAuditRepository,
  ) {}

  public async execute(
    input: SubmitApprovedPaperOrderInput,
  ): Promise<BrokerOrderReceipt> {
    const { orderAuditId, order } = input;

    try {
      const receipt = await this.broker.submitApprovedOrder(order);

      await this.audits?.recordBrokerSubmission({
        orderAuditId,
        orderIntentFingerprint: order.orderIntentFingerprint,
        receipt,
        errorCode: null,
      });

      return receipt;
    } catch (error: unknown) {
      await this.audits?.recordBrokerSubmission({
        orderAuditId,
        orderIntentFingerprint: order.orderIntentFingerprint,
        receipt: null,
        errorCode: providerErrorCode(error),
      });

      throw error;
    }
  }
}

export interface DeploymentAuditTrail {
  readonly decisions: readonly DecisionAuditRecord[];
  readonly orders: readonly OrderAuditRecord[];
  readonly orderStatusEvents: readonly PaperOrderStatusEvent[];
}

export class GetDeploymentAuditTrailUseCase {
  public constructor(
    private readonly deployments: PaperDeploymentRepository,
    private readonly audits: ExecutionAuditRepository,
  ) {}
  public async execute(deploymentId: string): Promise<DeploymentAuditTrail> {
    if ((await this.deployments.findById(deploymentId)) === null)
      throw new ExecutionNotFoundError("Paper deployment not found.");
    const [decisions, orders] = await Promise.all([
      this.audits.listDecisions(deploymentId),
      this.audits.listOrders(deploymentId),
    ]);
    const orderStatusEvents = (
      await Promise.all(
        orders.map((order) => this.audits.listOrderStatusEvents(order.id)),
      )
    ).flat();
    return { decisions, orders, orderStatusEvents };
  }
}
