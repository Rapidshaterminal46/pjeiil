import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddResearchRunPhase1787441400000 implements MigrationInterface {
  public readonly name = "AddResearchRunPhase1787441400000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "research_evolution_runs"
      ADD COLUMN "phase" varchar(40)
    `);

    await queryRunner.query(`
      UPDATE "research_evolution_runs"
      SET "phase" =
        CASE
          WHEN "status" IN (
            'completed',
            'extinct',
            'failed',
            'cancelled'
          )
          THEN 'finished'
          ELSE 'preparing'
        END
    `);

    await queryRunner.query(`
      ALTER TABLE "research_evolution_runs"
      ALTER COLUMN "phase"
      SET NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "research_evolution_runs"
      DROP COLUMN "phase"
    `);
  }
}
