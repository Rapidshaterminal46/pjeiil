// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Column, Entity, Index, PrimaryColumn, Unique } from "typeorm";
import type { HistoricalEvaluationResult } from "../../../evaluation/domain/historical-evaluation";
import type { EvolutionStrategyOrigin } from "../../../evolution/domain/evolution-run";
import type {
  FitnessNormalizedMetrics,
  FitnessRawMetrics,
  SelectionStatus,
} from "../../../evolution/domain/fitness-selection";
import type { CrossoverEvent } from "../../../evolution/domain/genome-crossover";
import type { MutationEvent } from "../../../evolution/domain/genome-mutation";
import type { StrategyGenome } from "../../../strategies/domain/strategy-genome";
import type { StrategyCreationOrigin } from "../../domain/research-run";

@Entity({ name: "research_strategy_instances" })
@Unique("UQ_research_strategies_run_source", [
  "runId",
  "sourceStrategyReference",
])
@Index("IDX_research_strategies_run_generation", ["runId", "generationNumber"])
@Index("IDX_research_strategies_fingerprint", ["genomeFingerprint"])
@Index("IDX_research_strategies_fitness_rank", ["fitness", "rank"])
export class StrategyInstanceEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "source_strategy_reference", type: "varchar", length: 100 })
  public sourceStrategyReference!: string;
  @Column({ name: "run_id", type: "uuid" }) public runId!: string;
  @Column({ name: "generation_id", type: "uuid" }) public generationId!: string;
  @Column({ name: "generation_number", type: "integer" })
  public generationNumber!: number;
  @Column({ type: "jsonb" }) public genome!: StrategyGenome;
  @Column({ name: "genome_fingerprint", type: "char", length: 64 })
  public genomeFingerprint!: string;
  @Column({ type: "varchar", length: 30 })
  public origin!: StrategyCreationOrigin;
  @Column({ name: "evolution_origin", type: "varchar", length: 30 })
  public evolutionOrigin!: EvolutionStrategyOrigin;
  @Column({ name: "parent_ids", type: "jsonb" })
  public parentIds!: readonly string[];
  @Column({ type: "jsonb", nullable: true })
  public crossover!: CrossoverEvent | null;
  @Column({ type: "jsonb" }) public mutations!: readonly MutationEvent[];
  @Column({ name: "selection_status", type: "varchar", length: 30 })
  public selectionStatus!: SelectionStatus | "final_candidate";
  @Column({ type: "boolean" }) public eligible!: boolean;
  @Column({ type: "double precision", nullable: true }) public fitness!:
    number | null;
  @Column({ type: "integer", nullable: true }) public rank!: number | null;
  @Column({ name: "raw_fitness", type: "jsonb", nullable: true })
  public rawFitness!: FitnessRawMetrics | null;
  @Column({ name: "normalized_fitness", type: "jsonb", nullable: true })
  public normalizedFitness!: FitnessNormalizedMetrics | null;
  @Column({ name: "eligibility_reasons", type: "jsonb" })
  public eligibilityReasons!: readonly string[];
  @Column({ type: "jsonb" }) public evaluation!: HistoricalEvaluationResult;
  @Column({ name: "created_at", type: "timestamptz" }) public createdAt!: Date;
}
