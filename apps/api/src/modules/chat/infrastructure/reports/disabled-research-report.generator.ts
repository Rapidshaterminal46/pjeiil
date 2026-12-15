// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type {
  ResearchReportGenerator,
  ResearchReportNarrativeResult,
} from "../../application/ports/research-report-generator";

export class DisabledResearchReportGenerator implements ResearchReportGenerator {
  public generate(): Promise<ResearchReportNarrativeResult> {
    return Promise.resolve({ status: "failure", code: "disabled" });
  }
}
