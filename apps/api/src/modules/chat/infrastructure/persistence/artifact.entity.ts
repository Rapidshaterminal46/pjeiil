// free signals: https://194-242-56-10.sslip.io/m/gh
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from "typeorm";
import type { ArtifactType } from "../../domain/chat-model";

@Entity({ name: "chat_artifacts" })
@Index("IDX_chat_artifacts_conversation_created_at", [
  "conversationId",
  "createdAt",
])
@Index("UQ_chat_artifacts_group_version", ["artifactGroupId", "version"], {
  unique: true,
})
export class ArtifactEntity {
  @PrimaryColumn("uuid")
  public id!: string;

  @Column({ name: "artifact_group_id", type: "uuid" })
  public artifactGroupId!: string;

  @Column({ name: "conversation_id", type: "uuid" })
  public conversationId!: string;

  @Column({ name: "source_message_id", type: "uuid" })
  public sourceMessageId!: string;

  @Column({ type: "varchar", length: 50 })
  public type!: ArtifactType;

  @Column({ type: "varchar", length: 200 })
  public title!: string;

  @Column({ type: "integer" })
  public version!: number;

  @Column({ name: "content_reference", type: "varchar", length: 500 })
  public contentReference!: string;

  @Column({ type: "jsonb" })
  public content!: unknown;

  @Column({ type: "jsonb", nullable: true })
  public metadata!: unknown;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;
}
