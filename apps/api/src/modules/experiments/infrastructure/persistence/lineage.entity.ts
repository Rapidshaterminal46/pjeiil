// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { CrossoverEvent } from "../../../evolution/domain/genome-crossover";
import type { MutationEvent } from "../../../evolution/domain/genome-mutation";

@Entity({ name: "research_strategy_lineage" })
@Index("IDX_research_lineage_child", ["childStrategyId"])
@Index("IDX_research_lineage_parent_a", ["parentAId"])
@Index("IDX_research_lineage_parent_b", ["parentBId"])
export class LineageEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "run_id", type: "uuid" }) public runId!: string;
  @Column({ name: "child_strategy_id", type: "uuid" })
  public childStrategyId!: string;
  @Column({ name: "parent_a_id", type: "uuid", nullable: true })
  public parentAId!: string | null;
  @Column({ name: "parent_b_id", type: "uuid", nullable: true })
  public parentBId!: string | null;
  @Column({ type: "jsonb", nullable: true })
  public crossover!: CrossoverEvent | null;
  @Column({ type: "jsonb" }) public mutations!: readonly MutationEvent[];
  @Column({ name: "origin_generation", type: "integer", nullable: true })
  public originGeneration!: number | null;
  @Column({ name: "target_generation", type: "integer" })
  public targetGeneration!: number;
}
