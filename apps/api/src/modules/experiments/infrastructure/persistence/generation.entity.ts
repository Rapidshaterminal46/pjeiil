import { Column, Entity, Index, PrimaryColumn, Unique } from "typeorm";

@Entity({ name: "research_generations" })
@Unique("UQ_research_generations_run_number", ["runId", "generationNumber"])
@Index("IDX_research_generations_run_number", ["runId", "generationNumber"])
export class GenerationEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "run_id", type: "uuid" }) public runId!: string;
  @Column({ name: "generation_number", type: "integer" })
  public generationNumber!: number;
  @Column({ name: "generation_seed", type: "bigint" })
  public generationSeed!: string;
  @Column({ name: "population_count", type: "integer" })
  public populationCount!: number;
  @Column({ name: "eligible_count", type: "integer" })
  public eligibleCount!: number;
  @Column({ name: "survivor_count", type: "integer" })
  public survivorCount!: number;
  @Column({ name: "elite_count", type: "integer" }) public eliteCount!: number;
  @Column({ name: "eliminated_count", type: "integer" })
  public eliminatedCount!: number;
  @Column({ name: "best_strategy_id", type: "uuid", nullable: true })
  public bestStrategyId!: string | null;
  @Column({ name: "best_fitness", type: "double precision", nullable: true })
  public bestFitness!: number | null;
  @Column({ name: "created_at", type: "timestamptz" }) public createdAt!: Date;
}
