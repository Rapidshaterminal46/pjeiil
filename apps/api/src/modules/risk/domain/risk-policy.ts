// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
export interface RiskPolicy {
  /** Decimal fractions: 0.02 means two percent. */
  readonly maximumOrderNotionalPctOfEquity: number;
  readonly maximumTotalExposurePctOfEquity: number;
  readonly maximumSymbolExposurePctOfEquity: number;
  readonly maximumOpenPositions: number;
  readonly maximumDailyLossPctOfEquity: number;
  readonly minimumBuyingPowerBufferPct: number;
  readonly requireQualifiedResearchChampion: boolean;
  readonly requireUserApproval: boolean;
  readonly allowedSymbols?: readonly string[];
  readonly allowMarketOrders: boolean;
  readonly allowLimitOrders: boolean;
}

export const DEFAULT_RISK_POLICY: RiskPolicy = Object.freeze({
  maximumOrderNotionalPctOfEquity: 0.02,
  maximumTotalExposurePctOfEquity: 0.2,
  maximumSymbolExposurePctOfEquity: 0.05,
  maximumOpenPositions: 5,
  maximumDailyLossPctOfEquity: 0.02,
  minimumBuyingPowerBufferPct: 0.05,
  requireQualifiedResearchChampion: true,
  requireUserApproval: true,
  allowMarketOrders: true,
  allowLimitOrders: true,
});

const isDecimalFraction = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= 1;

export const validateRiskPolicy = (policy: RiskPolicy): readonly string[] => {
  const errors: string[] = [];
  if (
    !isDecimalFraction(policy.maximumOrderNotionalPctOfEquity) ||
    policy.maximumOrderNotionalPctOfEquity === 0
  )
    errors.push(
      "maximumOrderNotionalPctOfEquity must be in the interval (0, 1].",
    );
  if (
    !isDecimalFraction(policy.maximumTotalExposurePctOfEquity) ||
    policy.maximumTotalExposurePctOfEquity === 0
  )
    errors.push(
      "maximumTotalExposurePctOfEquity must be in the interval (0, 1].",
    );
  if (
    !isDecimalFraction(policy.maximumSymbolExposurePctOfEquity) ||
    policy.maximumSymbolExposurePctOfEquity === 0
  )
    errors.push(
      "maximumSymbolExposurePctOfEquity must be in the interval (0, 1].",
    );
  if (
    !Number.isInteger(policy.maximumOpenPositions) ||
    policy.maximumOpenPositions <= 0
  )
    errors.push("maximumOpenPositions must be a positive integer.");
  if (
    !isDecimalFraction(policy.maximumDailyLossPctOfEquity) ||
    policy.maximumDailyLossPctOfEquity === 0
  )
    errors.push("maximumDailyLossPctOfEquity must be in the interval (0, 1].");
  if (!isDecimalFraction(policy.minimumBuyingPowerBufferPct))
    errors.push("minimumBuyingPowerBufferPct must be in the interval [0, 1].");
  if (
    policy.allowedSymbols?.some((symbol) => !/^[A-Z]{1,10}$/.test(symbol)) ===
    true
  )
    errors.push("allowedSymbols must contain uppercase market symbols.");
  return errors;
};
