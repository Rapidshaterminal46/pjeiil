// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { ChampionQualificationStatus } from "../../../evolution/domain/champion-qualification";
import type { StrategyGenome } from "../../../strategies/domain/strategy-genome";
import type {
  PaperDeploymentEnvironment,
  PaperDeploymentStatus,
} from "../../domain/paper-deployment";

@Entity({ name: "paper_deployments" })
@Index("IDX_paper_deployments_status", ["status"])
@Index("IDX_paper_deployments_strategy", ["strategyId"])
export class PaperDeploymentEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ type: "varchar", length: 10 })
  public environment!: PaperDeploymentEnvironment;
  @Column({ name: "strategy_id", type: "varchar", length: 100 })
  public strategyId!: string;
  @Column({ name: "genome_fingerprint", type: "char", length: 64 })
  public genomeFingerprint!: string;
  @Column({ type: "varchar", length: 10 }) public symbol!: string;
  @Column({ type: "varchar", length: 30 })
  public status!: PaperDeploymentStatus;
  @Column({ name: "qualification_reference", type: "varchar", length: 200 })
  public qualificationReference!: string;
  @Column({ name: "qualification_status", type: "varchar", length: 40 })
  public qualificationStatus!: ChampionQualificationStatus;
  @Column({ name: "strategy_genome", type: "jsonb" })
  public strategyGenome!: StrategyGenome;
  @Column({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;
  @Column({ name: "activated_at", type: "timestamptz", nullable: true })
  public activatedAt!: Date | null;
  @Column({ name: "stopped_at", type: "timestamptz", nullable: true })
  public stoppedAt!: Date | null;
}
