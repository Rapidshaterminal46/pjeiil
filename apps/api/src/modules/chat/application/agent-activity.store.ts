// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { ChatAgentContext } from "../domain/chat-agent";

export type AgentActivityEvent =
  | {
      readonly kind: "request_received";
      readonly turnId: string;
      readonly occurredAt: string;
    }
  | {
      readonly kind: "intent_classified";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly intent: string;
    }
  | {
      readonly kind: "research_scope_resolved";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly categories: readonly string[];
    }
  | {
      readonly kind: "context_resolved";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly contextKind: string;
    }
  | {
      readonly kind: "tool_started";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly toolName: string;
    }
  | {
      readonly kind: "tool_completed";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly toolName: string;
      readonly resultReference: string | null;
    }
  | {
      readonly kind: "tool_failed";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly toolName: string;
      readonly safeReason: string;
    }
  | {
      readonly kind: "evidence_requirement_satisfied";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly category: string;
    }
  | {
      readonly kind: "synthesis_started";
      readonly turnId: string;
      readonly occurredAt: string;
    }
  | {
      readonly kind: "turn_completed";
      readonly turnId: string;
      readonly occurredAt: string;
    }
  | {
      readonly kind: "turn_partial";
      readonly turnId: string;
      readonly occurredAt: string;
    }
  | {
      readonly kind: "turn_failed";
      readonly turnId: string;
      readonly occurredAt: string;
      readonly safeReason: string;
    };

interface ActivityKey {
  readonly conversationId: string;
  readonly turnId: string;
}

const keyFor = ({ conversationId, turnId }: ActivityKey): string =>
  `${conversationId}:${turnId}`;

export class AgentActivityStore {
  private readonly events = new Map<string, AgentActivityEvent[]>();

  public append(conversationId: string, event: AgentActivityEvent): void {
    const key = keyFor({ conversationId, turnId: event.turnId });
    const current = this.events.get(key) ?? [];
    current.push(event);
    this.events.set(key, current);
  }

  public list(
    conversationId: string,
    turnId: string,
  ): readonly AgentActivityEvent[] {
    return [...(this.events.get(keyFor({ conversationId, turnId })) ?? [])];
  }
}

type AgentActivityInput = {
  [K in AgentActivityEvent["kind"]]: Omit<
    Extract<AgentActivityEvent, { readonly kind: K }>,
    "occurredAt"
  >;
}[AgentActivityEvent["kind"]];

export const activityEvent = (
  event: AgentActivityInput,
): AgentActivityEvent => ({
  ...event,
  occurredAt: new Date().toISOString(),
});

export const contextKind = (context: ChatAgentContext | undefined): string =>
  context?.kind ?? "none";
