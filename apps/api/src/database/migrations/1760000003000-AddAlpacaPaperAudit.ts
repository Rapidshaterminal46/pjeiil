// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddAlpacaPaperAudit1760000003000 implements MigrationInterface {
  public readonly name = "AddAlpacaPaperAudit1760000003000";
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" ADD "broker_provider" varchar(30)`,
    );
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" ADD "broker_client_order_id" varchar(128)`,
    );
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" ADD "broker_request_id" varchar(200)`,
    );
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" ADD "broker_error_code" varchar(100)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_paper_orders_broker_reference" ON "paper_order_audits" ("broker_receipt_reference")`,
    );
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_paper_orders_broker_reference"`);
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" DROP COLUMN "broker_error_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" DROP COLUMN "broker_request_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" DROP COLUMN "broker_client_order_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "paper_order_audits" DROP COLUMN "broker_provider"`,
    );
  }
}
