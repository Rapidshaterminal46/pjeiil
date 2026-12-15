// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from "../../chat/domain/chat-model";
import { ChatNotFoundError } from "../../chat/domain/chat-errors";
import { GetApprovalRequestUseCase } from "../../chat/application/read-chat-records.use-cases";
import { ListApprovalRequestsUseCase } from "../../chat/application/read-chat-records.use-cases";
import { RequestActionApprovalUseCase } from "../../chat/application/request-action-approval.use-case";
import type {
  PaperOrderApprovalPort,
  PaperOrderApprovalRecord,
  PaperOrderApprovalRequest,
} from "../application/ports/order-approval";

const readStringProperty = (value: JsonValue, key: string): string | null => {
  if (value === null || typeof value !== "object" || !(key in value)) {
    return null;
  }
  const property = Object.entries(value).find(
    ([propertyName]) => propertyName === key,
  )?.[1];
  return typeof property === "string" ? property : null;
};

const readNumberProperty = (value: JsonValue, key: string): number | null => {
  if (value === null || typeof value !== "object" || !(key in value)) {
    return null;
  }
  const property = Object.entries(value).find(
    ([propertyName]) => propertyName === key,
  )?.[1];
  return typeof property === "number" && Number.isFinite(property)
    ? property
    : null;
};

const toRecord = (
  approval: Awaited<ReturnType<GetApprovalRequestUseCase["execute"]>>,
): PaperOrderApprovalRecord | null => {
  if (
    approval.actionType !== "broker" ||
    approval.toolName !== "submitPaperOrder"
  ) {
    return null;
  }
  const side = readStringProperty(approval.validatedArguments, "side");
  return {
    approvalReference: approval.id,
    conversationId: approval.conversationId,
    status: approval.status,
    deploymentId: readStringProperty(
      approval.validatedArguments,
      "deploymentId",
    ),
    orderIntentFingerprint: readStringProperty(
      approval.validatedArguments,
      "orderIntentFingerprint",
    ),
    strategyId: readStringProperty(approval.validatedArguments, "strategyId"),
    symbol: readStringProperty(approval.validatedArguments, "symbol"),
    side: side === "buy" || side === "sell" ? side : null,
    quantity: readNumberProperty(approval.validatedArguments, "quantity"),
    referencePrice: readNumberProperty(
      approval.validatedArguments,
      "referencePrice",
    ),
    createdAt: new Date(approval.createdAt),
  };
};

export class ChatOrderApprovalAdapter implements PaperOrderApprovalPort {
  public constructor(
    private readonly requestApproval: RequestActionApprovalUseCase,
    private readonly getApproval: GetApprovalRequestUseCase,
    private readonly listApprovals: ListApprovalRequestsUseCase,
  ) {}

  public async request(
    input: PaperOrderApprovalRequest,
  ): Promise<PaperOrderApprovalRecord> {
    const approval = await this.requestApproval.execute({
      conversationId: input.conversationId,
      actionType: "broker",
      toolName: "submitPaperOrder",
      validatedArguments: {
        deploymentId: input.deploymentId,
        orderIntentFingerprint: input.orderIntentFingerprint,
        strategyId: input.strategyId,
        symbol: input.symbol,
        side: input.side,
        quantity: input.quantity,
        referencePrice: input.referencePrice,
      },
      requestedByAgent: false,
    });
    const record = toRecord(approval);
    if (record === null) throw new Error("Created paper approval is invalid.");
    return record;
  }

  public async find(
    approvalReference: string,
  ): Promise<PaperOrderApprovalRecord | null> {
    try {
      const approval = await this.getApproval.execute(approvalReference);
      return toRecord(approval);
    } catch (error: unknown) {
      if (error instanceof ChatNotFoundError) return null;
      throw error;
    }
  }

  public async findByIntent(
    conversationId: string,
    deploymentId: string,
    orderIntentFingerprint: string,
  ): Promise<PaperOrderApprovalRecord | null> {
    const approvals = await this.listApprovals.execute(conversationId);
    for (const approval of approvals) {
      const record = toRecord(approval);
      if (
        record?.deploymentId === deploymentId &&
        record.orderIntentFingerprint === orderIntentFingerprint
      ) {
        return record;
      }
    }
    return null;
  }
}
