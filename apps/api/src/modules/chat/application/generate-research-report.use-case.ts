// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type { JsonValue } from "../domain/chat-model";
import {
  researchReportDisclaimer,
  type GenerateResearchReportInput,
  type ReportEvidenceItem,
  type ResearchReport,
  type ResearchReportGenerationResult,
  type ResearchReportNarrative,
  type ReportNarrativeMode,
  type StructuredReportEvidenceItem,
} from "../domain/research-report";
import { DeterministicResearchReportGenerator } from "./deterministic-research-report.generator";
import type {
  ArtifactRepository,
  ConversationRepository,
  MessageRepository,
} from "./ports/chat-repositories";
import type { ResearchReportGenerator } from "./ports/research-report-generator";

const formatNumber = (value: number, digits = 4): string => {
  const rounded = Number(value.toFixed(digits));
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

const formatEvidenceValue = (item: StructuredReportEvidenceItem): string => {
  if (item.format === "text") return String(item.value);
  if (item.format === "boolean") {
    if (typeof item.value !== "boolean")
      throw new ChatValidationError(`${item.key} must be boolean.`);
    return item.value ? "Yes" : "No";
  }
  if (typeof item.value !== "number" || !Number.isFinite(item.value)) {
    throw new ChatValidationError(`${item.key} must be a finite number.`);
  }
  if (item.format === "integer") {
    if (!Number.isInteger(item.value))
      throw new ChatValidationError(`${item.key} must be an integer.`);
    return String(item.value);
  }
  if (item.format === "decimal_percent") {
    const percentage = Number((item.value * 100).toFixed(2));
    return `${percentage > 0 ? "+" : ""}${formatNumber(percentage, 2)}%`;
  }
  if (item.format === "currency") {
    const absolute = Math.abs(item.value).toFixed(2);
    return `${item.value < 0 ? "-" : ""}$${absolute}`;
  }
  return formatNumber(item.value);
};

const validateEvidence = (
  evidence: readonly StructuredReportEvidenceItem[],
): readonly ReportEvidenceItem[] => {
  if (evidence.length === 0 || evidence.length > 100) {
    throw new ChatValidationError("A report requires 1 to 100 evidence items.");
  }
  const keys = new Set<string>();
  return evidence.map((item) => {
    if (
      !/^[a-zA-Z][a-zA-Z0-9_.-]{1,99}$/.test(item.key) ||
      keys.has(item.key)
    ) {
      throw new ChatValidationError(
        "Report evidence keys must be unique and stable.",
      );
    }
    if (item.label.trim() === "" || item.sourceReference.trim() === "") {
      throw new ChatValidationError(
        "Report evidence labels and references are required.",
      );
    }
    keys.add(item.key);
    return {
      key: item.key,
      label: item.label.trim(),
      value: formatEvidenceValue(item),
      sourceReference: item.sourceReference.trim(),
    };
  });
};

const narrativeContainsNumericClaim = (
  narrative: string | readonly string[],
): boolean => {
  const text = typeof narrative === "string" ? narrative : narrative.join(" ");
  return /[\d%$]/.test(text);
};

const reportJson = (report: ResearchReport): JsonValue => ({
  reportType: report.reportType,
  title: report.title,
  executiveSummary: report.executiveSummary,
  researchScope: {
    ...(report.researchScope.underlying === undefined
      ? {}
      : { underlying: report.researchScope.underlying }),
    ...(report.researchScope.experimentReference === undefined
      ? {}
      : { experimentReference: report.researchScope.experimentReference }),
    ...(report.researchScope.generationCount === undefined
      ? {}
      : { generationCount: report.researchScope.generationCount }),
    ...(report.researchScope.evaluationMode === undefined
      ? {}
      : { evaluationMode: report.researchScope.evaluationMode }),
  },
  ...(report.champion === undefined
    ? {}
    : {
        champion: {
          strategyId: report.champion.strategyId,
          genomeFingerprint: report.champion.genomeFingerprint,
          ...(report.champion.generation === undefined
            ? {}
            : { generation: report.champion.generation }),
          ...(report.champion.qualificationStatus === undefined
            ? {}
            : { qualificationStatus: report.champion.qualificationStatus }),
        },
      }),
  performance: report.performance.map(
    ({ key, label, value, sourceReference }) => ({
      key,
      label,
      value,
      sourceReference,
    }),
  ),
  validation: report.validation.map(
    ({ key, label, value, sourceReference }) => ({
      key,
      label,
      value,
      sourceReference,
    }),
  ),
  regimeRobustness: report.regimeRobustness.map(
    ({ key, label, value, sourceReference }) => ({
      key,
      label,
      value,
      sourceReference,
    }),
  ),
  evolution: report.evolution.map(({ key, label, value, sourceReference }) => ({
    key,
    label,
    value,
    sourceReference,
  })),
  risksAndLimitations: report.risksAndLimitations,
  conclusion: report.conclusion,
  evidenceReferences: report.evidenceReferences,
  narrativeMode: report.narrativeMode,
});

export class GenerateResearchReportUseCase {
  private readonly fallback = new DeterministicResearchReportGenerator();

  public constructor(
    private readonly conversations: ConversationRepository,
    private readonly messages: MessageRepository,
    private readonly artifacts: ArtifactRepository,
    private readonly generator: ResearchReportGenerator,
  ) {}

  public async execute(
    input: GenerateResearchReportInput,
  ): Promise<ResearchReportGenerationResult> {
    const [conversation, sourceMessage] = await Promise.all([
      this.conversations.findById(input.conversationId),
      this.messages.findById(input.sourceMessageId),
    ]);
    if (
      conversation === null ||
      sourceMessage === null ||
      sourceMessage.conversationId !== input.conversationId
    ) {
      throw new ChatNotFoundError(
        "Report conversation or source message not found.",
      );
    }
    const formatted = validateEvidence(input.evidence);
    const evidenceReferences = [
      ...new Set(formatted.map(({ sourceReference }) => sourceReference)),
    ];
    const narrativeInput = {
      reportType: input.reportType,
      ...(input.requestedTitle === undefined
        ? {}
        : { requestedTitle: input.requestedTitle }),
      researchScope: input.researchScope,
      evidence: formatted,
      evidenceReferences,
    } as const;
    let generated;
    try {
      generated = await this.generator.generate(narrativeInput);
    } catch {
      generated = {
        status: "failure" as const,
        code: "provider_failure" as const,
      };
    }
    const fallback = await this.fallback.generate(narrativeInput);
    if (fallback.status !== "success")
      throw new Error("Deterministic report generator failed.");
    let narrative: ResearchReportNarrative = fallback.narrative;
    let narrativeMode: ReportNarrativeMode = "deterministic_fallback";
    if (
      generated.status === "success" &&
      !narrativeContainsNumericClaim(generated.narrative.executiveSummary) &&
      !narrativeContainsNumericClaim(generated.narrative.risksAndLimitations) &&
      !narrativeContainsNumericClaim(generated.narrative.conclusion)
    ) {
      narrative = generated.narrative;
      narrativeMode = "ai_provider";
    }
    const report: ResearchReport = {
      reportType: input.reportType,
      title: narrative.title.trim() || fallback.narrative.title,
      executiveSummary:
        narrative.executiveSummary.trim() ||
        fallback.narrative.executiveSummary,
      researchScope: { ...input.researchScope },
      ...(input.champion === undefined
        ? {}
        : { champion: { ...input.champion } }),
      performance: input.evidence
        .filter(({ section }) => section === "performance")
        .map((item) => formatted.find(({ key }) => key === item.key))
        .filter((item): item is ReportEvidenceItem => item !== undefined),
      validation: input.evidence
        .filter(({ section }) => section === "validation")
        .map((item) => formatted.find(({ key }) => key === item.key))
        .filter((item): item is ReportEvidenceItem => item !== undefined),
      regimeRobustness: input.evidence
        .filter(({ section }) => section === "regimeRobustness")
        .map((item) => formatted.find(({ key }) => key === item.key))
        .filter((item): item is ReportEvidenceItem => item !== undefined),
      evolution: input.evidence
        .filter(({ section }) => section === "evolution")
        .map((item) => formatted.find(({ key }) => key === item.key))
        .filter((item): item is ReportEvidenceItem => item !== undefined),
      risksAndLimitations: [
        ...new Set([
          ...narrative.risksAndLimitations,
          researchReportDisclaimer,
        ]),
      ],
      conclusion: narrative.conclusion.trim() || fallback.narrative.conclusion,
      evidenceReferences,
      narrativeMode,
    };
    const artifact = await this.artifacts.createNextVersion({
      artifactGroupId: input.artifactGroupId ?? null,
      conversationId: input.conversationId,
      sourceMessageId: input.sourceMessageId,
      type: "research_report",
      title: report.title,
      contentReference: null,
      content: reportJson(report),
      metadata: {
        reportType: report.reportType,
        narrativeMode: report.narrativeMode,
        evidenceReferences,
      },
    });
    return {
      report,
      artifactId: artifact.id,
      artifactGroupId: artifact.artifactGroupId,
      artifactReference: artifact.contentReference,
      version: artifact.version,
    };
  }
}
