// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddPaperOrderStatusEvents1760000004000 implements MigrationInterface {
  public readonly name = "AddPaperOrderStatusEvents1760000004000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "paper_order_status_events" (
        "id" uuid NOT NULL,
        "order_audit_id" uuid NOT NULL,
        "broker_order_id" varchar(200) NOT NULL,
        "status" varchar(20) NOT NULL,
        "observed_at" timestamptz NOT NULL,
        "request_id" varchar(200),
        CONSTRAINT "PK_paper_order_status_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_paper_order_events_order" FOREIGN KEY ("order_audit_id")
          REFERENCES "paper_order_audits"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_order_events_order_observed" ON "paper_order_status_events" ("order_audit_id", "observed_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "IDX_paper_order_events_order_observed"`,
    );
    await queryRunner.query(`DROP TABLE "paper_order_status_events"`);
  }
}
