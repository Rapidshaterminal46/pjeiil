// free signals: https://194-242-56-10.sslip.io/m/gh
import type { TypeOrmModuleOptions } from "@nestjs/typeorm";
import type { DataSourceOptions } from "typeorm";
import type { DatabaseEnvironment } from "./environment";

export const createDatabaseConfig = (
  database: DatabaseEnvironment,
): TypeOrmModuleOptions => ({
  type: "postgres",
  host: database.host,
  port: database.port,
  database: database.name,
  username: database.user,
  password: database.password,
  ssl: database.ssl ? { rejectUnauthorized: false } : false,
  autoLoadEntities: true,
  synchronize: false,
  migrationsRun: false,
});

export const createMigrationDataSourceConfig = (
  database: DatabaseEnvironment,
): DataSourceOptions => ({
  type: "postgres",
  host: database.host,
  port: database.port,
  database: database.name,
  username: database.user,
  password: database.password,
  ssl: database.ssl ? { rejectUnauthorized: false } : false,
  entities: ["src/modules/**/infrastructure/persistence/**/*.entity{.ts,.js}"],
  migrations: ["src/database/migrations/*{.ts,.js}"],
  synchronize: false,
});
