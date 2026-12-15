// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type {
  MutationProposalContext,
  ResearchExplanationContext,
  StrategyHypothesisContext,
} from "../domain/intelligence-contracts";
import type {
  IntelligenceProvider,
  IntelligenceProviderResult,
} from "../domain/intelligence-provider";
import {
  getIntelligenceSystemPrompt,
  type IntelligenceOperation,
} from "./intelligence-prompts";

export type { IntelligenceOperation } from "./intelligence-prompts";

export interface StructuredIntelligenceTransportRequest {
  readonly operation: IntelligenceOperation;
  readonly model: string;
  readonly systemPrompt: string;
  readonly input: unknown;
}

export interface StructuredIntelligenceTransport {
  generateStructured(
    request: StructuredIntelligenceTransportRequest,
  ): Promise<unknown>;
}

export interface StructuredIntelligenceProviderConfig {
  readonly model: string;
}

export class StructuredIntelligenceProvider implements IntelligenceProvider {
  public constructor(
    private readonly transport: StructuredIntelligenceTransport,
    private readonly config: StructuredIntelligenceProviderConfig,
  ) {
    if (config.model.trim() === "") {
      throw new Error("An intelligence model name is required.");
    }
  }

  private async generate(
    operation: IntelligenceOperation,
    input: unknown,
  ): Promise<IntelligenceProviderResult> {
    const output = await this.transport.generateStructured({
      operation,
      model: this.config.model,
      systemPrompt: getIntelligenceSystemPrompt(operation),
      input,
    });
    return { status: "success", output };
  }

  public proposeHypotheses(
    context: StrategyHypothesisContext,
  ): Promise<IntelligenceProviderResult> {
    return this.generate("hypothesis", context);
  }

  public proposeMutation(
    context: MutationProposalContext,
  ): Promise<IntelligenceProviderResult> {
    return this.generate("mutation", context);
  }

  public explainResearchEvidence(
    context: ResearchExplanationContext,
  ): Promise<IntelligenceProviderResult> {
    return this.generate("explanation", context);
  }
}
