import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { HistoricalEvaluationResult } from "../../../evaluation/domain/historical-evaluation";
import type { CandidateValidationResult } from "../../../evolution/domain/candidate-validation";
import type { ChampionQualificationStatus } from "../../../evolution/domain/champion-qualification";
import type { RegimeRobustnessResult } from "../../../evolution/domain/regime-robustness";
import type { WalkForwardValidationResult } from "../../../evolution/domain/walk-forward-validation";

@Entity({ name: "research_qualification_evidence" })
@Index("IDX_research_qualification_run", ["runId"], { unique: true })
@Index("IDX_research_qualification_status", ["status"])
export class QualificationEvidenceEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "run_id", type: "uuid" }) public runId!: string;
  @Column({ name: "strategy_id", type: "uuid", nullable: true })
  public strategyId!: string | null;
  @Column({ type: "varchar", length: 40 })
  public status!: ChampionQualificationStatus;
  @Column({ name: "candidate_validation", type: "jsonb", nullable: true })
  public candidateValidation!: CandidateValidationResult | null;
  @Column({ name: "walk_forward", type: "jsonb", nullable: true })
  public walkForward!: WalkForwardValidationResult | null;
  @Column({ name: "sealed_test_evaluation", type: "jsonb", nullable: true })
  public sealedTestEvaluation!: HistoricalEvaluationResult | null;
  @Column({ type: "jsonb", nullable: true })
  public regime!: RegimeRobustnessResult | null;
  @Column({ name: "disqualification_reasons", type: "jsonb" })
  public disqualificationReasons!: readonly string[];
  @Column({ name: "evidence_references", type: "jsonb" })
  public evidenceReferences!: readonly string[];
  @Column({ name: "created_at", type: "timestamptz" }) public createdAt!: Date;
}
