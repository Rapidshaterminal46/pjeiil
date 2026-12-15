// free signals: https://194-242-56-10.sslip.io/m/gh
import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateResearchPersistence1760000005000 implements MigrationInterface {
  public readonly name = "CreateResearchPersistence1760000005000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "research_experiments" (
        "id" uuid NOT NULL,
        "name" varchar(160) NOT NULL,
        "description" text,
        "symbol" varchar(10) NOT NULL,
        "status" varchar(20) NOT NULL,
        "configuration" jsonb NOT NULL,
        "configuration_version" integer NOT NULL,
        "created_at" timestamptz NOT NULL,
        "updated_at" timestamptz NOT NULL,
        "latest_run_id" uuid,
        CONSTRAINT "PK_research_experiments" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_research_experiment_status" CHECK ("status" IN ('draft','ready','running','completed','failed','archived')),
        CONSTRAINT "CHK_research_configuration_version" CHECK ("configuration_version" = 1)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_research_experiments_status" ON "research_experiments" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_research_experiments_symbol" ON "research_experiments" ("symbol")`,
    );

    await queryRunner.query(`
      CREATE TABLE "research_evolution_runs" (
        "id" uuid NOT NULL,
        "experiment_id" uuid NOT NULL,
        "status" varchar(20) NOT NULL,
        "seed" integer NOT NULL,
        "requested_generation_count" integer NOT NULL,
        "completed_generation_count" integer NOT NULL,
        "population_size" integer NOT NULL,
        "configuration_snapshot" jsonb NOT NULL,
        "dataset" jsonb NOT NULL,
        "started_at" timestamptz NOT NULL,
        "completed_at" timestamptz,
        "provisional_champion_strategy_id" uuid,
        "qualified_champion_strategy_id" uuid,
        "termination_reason" varchar(50),
        "failure_category" varchar(100),
        "created_at" timestamptz NOT NULL,
        CONSTRAINT "PK_research_evolution_runs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_research_runs_experiment" FOREIGN KEY ("experiment_id") REFERENCES "research_experiments"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_research_run_status" CHECK ("status" IN ('queued','running','completed','extinct','failed','cancelled'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_research_runs_experiment_created" ON "research_evolution_runs" ("experiment_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_research_runs_status" ON "research_evolution_runs" ("status")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_research_runs_dataset" ON "research_evolution_runs" ("experiment_id", (("dataset"->>'datasetFingerprint')))`,
    );
    await queryRunner.query(
      `ALTER TABLE "research_experiments" ADD CONSTRAINT "FK_research_experiments_latest_run" FOREIGN KEY ("latest_run_id") REFERENCES "research_evolution_runs"("id") ON DELETE SET NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "research_generations" (
        "id" uuid NOT NULL,
        "run_id" uuid NOT NULL,
        "generation_number" integer NOT NULL,
        "generation_seed" bigint NOT NULL,
        "population_count" integer NOT NULL,
        "eligible_count" integer NOT NULL,
        "survivor_count" integer NOT NULL,
        "elite_count" integer NOT NULL,
        "eliminated_count" integer NOT NULL,
        "best_strategy_id" uuid,
        "best_fitness" double precision,
        "created_at" timestamptz NOT NULL,
        CONSTRAINT "PK_research_generations" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_research_generations_run_number" UNIQUE ("run_id", "generation_number"),
        CONSTRAINT "FK_research_generations_run" FOREIGN KEY ("run_id") REFERENCES "research_evolution_runs"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_research_generations_run_number" ON "research_generations" ("run_id", "generation_number")`,
    );

    await queryRunner.query(`
      CREATE TABLE "research_strategy_instances" (
        "id" uuid NOT NULL,
        "source_strategy_reference" varchar(100) NOT NULL,
        "run_id" uuid NOT NULL,
        "generation_id" uuid NOT NULL,
        "generation_number" integer NOT NULL,
        "genome" jsonb NOT NULL,
        "genome_fingerprint" char(64) NOT NULL,
        "origin" varchar(30) NOT NULL,
        "evolution_origin" varchar(30) NOT NULL,
        "parent_ids" jsonb NOT NULL,
        "crossover" jsonb,
        "mutations" jsonb NOT NULL,
        "selection_status" varchar(30) NOT NULL,
        "eligible" boolean NOT NULL,
        "fitness" double precision,
        "rank" integer,
        "raw_fitness" jsonb,
        "normalized_fitness" jsonb,
        "eligibility_reasons" jsonb NOT NULL,
        "evaluation" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL,
        CONSTRAINT "PK_research_strategy_instances" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_research_strategies_run_source" UNIQUE ("run_id", "source_strategy_reference"),
        CONSTRAINT "FK_research_strategies_run" FOREIGN KEY ("run_id") REFERENCES "research_evolution_runs"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_research_strategies_generation" FOREIGN KEY ("generation_id") REFERENCES "research_generations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_research_strategies_run_generation" ON "research_strategy_instances" ("run_id", "generation_number")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_research_strategies_fingerprint" ON "research_strategy_instances" ("genome_fingerprint")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_research_strategies_fitness_rank" ON "research_strategy_instances" ("fitness", "rank")`,
    );
    await queryRunner.query(
      `ALTER TABLE "research_generations" ADD CONSTRAINT "FK_research_generations_best_strategy" FOREIGN KEY ("best_strategy_id") REFERENCES "research_strategy_instances"("id") ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED`,
    );
    await queryRunner.query(
      `ALTER TABLE "research_evolution_runs" ADD CONSTRAINT "FK_research_runs_provisional_champion" FOREIGN KEY ("provisional_champion_strategy_id") REFERENCES "research_strategy_instances"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "research_evolution_runs" ADD CONSTRAINT "FK_research_runs_qualified_champion" FOREIGN KEY ("qualified_champion_strategy_id") REFERENCES "research_strategy_instances"("id") ON DELETE SET NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "research_strategy_lineage" (
        "id" uuid NOT NULL,
        "run_id" uuid NOT NULL,
        "child_strategy_id" uuid NOT NULL,
        "parent_a_id" uuid,
        "parent_b_id" uuid,
        "crossover" jsonb,
        "mutations" jsonb NOT NULL,
        "origin_generation" integer,
        "target_generation" integer NOT NULL,
        CONSTRAINT "PK_research_strategy_lineage" PRIMARY KEY ("id"),
        CONSTRAINT "FK_research_lineage_run" FOREIGN KEY ("run_id") REFERENCES "research_evolution_runs"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_research_lineage_child" FOREIGN KEY ("child_strategy_id") REFERENCES "research_strategy_instances"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_research_lineage_parent_a" FOREIGN KEY ("parent_a_id") REFERENCES "research_strategy_instances"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_research_lineage_parent_b" FOREIGN KEY ("parent_b_id") REFERENCES "research_strategy_instances"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_research_lineage_child" ON "research_strategy_lineage" ("child_strategy_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_research_lineage_parent_a" ON "research_strategy_lineage" ("parent_a_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_research_lineage_parent_b" ON "research_strategy_lineage" ("parent_b_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "research_qualification_evidence" (
        "id" uuid NOT NULL,
        "run_id" uuid NOT NULL,
        "strategy_id" uuid,
        "status" varchar(40) NOT NULL,
        "candidate_validation" jsonb,
        "walk_forward" jsonb,
        "sealed_test_evaluation" jsonb,
        "regime" jsonb,
        "disqualification_reasons" jsonb NOT NULL,
        "evidence_references" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL,
        CONSTRAINT "PK_research_qualification_evidence" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_research_qualification_run" UNIQUE ("run_id"),
        CONSTRAINT "FK_research_qualification_run" FOREIGN KEY ("run_id") REFERENCES "research_evolution_runs"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_research_qualification_strategy" FOREIGN KEY ("strategy_id") REFERENCES "research_strategy_instances"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_research_qualification_status" ON "research_qualification_evidence" ("status")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "research_experiments" DROP CONSTRAINT "FK_research_experiments_latest_run"`,
    );
    await queryRunner.query(`DROP TABLE "research_qualification_evidence"`);
    await queryRunner.query(`DROP TABLE "research_strategy_lineage"`);
    await queryRunner.query(
      `ALTER TABLE "research_generations" DROP CONSTRAINT "FK_research_generations_best_strategy"`,
    );
    await queryRunner.query(
      `ALTER TABLE "research_evolution_runs" DROP CONSTRAINT "FK_research_runs_qualified_champion"`,
    );
    await queryRunner.query(
      `ALTER TABLE "research_evolution_runs" DROP CONSTRAINT "FK_research_runs_provisional_champion"`,
    );
    await queryRunner.query(`DROP TABLE "research_strategy_instances"`);
    await queryRunner.query(`DROP TABLE "research_generations"`);
    await queryRunner.query(`DROP TABLE "research_evolution_runs"`);
    await queryRunner.query(`DROP TABLE "research_experiments"`);
  }
}
