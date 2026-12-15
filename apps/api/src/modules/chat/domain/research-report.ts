// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
export type ResearchReportType =
  | "research_summary"
  | "strategy_comparison"
  | "evolution_run"
  | "champion_validation";

export type ReportEvidenceSection =
  "performance" | "validation" | "regimeRobustness" | "evolution";

export type ReportEvidenceFormat =
  "text" | "integer" | "decimal" | "decimal_percent" | "currency" | "boolean";

export interface StructuredReportEvidenceItem {
  readonly section: ReportEvidenceSection;
  readonly key: string;
  readonly label: string;
  readonly value: string | number | boolean;
  readonly format: ReportEvidenceFormat;
  readonly sourceReference: string;
}

export interface ReportEvidenceItem {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly sourceReference: string;
}

export interface ResearchReportScope {
  readonly underlying?: string;
  readonly experimentReference?: string;
  readonly generationCount?: number;
  readonly evaluationMode?: string;
}

export interface ResearchReportChampion {
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly generation?: number;
  readonly qualificationStatus?: string;
}

export interface ResearchReportNarrative {
  readonly title: string;
  readonly executiveSummary: string;
  readonly risksAndLimitations: readonly string[];
  readonly conclusion: string;
}

export type ReportNarrativeMode = "ai_provider" | "deterministic_fallback";

export interface ResearchReport extends ResearchReportNarrative {
  readonly reportType: ResearchReportType;
  readonly researchScope: ResearchReportScope;
  readonly champion?: ResearchReportChampion;
  readonly performance: readonly ReportEvidenceItem[];
  readonly validation: readonly ReportEvidenceItem[];
  readonly regimeRobustness: readonly ReportEvidenceItem[];
  readonly evolution: readonly ReportEvidenceItem[];
  readonly evidenceReferences: readonly string[];
  readonly narrativeMode: ReportNarrativeMode;
}

export interface GenerateResearchReportInput {
  readonly conversationId: string;
  readonly sourceMessageId: string;
  readonly reportType: ResearchReportType;
  readonly artifactGroupId?: string;
  readonly requestedTitle?: string;
  readonly researchScope: ResearchReportScope;
  readonly champion?: ResearchReportChampion;
  readonly evidence: readonly StructuredReportEvidenceItem[];
}

export interface ResearchReportGenerationResult {
  readonly report: ResearchReport;
  readonly artifactId: string;
  readonly artifactGroupId: string;
  readonly artifactReference: string;
  readonly version: number;
}

export const researchReportDisclaimer =
  "Historical research evidence only; it does not guarantee future performance. Underlying-signal evaluation is not historical options P&L. No live or paper broker execution evidence is implied unless explicitly supplied.";
