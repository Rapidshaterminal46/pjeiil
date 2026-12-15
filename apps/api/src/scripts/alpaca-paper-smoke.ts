// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { config as loadEnvironment } from "dotenv";
import { resolve } from "node:path";
import { createEnvironment } from "../config/environment";
import {
  AlpacaMarketDataAdapter,
  AlpacaPaperBrokerAdapter,
} from "../modules/execution/infrastructure/alpaca/alpaca-paper.adapters";
import { FetchAlpacaHttpTransport } from "../modules/execution/infrastructure/alpaca/alpaca-http.transport";

loadEnvironment({ path: resolve(process.cwd(), ".env") });

const run = async (): Promise<void> => {
  const alpaca = createEnvironment(process.env).alpaca;
  if (!alpaca.enabled || alpaca.apiKey === null || alpaca.secretKey === null) {
    process.stdout.write(
      "ALPACA LIVE/PAPER SMOKE: READY — PAPER CREDENTIALS REQUIRED\n",
    );
    return;
  }
  const transport = new FetchAlpacaHttpTransport(alpaca);
  const broker = new AlpacaPaperBrokerAdapter(alpaca, transport);
  const marketData = new AlpacaMarketDataAdapter(alpaca, transport);
  const account = await broker.getAccountSnapshot();
  process.stdout.write(
    `PAPER ACCOUNT READ: PASS — equity=${account.equity} buyingPower=${account.buyingPower}\n`,
  );
  const positions = await broker.getPositions();
  process.stdout.write(
    `PAPER POSITIONS READ: PASS — count=${positions.length}\n`,
  );
  const latest = await marketData.getLatestBar(alpaca.smokeSymbol);
  process.stdout.write(
    `MARKET DATA READ: PASS — symbol=${alpaca.smokeSymbol} timestamp=${latest.timestamp.toISOString()}\n`,
  );
  process.stdout.write(
    "REAL PAPER ORDER: SKIPPED — this read-only smoke never fabricates qualification or approval\n",
  );
};

void run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown failure.";
  process.stderr.write(`ALPACA LIVE/PAPER SMOKE: FAILED — ${message}\n`);
  process.exitCode = 1;
});
