// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type {
  ExperimentConfiguration,
  ExperimentStatus,
} from "../../domain/experiment";

@Entity({ name: "research_experiments" })
@Index("IDX_research_experiments_status", ["status"])
@Index("IDX_research_experiments_symbol", ["symbol"])
export class ExperimentEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ type: "varchar", length: 160 }) public name!: string;
  @Column({ type: "text", nullable: true }) public description!: string | null;
  @Column({ type: "varchar", length: 10 }) public symbol!: string;
  @Column({ type: "varchar", length: 20 }) public status!: ExperimentStatus;
  @Column({ type: "jsonb" }) public configuration!: ExperimentConfiguration;
  @Column({ name: "configuration_version", type: "integer" })
  public configurationVersion!: number;
  @Column({ name: "created_at", type: "timestamptz" }) public createdAt!: Date;
  @Column({ name: "updated_at", type: "timestamptz" }) public updatedAt!: Date;
  @Column({ name: "latest_run_id", type: "uuid", nullable: true })
  public latestRunId!: string | null;
}
