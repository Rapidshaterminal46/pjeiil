// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from "typeorm";
import type { ConversationMessageRole } from "../../domain/chat-model";

@Entity({ name: "chat_messages" })
@Index(
  "UQ_chat_messages_conversation_sequence",
  ["conversationId", "sequence"],
  { unique: true },
)
@Index("IDX_chat_messages_conversation_created_at", [
  "conversationId",
  "createdAt",
])
export class MessageEntity {
  @PrimaryColumn("uuid")
  public id!: string;

  @Column({ name: "conversation_id", type: "uuid" })
  public conversationId!: string;

  @Column({ type: "integer" })
  public sequence!: number;

  @Column({ type: "varchar", length: 20 })
  public role!: ConversationMessageRole;

  @Column({ type: "text" })
  public content!: string;

  @Column({ type: "jsonb", nullable: true })
  public metadata!: unknown;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;
}
