// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type {
  ResearchReportNarrative,
  ResearchReportScope,
  ResearchReportType,
  ReportEvidenceItem,
} from "../../domain/research-report";

export interface ResearchReportNarrativeInput {
  readonly reportType: ResearchReportType;
  readonly requestedTitle?: string;
  readonly researchScope: ResearchReportScope;
  readonly evidence: readonly ReportEvidenceItem[];
  readonly evidenceReferences: readonly string[];
}

export type ResearchReportNarrativeResult =
  | { readonly status: "success"; readonly narrative: ResearchReportNarrative }
  | {
      readonly status: "failure";
      readonly code: "disabled" | "provider_failure" | "malformed_output";
    };

export interface ResearchReportGenerator {
  generate(
    input: ResearchReportNarrativeInput,
  ): Promise<ResearchReportNarrativeResult>;
}
