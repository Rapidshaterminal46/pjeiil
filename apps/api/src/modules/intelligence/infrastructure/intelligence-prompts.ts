// free signals: https://194-242-56-10.sslip.io/m/gh
export type IntelligenceOperation =
  | "hypothesis"
  | "mutation"
  | "explanation"
  | "conversation_summary"
  | "research_report";

const commonSafety = [
  "SPECIES quantitative research only; never claim guaranteed profitability.",
  "Return only output compatible with the supplied structured schema.",
  "Do not issue broker orders or instructions.",
  "Do not bypass supplied risk constraints.",
  "Use only supplied evidence and allowed values.",
  "Do not calculate authoritative fitness, alter deterministic metrics, or qualify champions.",
].join(" ");

const operationInstructions: Readonly<Record<IntelligenceOperation, string>> = {
  hypothesis:
    "Propose the requested number of diverse strategy hypotheses. Use only supplied families and option structures. Hypotheses are research metadata, not executable trades.",
  mutation:
    "Propose exactly one bounded numeric gene mutation from the supplied constraints. The local SPECIES domain validator remains authoritative.",
  explanation:
    "Explain relationships in supplied deterministic evidence without recomputing metrics or changing quantitative state. Reference only supplied evidence keys.",
  conversation_summary:
    "Compress only the supplied conversation messages into the requested structured memory summary. Preserve decisions, open questions, and unresolved actions. Do not invent quantitative domain facts and do not include hidden reasoning.",
  research_report:
    "Return one JSON object with exactly four fields: title as a string, executiveSummary as a string, risksAndLimitations as an array of strings, and conclusion as a string. Return no markdown, field labels, or text outside that JSON object. Do not echo reportType, researchScope, evidenceKeys, or evidenceReferences. Organize the supplied compact evidence without restating, calculating, replacing, or inventing metrics. Use no digits, percentages, currency values, or other numeric claims in narrative fields because quantitative evidence is inserted by the application. Include no hidden reasoning.",
};

export const getIntelligenceSystemPrompt = (
  operation: IntelligenceOperation,
): string => `${commonSafety} ${operationInstructions[operation]}`;
