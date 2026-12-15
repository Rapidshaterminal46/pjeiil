// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { z } from "zod";
import type {
  ResearchReportGenerator,
  ResearchReportNarrativeInput,
  ResearchReportNarrativeResult,
} from "../../application/ports/research-report-generator";
import { getIntelligenceSystemPrompt } from "../../../intelligence/infrastructure/intelligence-prompts";
import {
  createStructuredResponseClient,
  type OpenAiStructuredResponseClient,
} from "../../../intelligence/infrastructure/openai-intelligence.provider";
import type { OpenAiCompatibleClientConfig } from "../../../intelligence/infrastructure/openai-compatible-client";

export type OpenAiResearchReportGeneratorConfig = OpenAiCompatibleClientConfig;

const narrativeSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    executiveSummary: z.string().trim().min(1).max(2_000),
    risksAndLimitations: z.array(z.string().trim().min(1).max(500)).max(12),
    conclusion: z.string().trim().min(1).max(2_000),
  })
  .strict();

export class OpenAiResearchReportGenerator implements ResearchReportGenerator {
  private readonly client: OpenAiStructuredResponseClient;

  public constructor(
    private readonly config: OpenAiResearchReportGeneratorConfig,
    client?: OpenAiStructuredResponseClient,
  ) {
    this.client = client ?? createStructuredResponseClient(config);
  }

  public async generate(
    input: ResearchReportNarrativeInput,
  ): Promise<ResearchReportNarrativeResult> {
    try {
      const response = await this.client.parse({
        model: this.config.model,
        operation: "research_report",
        schemaName: "species_research_report_narrative",
        schema: narrativeSchema,
        systemPrompt: getIntelligenceSystemPrompt("research_report"),
        input: JSON.stringify({
          reportType: input.reportType,
          requestedTitle: input.requestedTitle ?? null,
          researchScope: input.researchScope,
          evidenceKeys: input.evidence.map(
            ({ key, label, sourceReference }) => ({
              key,
              label,
              sourceReference,
            }),
          ),
          evidenceReferences: input.evidenceReferences,
        }),
      });
      if (response.status !== "completed" || response.outputParsed == null) {
        return { status: "failure", code: "malformed_output" };
      }
      const parsed = narrativeSchema.safeParse(response.outputParsed);
      return parsed.success
        ? { status: "success", narrative: parsed.data }
        : { status: "failure", code: "malformed_output" };
    } catch {
      return { status: "failure", code: "provider_failure" };
    }
  }
}
