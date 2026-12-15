// free signals: https://194-242-56-10.sslip.io/m/gh
import type {
  IntelligenceProvider,
  IntelligenceProviderResult,
} from "../domain/intelligence-provider";

const disabled = (): IntelligenceProviderResult => ({
  status: "failure",
  failure: {
    code: "disabled",
    message: "The intelligence provider is disabled.",
  },
});

export class DisabledIntelligenceProvider implements IntelligenceProvider {
  public proposeHypotheses(): Promise<IntelligenceProviderResult> {
    return Promise.resolve(disabled());
  }

  public proposeMutation(): Promise<IntelligenceProviderResult> {
    return Promise.resolve(disabled());
  }

  public explainResearchEvidence(): Promise<IntelligenceProviderResult> {
    return Promise.resolve(disabled());
  }
}
