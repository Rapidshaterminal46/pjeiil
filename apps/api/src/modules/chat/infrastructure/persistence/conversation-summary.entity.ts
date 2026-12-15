// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from "typeorm";
import type { ConversationMemorySummary } from "../../domain/chat-model";

@Entity({ name: "chat_conversation_summaries" })
@Index(
  "UQ_chat_summaries_conversation_through_sequence",
  ["conversationId", "throughMessageSequence"],
  { unique: true },
)
@Index(
  "UQ_chat_summaries_conversation_version",
  ["conversationId", "version"],
  {
    unique: true,
  },
)
export class ConversationSummaryEntity {
  @PrimaryColumn("uuid")
  public id!: string;

  @Column({ name: "conversation_id", type: "uuid" })
  public conversationId!: string;

  @Column({ name: "through_message_sequence", type: "integer" })
  public throughMessageSequence!: number;

  @Column({ type: "jsonb" })
  public content!: ConversationMemorySummary;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;

  @Column({ type: "integer" })
  public version!: number;
}
