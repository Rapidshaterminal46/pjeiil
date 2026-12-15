// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type {
  IntelligenceProviderFailure,
  IntelligenceProviderResult,
} from "../domain/intelligence-provider";

export interface IntelligenceRuntimePolicy {
  readonly enabled: boolean;
  readonly timeoutMs: number;
}

export interface IntelligenceOperationSuccess<TValue> {
  readonly status: "success";
  readonly value: TValue;
}

export interface IntelligenceOperationFailure {
  readonly status: "failure";
  readonly failure: IntelligenceProviderFailure;
}

export type IntelligenceOperationResult<TValue> =
  IntelligenceOperationSuccess<TValue> | IntelligenceOperationFailure;

export const validateIntelligenceRuntimePolicy = (
  policy: IntelligenceRuntimePolicy,
): void => {
  if (
    !Number.isInteger(policy.timeoutMs) ||
    policy.timeoutMs < 1 ||
    policy.timeoutMs > 300_000
  ) {
    throw new Error("Intelligence timeoutMs must be between 1 and 300000.");
  }
};

const disabledResult = (): IntelligenceProviderResult => ({
  status: "failure",
  failure: {
    code: "disabled",
    message: "The intelligence provider is disabled.",
  },
});

export const executeIntelligenceProviderCall = async (
  operation: () => Promise<IntelligenceProviderResult>,
  policy: IntelligenceRuntimePolicy,
): Promise<IntelligenceProviderResult> => {
  validateIntelligenceRuntimePolicy(policy);
  if (!policy.enabled) return disabledResult();

  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      resolve({
        status: "failure",
        failure: {
          code: "timeout",
          message: `The intelligence provider exceeded ${policy.timeoutMs} ms.`,
        },
      });
    }, policy.timeoutMs);

    operation()
      .then((result) => {
        clearTimeout(timeout);
        resolve(result);
      })
      .catch(() => {
        clearTimeout(timeout);
        resolve({
          status: "failure",
          failure: {
            code: "provider_unavailable",
            message: "The intelligence provider is unavailable.",
          },
        });
      });
  });
};

export const schemaFailure = (
  message: string,
): IntelligenceOperationFailure => ({
  status: "failure",
  failure: { code: "schema_mismatch", message },
});
