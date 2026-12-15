// free signals: https://194-242-56-10.sslip.io/m/gh
import { createHash } from "node:crypto";
import type { StrategyGenome } from "./strategy-genome";
const canonicalize = (value: unknown): string => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const entries = Object.entries(value).sort(([left], [right]) =>
    left.localeCompare(right),
  );
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalize(item)}`).join(",")}}`;
};
export const calculateGenomeFingerprint = (genome: StrategyGenome): string =>
  createHash("sha256").update(canonicalize(genome)).digest("hex");
