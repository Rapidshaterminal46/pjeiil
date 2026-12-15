// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type {
  ResearchReportGenerator,
  ResearchReportNarrativeInput,
  ResearchReportNarrativeResult,
} from "./ports/research-report-generator";

const reportTypeLabel = (
  reportType: ResearchReportNarrativeInput["reportType"],
): string =>
  reportType
    .split("_")
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(" ");

export class DeterministicResearchReportGenerator implements ResearchReportGenerator {
  public generate(
    input: ResearchReportNarrativeInput,
  ): Promise<ResearchReportNarrativeResult> {
    const title =
      input.requestedTitle?.trim() ||
      `SPECIES ${reportTypeLabel(input.reportType)}`;
    return Promise.resolve({
      status: "success",
      narrative: {
        title,
        executiveSummary: `This report organizes ${input.evidence.length} deterministic research evidence item${input.evidence.length === 1 ? "" : "s"}.`,
        risksAndLimitations: [],
        conclusion:
          "The evidence is suitable for research review only and requires the stated validation boundaries to be respected.",
      },
    });
  }
}
