import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreatePaperExecution1760000002000 implements MigrationInterface {
  public readonly name = "CreatePaperExecution1760000002000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "paper_deployments" (
        "id" uuid NOT NULL,
        "environment" varchar(10) NOT NULL,
        "strategy_id" varchar(100) NOT NULL,
        "genome_fingerprint" char(64) NOT NULL,
        "symbol" varchar(10) NOT NULL,
        "status" varchar(30) NOT NULL,
        "qualification_reference" varchar(200) NOT NULL,
        "qualification_status" varchar(40) NOT NULL,
        "strategy_genome" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL,
        "activated_at" timestamptz,
        "stopped_at" timestamptz,
        CONSTRAINT "PK_paper_deployments" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_paper_deployments_environment" CHECK ("environment" = 'paper'),
        CONSTRAINT "CHK_paper_deployments_status" CHECK ("status" IN ('draft','awaiting_approval','ready','active','paused','stopped','failed')),
        CONSTRAINT "CHK_paper_deployments_qualification" CHECK ("qualification_status" = 'qualified_research_champion')
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_deployments_status" ON "paper_deployments" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_deployments_strategy" ON "paper_deployments" ("strategy_id")`,
    );
    await queryRunner.query(`
      CREATE TABLE "paper_decision_audits" (
        "id" uuid NOT NULL,
        "deployment_id" uuid NOT NULL,
        "decision_fingerprint" char(64) NOT NULL,
        "market_timestamp" timestamptz NOT NULL,
        "action" varchar(20) NOT NULL,
        "reference_price" double precision NOT NULL,
        "signal_evidence" jsonb NOT NULL,
        "order_intent_fingerprint" char(64),
        "outcome" varchar(30) NOT NULL,
        "created_at" timestamptz NOT NULL,
        CONSTRAINT "PK_paper_decision_audits" PRIMARY KEY ("id"),
        CONSTRAINT "FK_paper_decisions_deployment" FOREIGN KEY ("deployment_id") REFERENCES "paper_deployments"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_paper_decisions_action" CHECK ("action" IN ('enter_long','exit_long','hold'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_decisions_deployment_time" ON "paper_decision_audits" ("deployment_id", "market_timestamp")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_decisions_fingerprint" ON "paper_decision_audits" ("decision_fingerprint")`,
    );
    await queryRunner.query(`
      CREATE TABLE "paper_order_audits" (
        "id" uuid NOT NULL,
        "deployment_id" uuid NOT NULL,
        "decision_fingerprint" char(64) NOT NULL,
        "order_intent_fingerprint" char(64) NOT NULL,
        "side" varchar(10) NOT NULL,
        "symbol" varchar(10) NOT NULL,
        "quantity" integer NOT NULL,
        "order_type" varchar(10) NOT NULL,
        "risk_status" varchar(10),
        "risk_checks" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "risk_violations" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "approval_reference" varchar(200),
        "broker_receipt_reference" varchar(200),
        "broker_receipt_status" varchar(20),
        "outcome" varchar(30) NOT NULL,
        "created_at" timestamptz NOT NULL,
        CONSTRAINT "PK_paper_order_audits" PRIMARY KEY ("id"),
        CONSTRAINT "FK_paper_orders_deployment" FOREIGN KEY ("deployment_id") REFERENCES "paper_deployments"("id") ON DELETE CASCADE,
        CONSTRAINT "CHK_paper_orders_side" CHECK ("side" IN ('buy','sell')),
        CONSTRAINT "CHK_paper_orders_type" CHECK ("order_type" IN ('market','limit'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_orders_deployment_time" ON "paper_order_audits" ("deployment_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_orders_fingerprint" ON "paper_order_audits" ("order_intent_fingerprint")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "paper_order_audits"`);
    await queryRunner.query(`DROP TABLE "paper_decision_audits"`);
    await queryRunner.query(`DROP TABLE "paper_deployments"`);
  }
}
