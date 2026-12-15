import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { ExperimentConfiguration } from "../../domain/experiment";
import type {
  PersistedEvolutionRunStatus,
  ResearchDatasetMetadata,
  ResearchRunPhase,
  RunTerminationReason,
} from "../../domain/research-run";

@Entity({ name: "research_evolution_runs" })
@Index("IDX_research_runs_experiment_created", ["experimentId", "createdAt"])
@Index("IDX_research_runs_status", ["status"])
export class EvolutionRunEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "experiment_id", type: "uuid" }) public experimentId!: string;
  @Column({ type: "varchar", length: 20 })
  public status!: PersistedEvolutionRunStatus;
  @Column({
    type: "varchar",
    length: 40,
  })
  public phase!: ResearchRunPhase;
  @Column({ type: "integer" }) public seed!: number;
  @Column({ name: "requested_generation_count", type: "integer" })
  public requestedGenerationCount!: number;
  @Column({ name: "completed_generation_count", type: "integer" })
  public completedGenerationCount!: number;
  @Column({ name: "population_size", type: "integer" })
  public populationSize!: number;
  @Column({ name: "configuration_snapshot", type: "jsonb" })
  public configurationSnapshot!: ExperimentConfiguration;
  @Column({ type: "jsonb" }) public dataset!: ResearchDatasetMetadata;
  @Column({ name: "started_at", type: "timestamptz" }) public startedAt!: Date;
  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  public completedAt!: Date | null;
  @Column({
    name: "provisional_champion_strategy_id",
    type: "uuid",
    nullable: true,
  })
  public provisionalChampionStrategyId!: string | null;
  @Column({
    name: "qualified_champion_strategy_id",
    type: "uuid",
    nullable: true,
  })
  public qualifiedChampionStrategyId!: string | null;
  @Column({
    name: "termination_reason",
    type: "varchar",
    length: 50,
    nullable: true,
  })
  public terminationReason!: RunTerminationReason | null;
  @Column({
    name: "failure_category",
    type: "varchar",
    length: 100,
    nullable: true,
  })
  public failureCategory!: string | null;
  @Column({ name: "created_at", type: "timestamptz" }) public createdAt!: Date;
}
