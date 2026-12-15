// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { randomUUID } from "node:crypto";
import type { ChampionQualificationStatus } from "../../evolution/domain/champion-qualification";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import {
  createPaperDeployment,
  transitionPaperDeployment,
  type PaperDeployment,
  type PaperDeploymentEnvironmentBoundary,
  type PaperDeploymentStatus,
} from "../domain/paper-deployment";
import { ExecutionNotFoundError } from "../domain/execution-errors";
import type { PaperDeploymentRepository } from "./ports/execution-repositories";
import { GetStrategyDetailUseCase } from "../../experiments/application/read-research.use-cases";

export interface CreateDeploymentUseCaseInput {
  readonly environment: PaperDeploymentEnvironmentBoundary;
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly symbol: string;
  readonly qualificationReference: string;
  readonly qualificationStatus: ChampionQualificationStatus;
  readonly strategyGenome: StrategyGenome;
  readonly createdAt: Date;
}

export class CreatePaperDeploymentUseCase {
  public constructor(private readonly deployments: PaperDeploymentRepository) {}

  public execute(
    input: CreateDeploymentUseCaseInput,
  ): Promise<PaperDeployment> {
    return this.deployments.create({
      deployment: createPaperDeployment({
        id: randomUUID(),
        ...input,
      }),
    });
  }
}

export class CreateQualifiedPaperDeploymentUseCase {
  public constructor(
    private readonly strategies: GetStrategyDetailUseCase,
    private readonly createDeployment: CreatePaperDeploymentUseCase,
  ) {}

  public async execute(
    strategyId: string,
    createdAt: Date,
  ): Promise<PaperDeployment> {
    const detail = await this.strategies.execute(strategyId);
    if (
      detail.qualification === null ||
      detail.qualification.status !== "qualified_research_champion"
    ) {
      throw new ExecutionNotFoundError(
        "A persisted qualified research champion is required.",
      );
    }
    return this.createDeployment.execute({
      environment: "paper",
      strategyId: detail.strategy.id,
      genomeFingerprint: detail.strategy.genomeFingerprint,
      symbol: detail.strategy.genome.underlying,
      qualificationReference: `qualification:${detail.qualification.id}`,
      qualificationStatus: "qualified_research_champion",
      strategyGenome: detail.strategy.genome,
      createdAt,
    });
  }
}

class TransitionPaperDeploymentUseCase {
  public constructor(
    private readonly deployments: PaperDeploymentRepository,
    private readonly nextStatus: PaperDeploymentStatus,
  ) {}

  public async execute(
    deploymentId: string,
    transitionTime: Date,
  ): Promise<PaperDeployment> {
    const deployment = await this.deployments.findById(deploymentId);
    if (deployment === null)
      throw new ExecutionNotFoundError("Paper deployment not found.");
    return this.deployments.save(
      transitionPaperDeployment(deployment, this.nextStatus, transitionTime),
    );
  }
}

export class ActivatePaperDeploymentUseCase extends TransitionPaperDeploymentUseCase {
  public constructor(deployments: PaperDeploymentRepository) {
    super(deployments, "active");
  }
}

export class PausePaperDeploymentUseCase extends TransitionPaperDeploymentUseCase {
  public constructor(deployments: PaperDeploymentRepository) {
    super(deployments, "paused");
  }
}

export class StopPaperDeploymentUseCase extends TransitionPaperDeploymentUseCase {
  public constructor(deployments: PaperDeploymentRepository) {
    super(deployments, "stopped");
  }
}

export class GetPaperDeploymentUseCase {
  public constructor(private readonly deployments: PaperDeploymentRepository) {}
  public async execute(deploymentId: string): Promise<PaperDeployment> {
    const deployment = await this.deployments.findById(deploymentId);
    if (deployment === null)
      throw new ExecutionNotFoundError("Paper deployment not found.");
    return deployment;
  }
}

export class ListPaperDeploymentsUseCase {
  public constructor(private readonly deployments: PaperDeploymentRepository) {}
  public execute(): Promise<readonly PaperDeployment[]> {
    return this.deployments.list();
  }
}
