// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { config } from "dotenv";
import { resolve } from "node:path";
import { DataSource } from "typeorm";
import { createMigrationDataSourceConfig } from "../config/database.config";
import { createEnvironment } from "../config/environment";

config({ path: resolve(process.cwd(), ".env") });

export const appDataSource = new DataSource(
  createMigrationDataSourceConfig(createEnvironment(process.env).database),
);
