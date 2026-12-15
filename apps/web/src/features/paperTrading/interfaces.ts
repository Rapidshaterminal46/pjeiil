// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
export type PaperConnectionStatus = 'CONNECTED' | 'SYNCING' | 'DEGRADED' | 'DISCONNECTED';
export type PaperDeploymentStatus = 'ACTIVE' | 'PAUSED' | 'STOPPED';
export type PaperOrderStatus =
  'SUBMITTED' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELLED' | 'REJECTED';
export type RiskDecisionStatus = 'APPROVED' | 'REJECTED';
export interface PaperAccountSummary {
  readonly maskedAccountId: string;
  readonly status: PaperConnectionStatus;
  readonly equity: number;
  readonly buyingPower: number;
  readonly cash: number;
  readonly realizedPnl: number;
  readonly unrealizedPnl: number;
  readonly todayPnl: number;
  readonly openExposure: number;
}
export interface EquityPoint {
  readonly label: string;
  readonly equity: number;
}
export interface PaperDeployment {
  readonly id: string;
  readonly experimentId: string;
  readonly generation: number;
  readonly strategyId: string;
  readonly strategyName: string;
  readonly status: PaperDeploymentStatus;
  readonly startedAt: string;
}
export interface RiskCheck {
  readonly id: string;
  readonly label: string;
  readonly status: RiskDecisionStatus;
  readonly actual?: string;
  readonly limit?: string;
}
export interface OptionLeg {
  readonly action: 'BUY' | 'SELL';
  readonly quantity: number;
  readonly strike: number;
  readonly optionType: 'Call' | 'Put';
  readonly expiry: string;
}
export interface PaperPosition {
  readonly id: string;
  readonly strategyId: string;
  readonly underlying: string;
  readonly structure: string;
  readonly quantityLabel: string;
  readonly entryValue: number;
  readonly currentValue: number;
  readonly pnl: number;
  readonly legs: readonly OptionLeg[];
}
export interface PaperOrder {
  readonly id: string;
  readonly strategyId: string;
  readonly experimentId: string;
  readonly generation: number;
  readonly underlying: string;
  readonly structure: string;
  readonly quantityLabel: string;
  readonly status: PaperOrderStatus;
  readonly riskDecision: RiskDecisionStatus;
  readonly submittedAt: string;
  readonly filledAt: string | null;
  readonly fillPrice: number | null;
  readonly legs: readonly OptionLeg[];
}
export interface PaperActivity {
  readonly id: string;
  readonly time: string;
  readonly title: string;
  readonly detail: string;
  readonly tone: 'neutral' | 'success' | 'warning';
}
