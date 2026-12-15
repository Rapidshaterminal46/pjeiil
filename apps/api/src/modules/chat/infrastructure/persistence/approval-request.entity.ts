import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from "typeorm";
import type {
  ApprovalActionType,
  ApprovalRequestStatus,
  ApprovalToolName,
} from "../../domain/approval-request";

@Entity({ name: "chat_approval_requests" })
@Index("IDX_chat_approvals_conversation_created_at", [
  "conversationId",
  "createdAt",
])
@Index("IDX_chat_approvals_status_created_at", ["status", "createdAt"])
export class ApprovalRequestEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "conversation_id", type: "uuid" })
  public conversationId!: string;
  @Column({ name: "source_message_id", type: "uuid", nullable: true })
  public sourceMessageId!: string | null;
  @Column({ name: "tool_call_id", type: "uuid", nullable: true })
  public toolCallId!: string | null;
  @Column({ name: "action_type", type: "varchar", length: 30 })
  public actionType!: ApprovalActionType;
  @Column({ name: "tool_name", type: "varchar", length: 100 })
  public toolName!: ApprovalToolName;
  @Column({ name: "validated_arguments", type: "jsonb" })
  public validatedArguments!: unknown;
  @Column({ name: "human_readable_summary", type: "varchar", length: 500 })
  public humanReadableSummary!: string;
  @Column({ type: "varchar", length: 20 })
  public status!: ApprovalRequestStatus;
  @Column({ name: "requested_by_agent", type: "boolean" })
  public requestedByAgent!: boolean;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;
  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  public resolvedAt!: Date | null;
  @Column({
    name: "resolution_message",
    type: "varchar",
    length: 500,
    nullable: true,
  })
  public resolutionMessage!: string | null;
  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  public expiresAt!: Date | null;
}
