// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { ChampionQualificationStatus } from "../../evolution/domain/champion-qualification";
import { cloneStrategyGenome } from "../../evolution/domain/genome-crossover";
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../strategies/domain/genome-validation";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import { ExecutionValidationError } from "./execution-errors";

export type PaperDeploymentEnvironment = "paper";
export type PaperDeploymentEnvironmentBoundary =
  PaperDeploymentEnvironment | "unsupported";
export type PaperDeploymentStatus =
  | "draft"
  | "awaiting_approval"
  | "ready"
  | "active"
  | "paused"
  | "stopped"
  | "failed";

export interface PaperDeployment {
  readonly id: string;
  readonly environment: PaperDeploymentEnvironment;
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly symbol: string;
  readonly status: PaperDeploymentStatus;
  readonly qualificationReference: string;
  readonly qualificationStatus: ChampionQualificationStatus;
  readonly strategyGenome: StrategyGenome;
  readonly createdAt: Date;
  readonly activatedAt: Date | null;
  readonly stoppedAt: Date | null;
}

export interface CreatePaperDeploymentInput {
  readonly id: string;
  readonly environment: PaperDeploymentEnvironmentBoundary;
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly symbol: string;
  readonly qualificationReference: string;
  readonly qualificationStatus: ChampionQualificationStatus;
  readonly strategyGenome: StrategyGenome;
  readonly createdAt: Date;
}

const allowedTransitions: Readonly<
  Record<PaperDeploymentStatus, readonly PaperDeploymentStatus[]>
> = {
  draft: ["awaiting_approval", "ready", "failed", "stopped"],
  awaiting_approval: ["ready", "failed", "stopped"],
  ready: ["active", "failed", "stopped"],
  active: ["paused", "failed", "stopped"],
  paused: ["active", "failed", "stopped"],
  stopped: [],
  failed: ["stopped"],
};

export const createPaperDeployment = (
  input: CreatePaperDeploymentInput,
): PaperDeployment => {
  const validation = validateStrategyGenome(input.strategyGenome);
  const calculatedFingerprint = calculateGenomeFingerprint(
    input.strategyGenome,
  );
  const invalidFields = [
    ...(input.environment === "paper" ? [] : ["environment"]),
    ...(input.id.trim() === "" ? ["id"] : []),
    ...(input.strategyId.trim() === "" ? ["strategyId"] : []),
    ...(/^[A-Z]{1,10}$/.test(input.symbol) ? [] : ["symbol"]),
    ...(input.symbol === input.strategyGenome.underlying ? [] : ["underlying"]),
    ...(input.genomeFingerprint === calculatedFingerprint
      ? []
      : ["genomeFingerprint"]),
    ...(input.qualificationReference.trim() === ""
      ? ["qualificationReference"]
      : []),
    ...(input.qualificationStatus === "qualified_research_champion"
      ? []
      : ["qualificationStatus"]),
    ...(validation.isValid ? [] : ["strategyGenome"]),
    ...(Number.isFinite(input.createdAt.getTime()) ? [] : ["createdAt"]),
  ];
  if (invalidFields.length > 0) {
    throw new ExecutionValidationError(
      `Only a valid qualified research champion may create a paper deployment. Invalid: ${invalidFields.join(", ")}.`,
    );
  }
  return {
    id: input.id,
    environment: "paper",
    strategyId: input.strategyId,
    genomeFingerprint: input.genomeFingerprint,
    symbol: input.symbol,
    status: "ready",
    qualificationReference: input.qualificationReference,
    qualificationStatus: input.qualificationStatus,
    strategyGenome: cloneStrategyGenome(input.strategyGenome),
    createdAt: new Date(input.createdAt),
    activatedAt: null,
    stoppedAt: null,
  };
};

export const transitionPaperDeployment = (
  deployment: PaperDeployment,
  nextStatus: PaperDeploymentStatus,
  transitionTime: Date,
): PaperDeployment => {
  if (
    !allowedTransitions[deployment.status].includes(nextStatus) ||
    !Number.isFinite(transitionTime.getTime())
  ) {
    throw new ExecutionValidationError(
      `Paper deployment cannot transition from ${deployment.status} to ${nextStatus}.`,
    );
  }
  return {
    ...deployment,
    status: nextStatus,
    strategyGenome: cloneStrategyGenome(deployment.strategyGenome),
    activatedAt:
      nextStatus === "active"
        ? new Date(transitionTime)
        : deployment.activatedAt === null
          ? null
          : new Date(deployment.activatedAt),
    stoppedAt:
      nextStatus === "stopped"
        ? new Date(transitionTime)
        : deployment.stoppedAt === null
          ? null
          : new Date(deployment.stoppedAt),
  };
};
