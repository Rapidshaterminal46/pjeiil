// free signals: https://194-242-56-10.sslip.io/m/gh
import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddResearchReportsAndApprovals1760000001000 implements MigrationInterface {
  public readonly name = "AddResearchReportsAndApprovals1760000001000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" ADD "artifact_group_id" uuid`,
    );
    await queryRunner.query(
      `UPDATE "chat_artifacts" SET "artifact_group_id" = "id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" ALTER COLUMN "artifact_group_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" ADD "content" jsonb NOT NULL DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" DROP CONSTRAINT "UQ_chat_artifacts_source_type_version"`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" ADD CONSTRAINT "UQ_chat_artifacts_group_version" UNIQUE ("artifact_group_id", "version")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_artifacts_group_created_at" ON "chat_artifacts" ("artifact_group_id", "created_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE "chat_approval_requests" (
        "id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "source_message_id" uuid,
        "tool_call_id" uuid,
        "action_type" varchar(30) NOT NULL,
        "tool_name" varchar(100) NOT NULL,
        "validated_arguments" jsonb NOT NULL,
        "human_readable_summary" varchar(500) NOT NULL,
        "status" varchar(20) NOT NULL,
        "requested_by_agent" boolean NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "resolved_at" timestamptz,
        "resolution_message" varchar(500),
        "expires_at" timestamptz,
        CONSTRAINT "PK_chat_approval_requests" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_chat_approval_action_type" CHECK ("action_type" IN ('write_domain', 'broker')),
        CONSTRAINT "CHK_chat_approval_status" CHECK ("status" IN ('pending', 'approved', 'rejected', 'expired', 'cancelled')),
        CONSTRAINT "FK_chat_approvals_conversation" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_chat_approvals_source_message" FOREIGN KEY ("source_message_id") REFERENCES "chat_messages"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_chat_approvals_tool_call" FOREIGN KEY ("tool_call_id") REFERENCES "chat_tool_calls"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_approvals_conversation_created_at" ON "chat_approval_requests" ("conversation_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_approvals_status_created_at" ON "chat_approval_requests" ("status", "created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "chat_approval_requests"`);
    await queryRunner.query(`DROP INDEX "IDX_chat_artifacts_group_created_at"`);
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" DROP CONSTRAINT "UQ_chat_artifacts_group_version"`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" ADD CONSTRAINT "UQ_chat_artifacts_source_type_version" UNIQUE ("source_message_id", "type", "version")`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" DROP COLUMN "content"`,
    );
    await queryRunner.query(
      `ALTER TABLE "chat_artifacts" DROP COLUMN "artifact_group_id"`,
    );
  }
}
