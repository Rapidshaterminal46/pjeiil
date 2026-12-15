// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { PaperDeploymentEvaluationResult } from "../../application/evaluate-paper-deployment.use-case";
import type { PaperDeployment } from "../../domain/paper-deployment";
import type {
  DecisionAuditRecord,
  OrderAuditRecord,
} from "../../domain/execution-audit";
import type { StrategyGenome } from "../../../strategies/domain/strategy-genome";
import type { PaperOrderStatusEvent } from "../../domain/paper-runtime";
import type {
  PaperRuntimeResult,
  ReconcilePaperOrderResult,
} from "../../application/paper-runtime.use-cases";

export class PaperDeploymentResponseDto {
  @ApiProperty() public id!: string;
  @ApiProperty({ enum: ["paper"] }) public environment!: "paper";
  @ApiProperty() public strategyId!: string;
  @ApiProperty() public genomeFingerprint!: string;
  @ApiProperty() public symbol!: string;
  @ApiProperty() public status!: string;
  @ApiProperty() public qualificationReference!: string;
  @ApiProperty() public qualificationStatus!: string;
  @ApiProperty() public strategyGenome!: StrategyGenome;
  @ApiProperty() public createdAt!: string;
  @ApiPropertyOptional() public activatedAt!: string | null;
  @ApiPropertyOptional() public stoppedAt!: string | null;
}

export class PaperDeploymentEvaluationResponseDto {
  @ApiProperty() public status!: string;
  @ApiPropertyOptional() public reason!: string | null;
  @ApiProperty() public deployment!: PaperDeploymentResponseDto;
  @ApiPropertyOptional() public decision!: object | null;
  @ApiPropertyOptional() public orderIntentFingerprint!: string | null;
  @ApiPropertyOptional() public approvalRequestId!: string | null;
  @ApiPropertyOptional() public riskStatus!: string | null;
  @ApiProperty({ isArray: true, type: String })
  public violations!: readonly string[];
  @ApiProperty() public isApprovedForSubmission!: boolean;
}

export class PaperDeploymentAuditsResponseDto {
  @ApiProperty({ isArray: true, type: Object })
  public decisions!: readonly DecisionAuditRecord[];
  @ApiProperty({ isArray: true, type: Object })
  public orders!: readonly OrderAuditRecord[];
  @ApiProperty({ isArray: true, type: Object })
  public orderStatusEvents!: readonly PaperOrderStatusEvent[];
}

export class PaperRuntimeResponseDto {
  @ApiProperty() public status!: string;
  @ApiPropertyOptional() public errorCode!: string | null;
  @ApiProperty() public deploymentId!: string;
  @ApiPropertyOptional() public decision!: object | null;
  @ApiPropertyOptional() public orderIntentFingerprint!: string | null;
  @ApiPropertyOptional() public approvalRequestId!: string | null;
  @ApiPropertyOptional() public orderAuditId!: string | null;
  @ApiPropertyOptional() public riskStatus!: string | null;
  @ApiPropertyOptional() public brokerReceipt!: object | null;
}

export class PaperOrderReconciliationResponseDto {
  @ApiProperty() public status!: string;
  @ApiPropertyOptional() public errorCode!: string | null;
  @ApiPropertyOptional() public orderAudit!: object | null;
}

export const toPaperDeploymentResponse = (
  deployment: PaperDeployment,
): PaperDeploymentResponseDto => ({
  ...deployment,
  createdAt: deployment.createdAt.toISOString(),
  activatedAt: deployment.activatedAt?.toISOString() ?? null,
  stoppedAt: deployment.stoppedAt?.toISOString() ?? null,
});

export const toEvaluationResponse = (
  result: PaperDeploymentEvaluationResult,
): PaperDeploymentEvaluationResponseDto => ({
  status: result.status,
  reason: result.reason,
  deployment: toPaperDeploymentResponse(result.deployment),
  decision:
    result.decision === null
      ? null
      : {
          ...result.decision,
          marketTimestamp: result.decision.marketTimestamp.toISOString(),
        },
  orderIntentFingerprint: result.orderIntentFingerprint,
  approvalRequestId: result.approvalRequestId,
  riskStatus: result.riskDecision?.status ?? null,
  violations: result.riskDecision?.violations ?? [],
  isApprovedForSubmission: result.approvedOrderIntent !== null,
});

export const toRuntimeResponse = (
  runtime: PaperRuntimeResult,
): PaperRuntimeResponseDto => ({
  status: runtime.status,
  errorCode: runtime.errorCode,
  deploymentId: runtime.deploymentId,
  decision:
    runtime.decision === null
      ? null
      : {
          ...runtime.decision,
          marketTimestamp: runtime.decision.marketTimestamp.toISOString(),
        },
  orderIntentFingerprint: runtime.orderIntentFingerprint,
  approvalRequestId: runtime.approvalRequestId,
  orderAuditId: runtime.orderAuditId,
  riskStatus: runtime.riskDecision?.status ?? null,
  brokerReceipt:
    runtime.brokerReceipt === null
      ? null
      : {
          ...runtime.brokerReceipt,
          submittedAt: runtime.brokerReceipt.submittedAt.toISOString(),
        },
});

export const toReconciliationResponse = (
  reconciliation: ReconcilePaperOrderResult,
): PaperOrderReconciliationResponseDto => ({
  status: reconciliation.status,
  errorCode: reconciliation.errorCode,
  orderAudit: reconciliation.orderAudit,
});
