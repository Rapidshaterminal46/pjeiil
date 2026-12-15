import type {
  AgentToolDefinition,
  AgentToolName,
  ChatAgentContext,
} from "../domain/chat-agent";
import type { RegisteredAgentTool } from "./ports/agent-tool";

const maximumDefinitionsPerTurn = 6;

const includesAny = (message: string, terms: readonly string[]): boolean =>
  terms.some((term) => message.includes(term));

export const isGeneralCapabilityQuestion = (userMessage: string): boolean => {
  const message = userMessage
    .toLowerCase()
    .replace(/[?!.,]/g, " ")
    .trim();
  if (["hi", "hello", "hey"].includes(message)) return true;
  return includesAny(message, [
    "what can species help me analyze",
    "what can species do",
    "what can you help me analyze",
    "what do you help me analyze",
    "what are your capabilities",
    "how can species help",
    "how can you help",
  ]);
};

export class ToolRegistry {
  private readonly toolsByName: ReadonlyMap<string, RegisteredAgentTool>;

  public constructor(tools: readonly RegisteredAgentTool[]) {
    const toolsByName = new Map<string, RegisteredAgentTool>();
    for (const tool of tools) {
      if (toolsByName.has(tool.definition.name)) {
        throw new Error(`Duplicate agent tool: ${tool.definition.name}.`);
      }
      if (tool.definition.classification === "broker") {
        throw new Error("Broker tools are not permitted in the chat registry.");
      }
      if (
        tool.definition.classification === "write_domain" &&
        !tool.definition.requiresApproval
      ) {
        throw new Error("Domain-write tools must require approval.");
      }
      toolsByName.set(tool.definition.name, tool);
    }
    this.toolsByName = toolsByName;
  }

  public definitions(): readonly AgentToolDefinition[] {
    return [...this.toolsByName.values()].map(({ definition }) => definition);
  }

  public definitionsFor(
    userMessage: string,
    context?: ChatAgentContext,
  ): readonly AgentToolDefinition[] {
    if (isGeneralCapabilityQuestion(userMessage)) return [];
    if (context !== undefined) {
      const names: readonly AgentToolName[] =
        context.kind === "experiment" || context.kind === "run"
          ? ["getExperiment"]
          : context.kind === "generation"
            ? ["getGenerationEvidence", "getExperiment"]
            : context.kind === "strategy"
              ? [
                  "getStrategyEvidence",
                  "getFitnessEvidence",
                  "getValidationEvidence",
                  "getRegimeEvidence",
                  "getLineageEvidence",
                ]
              : context.kind === "lineage"
                ? ["getLineageEvidence", "getStrategyEvidence"]
                : ["getStrategyEvidence"];
      return names.flatMap((name) => {
        const tool = this.toolsByName.get(name);
        return tool === undefined ? [] : [tool.definition];
      });
    }
    const message = userMessage.toLowerCase();
    const selected = new Set<AgentToolName>();
    const select = (...names: readonly AgentToolName[]): void => {
      names.forEach((name) => selected.add(name));
    };

    for (const definition of this.definitions()) {
      if (message.includes(definition.name.toLowerCase())) {
        selected.add(definition.name);
      }
    }
    if (selected.size > 0) {
      return this.definitions()
        .filter(({ name }) => selected.has(name))
        .slice(0, maximumDefinitionsPerTurn);
    }
    if (
      includesAny(message, [
        "current research",
        "current state",
        "research state",
        "experiment",
        "latest research",
      ]) ||
      message.includes("experiment:")
    ) {
      select("getExperiment");
    }
    if (
      includesAny(message, [
        "strategy",
        "champion",
        "fitness",
        "drawdown",
        "provisional",
      ])
    ) {
      select(
        "getStrategyEvidence",
        "getFitnessEvidence",
        "getValidationEvidence",
        "getRegimeEvidence",
      );
    }
    if (includesAny(message, ["generation", "evolution"])) {
      select("getGenerationEvidence", "compareStrategies");
    }
    if (includesAny(message, ["lineage", "parent", "mutation"])) {
      select("getLineageEvidence");
    }
    if (includesAny(message, ["validation", "qualification"])) {
      select("getValidationEvidence");
    }
    if (includesAny(message, ["regime", "robustness"])) {
      select("getRegimeEvidence");
    }
    if (includesAny(message, ["return", "evaluation", "performance"])) {
      select("getEvaluationEvidence");
    }
    if (
      includesAny(message, [
        "benchmark",
        "historical return",
        "historical performance",
      ])
    ) {
      select("getStrategyEvidence", "getEvaluationEvidence");
    }
    if (includesAny(message, ["compare", "versus", " vs "])) {
      select("compareStrategies");
    }
    if (includesAny(message, ["conversation", "earlier", "previously"])) {
      select("searchConversationHistory", "getConversationSummary");
    }
    if (includesAny(message, ["report", "artifact"])) {
      select("generateResearchReport");
    }

    return this.definitions()
      .filter(({ name }) => selected.has(name))
      .slice(0, maximumDefinitionsPerTurn);
  }

  public find(toolName: string): RegisteredAgentTool | null {
    return this.toolsByName.get(toolName) ?? null;
  }
}
