// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from "../domain/chat-model";
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type {
  ApprovalRequest,
  SubmitPaperOrderArguments,
  UpdateResearchConfigurationArguments,
} from "../domain/approval-request";
import {
  approvalRequiredFor,
  cloneJsonValue,
} from "../domain/approval-request";
import type {
  ApprovalRequestRepository,
  ConversationRepository,
  MessageRepository,
  ToolCallRepository,
} from "./ports/chat-repositories";

interface RequestApprovalBase {
  readonly conversationId: string;
  readonly sourceMessageId?: string;
  readonly toolCallId?: string;
  readonly requestedByAgent: boolean;
}

export interface RequestResearchConfigurationApprovalInput extends RequestApprovalBase {
  readonly actionType: "write_domain";
  readonly toolName: "updateResearchConfiguration";
  readonly validatedArguments: UpdateResearchConfigurationArguments;
}

export interface RequestPaperOrderApprovalInput extends RequestApprovalBase {
  readonly actionType: "broker";
  readonly toolName: "submitPaperOrder";
  readonly validatedArguments: SubmitPaperOrderArguments;
}

export type RequestActionApprovalInput =
  RequestResearchConfigurationApprovalInput | RequestPaperOrderApprovalInput;

const validateAction = (input: RequestActionApprovalInput): string => {
  if (input.toolName === "submitPaperOrder") {
    const {
      deploymentId,
      orderIntentFingerprint,
      strategyId,
      symbol,
      side,
      quantity,
      referencePrice,
    } = input.validatedArguments;
    if (
      input.actionType !== "broker" ||
      deploymentId.trim() === "" ||
      !/^[a-f0-9]{64}$/.test(orderIntentFingerprint) ||
      strategyId.trim() === "" ||
      !/^[A-Z]{1,10}$/.test(symbol) ||
      (side !== "buy" && side !== "sell") ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(referencePrice) ||
      referencePrice <= 0
    ) {
      throw new ChatValidationError("Paper order approval is invalid.");
    }
    return `Authorize the exact paper-only ${side} intent for ${quantity} ${symbol} shares from deployment ${deploymentId} and strategy ${strategyId} at reference price ${referencePrice}. Approval does not submit an order or bypass RiskGuard.`;
  }
  const { strategyId, maxCapitalPct } = input.validatedArguments;
  if (strategyId.trim() === "" || strategyId.length > 100) {
    throw new ChatValidationError("Strategy identity is invalid.");
  }
  if (
    !Number.isFinite(maxCapitalPct) ||
    maxCapitalPct <= 0 ||
    maxCapitalPct > 1
  ) {
    throw new ChatValidationError(
      "maxCapitalPct must be greater than 0 and at most 1.",
    );
  }
  if (!approvalRequiredFor(input.actionType)) {
    throw new ChatValidationError("This action does not require approval.");
  }
  return `Update research configuration for ${strategyId} with maximum capital fraction ${maxCapitalPct}. Approval grants permission only; it does not execute the change.`;
};

export class RequestActionApprovalUseCase {
  public constructor(
    private readonly conversations: ConversationRepository,
    private readonly messages: MessageRepository,
    private readonly toolCalls: ToolCallRepository,
    private readonly approvals: ApprovalRequestRepository,
  ) {}

  public async execute(
    input: RequestActionApprovalInput,
  ): Promise<ApprovalRequest> {
    const summary = validateAction(input);
    const [conversation, sourceMessage, toolCall] = await Promise.all([
      this.conversations.findById(input.conversationId),
      input.sourceMessageId === undefined
        ? null
        : this.messages.findById(input.sourceMessageId),
      input.toolCallId === undefined
        ? null
        : this.toolCalls.findById(input.toolCallId),
    ]);
    if (conversation === null)
      throw new ChatNotFoundError("Conversation not found.");
    if (
      (input.sourceMessageId !== undefined &&
        (sourceMessage === null ||
          sourceMessage.conversationId !== input.conversationId)) ||
      (input.toolCallId !== undefined &&
        (toolCall === null || toolCall.conversationId !== input.conversationId))
    ) {
      throw new ChatNotFoundError(
        "Approval source was not found in this conversation.",
      );
    }
    const argumentsSnapshot: JsonValue = cloneJsonValue(
      input.toolName === "submitPaperOrder"
        ? {
            deploymentId: input.validatedArguments.deploymentId,
            orderIntentFingerprint:
              input.validatedArguments.orderIntentFingerprint,
            strategyId: input.validatedArguments.strategyId,
            symbol: input.validatedArguments.symbol,
            side: input.validatedArguments.side,
            quantity: input.validatedArguments.quantity,
            referencePrice: input.validatedArguments.referencePrice,
          }
        : {
            strategyId: input.validatedArguments.strategyId,
            maxCapitalPct: input.validatedArguments.maxCapitalPct,
          },
    );
    return this.approvals.create({
      conversationId: input.conversationId,
      sourceMessageId: input.sourceMessageId ?? null,
      toolCallId: input.toolCallId ?? null,
      actionType: input.actionType,
      toolName: input.toolName,
      validatedArguments: argumentsSnapshot,
      humanReadableSummary: summary,
      requestedByAgent: input.requestedByAgent,
      expiresAt: null,
    });
  }
}
