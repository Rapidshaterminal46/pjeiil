// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { z } from "zod";
import type { GenerateResearchReportUseCase } from "../generate-research-report.use-case";
import type {
  AgentToolExecutionContext,
  AgentToolExecutionResult,
  RegisteredAgentTool,
} from "../ports/agent-tool";

const evidenceSchema = z
  .object({
    section: z.enum([
      "performance",
      "validation",
      "regimeRobustness",
      "evolution",
    ]),
    key: z.string().min(2).max(100),
    label: z.string().min(1).max(200),
    value: z.union([z.string().max(500), z.number().finite(), z.boolean()]),
    format: z.enum([
      "text",
      "integer",
      "decimal",
      "decimal_percent",
      "currency",
      "boolean",
    ]),
    sourceReference: z.string().min(1).max(500),
  })
  .strict();

const reportArgumentsSchema = z
  .object({
    reportType: z.enum([
      "research_summary",
      "strategy_comparison",
      "evolution_run",
      "champion_validation",
    ]),
    requestedTitle: z.string().trim().min(1).max(200).nullable(),
    artifactGroupId: z.string().uuid().nullable(),
    researchScope: z
      .object({
        underlying: z.string().trim().min(1).max(30).nullable(),
        experimentReference: z.string().trim().min(1).max(200).nullable(),
        generationCount: z.number().int().min(0).nullable(),
        evaluationMode: z.string().trim().min(1).max(100).nullable(),
      })
      .strict(),
    evidence: z.array(evidenceSchema).min(1).max(100),
  })
  .strict();

export class GenerateResearchReportAgentTool implements RegisteredAgentTool {
  public readonly definition = {
    name: "generateResearchReport",
    description:
      "Create an append-only structured research-report artifact from supplied deterministic evidence. This benign artifact write does not modify research state or execute broker actions.",
    inputSchema: {
      type: "object",
      properties: {
        reportType: {
          type: "string",
          enum: [
            "research_summary",
            "strategy_comparison",
            "evolution_run",
            "champion_validation",
          ],
        },
        requestedTitle: { type: ["string", "null"], maxLength: 200 },
        artifactGroupId: { type: ["string", "null"], format: "uuid" },
        researchScope: {
          type: "object",
          properties: {
            underlying: { type: ["string", "null"] },
            experimentReference: { type: ["string", "null"] },
            generationCount: { type: ["integer", "null"], minimum: 0 },
            evaluationMode: { type: ["string", "null"] },
          },
          required: [
            "underlying",
            "experimentReference",
            "generationCount",
            "evaluationMode",
          ],
          additionalProperties: false,
        },
        evidence: {
          type: "array",
          minItems: 1,
          maxItems: 100,
          items: {
            type: "object",
            properties: {
              section: {
                type: "string",
                enum: [
                  "performance",
                  "validation",
                  "regimeRobustness",
                  "evolution",
                ],
              },
              key: { type: "string" },
              label: { type: "string" },
              value: { type: ["string", "number", "boolean"] },
              format: {
                type: "string",
                enum: [
                  "text",
                  "integer",
                  "decimal",
                  "decimal_percent",
                  "currency",
                  "boolean",
                ],
              },
              sourceReference: { type: "string" },
            },
            required: [
              "section",
              "key",
              "label",
              "value",
              "format",
              "sourceReference",
            ],
            additionalProperties: false,
          },
        },
      },
      required: [
        "reportType",
        "requestedTitle",
        "artifactGroupId",
        "researchScope",
        "evidence",
      ],
      additionalProperties: false,
    },
    classification: "write_artifact",
    requiresApproval: false,
  } as const;

  public constructor(private readonly reports: GenerateResearchReportUseCase) {}

  public async execute(
    context: AgentToolExecutionContext,
    argumentsValue: unknown,
  ): Promise<AgentToolExecutionResult> {
    const parsed = reportArgumentsSchema.safeParse(argumentsValue);
    if (!parsed.success)
      return { status: "failed", errorCode: "invalid_tool_arguments" };
    const scope = parsed.data.researchScope;
    const result = await this.reports.execute({
      conversationId: context.conversationId,
      sourceMessageId: context.sourceMessageId,
      reportType: parsed.data.reportType,
      ...(parsed.data.requestedTitle === null
        ? {}
        : { requestedTitle: parsed.data.requestedTitle }),
      ...(parsed.data.artifactGroupId === null
        ? {}
        : { artifactGroupId: parsed.data.artifactGroupId }),
      researchScope: {
        ...(scope.underlying === null ? {} : { underlying: scope.underlying }),
        ...(scope.experimentReference === null
          ? {}
          : { experimentReference: scope.experimentReference }),
        ...(scope.generationCount === null
          ? {}
          : { generationCount: scope.generationCount }),
        ...(scope.evaluationMode === null
          ? {}
          : { evaluationMode: scope.evaluationMode }),
      },
      evidence: parsed.data.evidence,
    });
    return {
      status: "completed",
      resultReference: result.artifactReference,
      compactData: {
        artifactId: result.artifactId,
        artifactGroupId: result.artifactGroupId,
        reportType: result.report.reportType,
        title: result.report.title,
        version: result.version,
      },
    };
  }
}
