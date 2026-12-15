// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type {
  ChatAgentProvider,
  ChatAgentProviderInput,
  ChatAgentProviderResult,
} from "../../domain/chat-agent";

export class DeterministicFakeChatAgentProvider implements ChatAgentProvider {
  public readonly inputs: ChatAgentProviderInput[] = [];
  private nextResultIndex = 0;

  public constructor(
    private readonly scriptedResults: readonly ChatAgentProviderResult[],
  ) {}

  public respond(
    input: ChatAgentProviderInput,
  ): Promise<ChatAgentProviderResult> {
    this.inputs.push(input);
    const result = this.scriptedResults[this.nextResultIndex];
    this.nextResultIndex += 1;
    return Promise.resolve(
      result ?? {
        status: "provider_failure",
        code: "malformed_provider_output",
      },
    );
  }
}

export class DisabledChatAgentProvider implements ChatAgentProvider {
  public respond(): Promise<ChatAgentProviderResult> {
    return Promise.resolve({
      status: "provider_failure",
      code: "provider_unavailable",
    });
  }
}
