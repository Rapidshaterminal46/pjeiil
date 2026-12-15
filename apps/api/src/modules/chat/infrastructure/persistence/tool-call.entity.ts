// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { ToolCallStatus } from "../../domain/chat-model";

@Entity({ name: "chat_tool_calls" })
@Index("IDX_chat_tool_calls_conversation_started_at", [
  "conversationId",
  "startedAt",
])
export class ToolCallEntity {
  @PrimaryColumn("uuid")
  public id!: string;

  @Column({ name: "conversation_id", type: "uuid" })
  public conversationId!: string;

  @Column({ name: "assistant_message_id", type: "uuid", nullable: true })
  public assistantMessageId!: string | null;

  @Column({ name: "tool_name", type: "varchar", length: 100 })
  public toolName!: string;

  @Column({ type: "jsonb" })
  public arguments!: unknown;

  @Column({
    name: "result_reference",
    type: "varchar",
    length: 500,
    nullable: true,
  })
  public resultReference!: string | null;

  @Column({ name: "compact_result_snapshot", type: "jsonb", nullable: true })
  public compactResultSnapshot!: unknown;

  @Column({ type: "varchar", length: 20 })
  public status!: ToolCallStatus;

  @Column({ name: "error_code", type: "varchar", length: 100, nullable: true })
  public errorCode!: string | null;

  @Column({ name: "started_at", type: "timestamptz" })
  public startedAt!: Date;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  public completedAt!: Date | null;
}
