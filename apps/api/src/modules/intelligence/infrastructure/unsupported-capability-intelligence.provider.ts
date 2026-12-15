// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { IntelligenceProvider } from "../domain/intelligence-provider";

const unsupported = () =>
  Promise.resolve({
    status: "failure" as const,
    failure: {
      code: "capability_unsupported" as const,
      message:
        "The selected provider endpoint does not advertise native structured output.",
    },
  });

export class UnsupportedCapabilityIntelligenceProvider implements IntelligenceProvider {
  public proposeHypotheses = unsupported;
  public proposeMutation = unsupported;
  public explainResearchEvidence = unsupported;
}
