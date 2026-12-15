// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { BrokerOrderReceiptStatus } from "../../domain/paper-broker";

@Entity({ name: "paper_order_status_events" })
@Index("IDX_paper_order_events_order_observed", ["orderAuditId", "observedAt"])
export class OrderStatusEventEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "order_audit_id", type: "uuid" })
  public orderAuditId!: string;
  @Column({ name: "broker_order_id", type: "varchar", length: 200 })
  public brokerOrderId!: string;
  @Column({ type: "varchar", length: 20 })
  public status!: BrokerOrderReceiptStatus;
  @Column({ name: "observed_at", type: "timestamptz" })
  public observedAt!: Date;
  @Column({ name: "request_id", type: "varchar", length: 200, nullable: true })
  public requestId!: string | null;
}
