import type { AppEnvironment } from "./environment";

export interface AppConfig {
  readonly nodeEnvironment: AppEnvironment["nodeEnvironment"];
  readonly port: number;
  readonly corsOrigins: readonly string[];
  readonly intelligence: AppEnvironment["intelligence"];
}

export const createAppConfig = (environment: AppEnvironment): AppConfig => ({
  nodeEnvironment: environment.nodeEnvironment,
  port: environment.port,
  corsOrigins: environment.corsOrigins,
  intelligence: environment.intelligence,
});
