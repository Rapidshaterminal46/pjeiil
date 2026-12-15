// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity({ name: "chat_conversations" })
@Index("IDX_chat_conversations_updated_at", ["updatedAt"])
export class ConversationEntity {
  @PrimaryColumn("uuid")
  public id!: string;

  @Column({ type: "varchar", length: 120 })
  public title!: string;

  @Column({
    name: "active_experiment_reference",
    type: "varchar",
    length: 200,
    nullable: true,
  })
  public activeExperimentReference!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  public updatedAt!: Date;

  @Column({ name: "archived_at", type: "timestamptz", nullable: true })
  public archivedAt!: Date | null;

  @Column({ name: "latest_message_sequence", type: "integer", default: 0 })
  public latestMessageSequence!: number;
}
