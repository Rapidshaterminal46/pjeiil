// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { OrderType } from "../../risk/domain/order-intent";
import { ExecutionValidationError } from "./execution-errors";

export interface ExecutionPolicy {
  readonly requireApprovalForEntry: boolean;
  readonly requireApprovalForExit: boolean;
  readonly allowAutomaticRiskReducingExit: boolean;
  readonly allowPyramiding: boolean;
  readonly defaultOrderType: OrderType;
  readonly minimumOrderQuantity: number;
  readonly maximumDecisionAgeMs: number;
}

export const DEFAULT_EXECUTION_POLICY: ExecutionPolicy = Object.freeze({
  requireApprovalForEntry: true,
  requireApprovalForExit: false,
  allowAutomaticRiskReducingExit: true,
  allowPyramiding: false,
  defaultOrderType: "market",
  minimumOrderQuantity: 1,
  maximumDecisionAgeMs: 60_000,
});

export const validateExecutionPolicy = (policy: ExecutionPolicy): void => {
  if (
    (policy.defaultOrderType !== "market" &&
      policy.defaultOrderType !== "limit") ||
    !Number.isInteger(policy.minimumOrderQuantity) ||
    policy.minimumOrderQuantity < 1 ||
    !Number.isInteger(policy.maximumDecisionAgeMs) ||
    policy.maximumDecisionAgeMs < 1
  ) {
    throw new ExecutionValidationError("Execution policy is invalid.");
  }
};

export const requiresDecisionApproval = (
  action: "enter_long" | "exit_long",
  policy: ExecutionPolicy,
): boolean =>
  action === "enter_long"
    ? policy.requireApprovalForEntry
    : policy.requireApprovalForExit || !policy.allowAutomaticRiskReducingExit;
