// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateChatPersistence1760000000000 implements MigrationInterface {
  public readonly name = "CreateChatPersistence1760000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "chat_conversations" (
        "id" uuid NOT NULL,
        "title" varchar(120) NOT NULL,
        "active_experiment_reference" varchar(200),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "archived_at" timestamptz,
        "latest_message_sequence" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_chat_conversations" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_chat_conversations_latest_sequence" CHECK ("latest_message_sequence" >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_chat_conversations_updated_at"
      ON "chat_conversations" ("updated_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "chat_messages" (
        "id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "sequence" integer NOT NULL,
        "role" varchar(20) NOT NULL,
        "content" text NOT NULL,
        "metadata" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_chat_messages" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_chat_messages_conversation_sequence" UNIQUE ("conversation_id", "sequence"),
        CONSTRAINT "CHK_chat_messages_sequence" CHECK ("sequence" > 0),
        CONSTRAINT "CHK_chat_messages_role" CHECK ("role" IN ('user', 'assistant', 'system')),
        CONSTRAINT "FK_chat_messages_conversation" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_chat_messages_conversation_created_at"
      ON "chat_messages" ("conversation_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "chat_conversation_summaries" (
        "id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "through_message_sequence" integer NOT NULL,
        "content" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "version" integer NOT NULL,
        CONSTRAINT "PK_chat_conversation_summaries" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_chat_summaries_conversation_through_sequence" UNIQUE ("conversation_id", "through_message_sequence"),
        CONSTRAINT "UQ_chat_summaries_conversation_version" UNIQUE ("conversation_id", "version"),
        CONSTRAINT "CHK_chat_summaries_coverage" CHECK ("through_message_sequence" > 0),
        CONSTRAINT "CHK_chat_summaries_version" CHECK ("version" > 0),
        CONSTRAINT "FK_chat_summaries_conversation" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "chat_pinned_context" (
        "id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "label" varchar(120) NOT NULL,
        "content" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_chat_pinned_context" PRIMARY KEY ("id"),
        CONSTRAINT "FK_chat_pinned_context_conversation" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_chat_pinned_context_conversation_created_at"
      ON "chat_pinned_context" ("conversation_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "chat_tool_calls" (
        "id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "assistant_message_id" uuid,
        "tool_name" varchar(100) NOT NULL,
        "arguments" jsonb NOT NULL,
        "result_reference" varchar(500),
        "compact_result_snapshot" jsonb,
        "status" varchar(20) NOT NULL,
        "error_code" varchar(100),
        "started_at" timestamptz NOT NULL,
        "completed_at" timestamptz,
        CONSTRAINT "PK_chat_tool_calls" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_chat_tool_calls_status" CHECK ("status" IN ('requested', 'running', 'completed', 'failed', 'cancelled')),
        CONSTRAINT "FK_chat_tool_calls_conversation" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_chat_tool_calls_assistant_message" FOREIGN KEY ("assistant_message_id") REFERENCES "chat_messages"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_chat_tool_calls_conversation_started_at"
      ON "chat_tool_calls" ("conversation_id", "started_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "chat_artifacts" (
        "id" uuid NOT NULL,
        "conversation_id" uuid NOT NULL,
        "source_message_id" uuid NOT NULL,
        "type" varchar(50) NOT NULL,
        "title" varchar(200) NOT NULL,
        "version" integer NOT NULL,
        "content_reference" varchar(500) NOT NULL,
        "metadata" jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_chat_artifacts" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_chat_artifacts_source_type_version" UNIQUE ("source_message_id", "type", "version"),
        CONSTRAINT "CHK_chat_artifacts_type" CHECK ("type" IN ('research_report', 'comparison_report', 'conversation_summary_export')),
        CONSTRAINT "CHK_chat_artifacts_version" CHECK ("version" > 0),
        CONSTRAINT "FK_chat_artifacts_conversation" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_chat_artifacts_source_message" FOREIGN KEY ("source_message_id") REFERENCES "chat_messages"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_chat_artifacts_conversation_created_at"
      ON "chat_artifacts" ("conversation_id", "created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "chat_artifacts"`);
    await queryRunner.query(`DROP TABLE "chat_tool_calls"`);
    await queryRunner.query(`DROP TABLE "chat_pinned_context"`);
    await queryRunner.query(`DROP TABLE "chat_conversation_summaries"`);
    await queryRunner.query(`DROP TABLE "chat_messages"`);
    await queryRunner.query(`DROP TABLE "chat_conversations"`);
  }
}
