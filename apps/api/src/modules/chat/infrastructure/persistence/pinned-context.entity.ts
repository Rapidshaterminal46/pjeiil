// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from "typeorm";

@Entity({ name: "chat_pinned_context" })
@Index("IDX_chat_pinned_context_conversation_created_at", [
  "conversationId",
  "createdAt",
])
export class PinnedContextEntity {
  @PrimaryColumn("uuid")
  public id!: string;

  @Column({ name: "conversation_id", type: "uuid" })
  public conversationId!: string;

  @Column({ type: "varchar", length: 120 })
  public label!: string;

  @Column({ type: "text" })
  public content!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;
}
