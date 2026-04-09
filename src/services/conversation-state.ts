/** Conversation state management using Cloudflare KV.
 *
 * Each active call has a conversation state stored in KV with a 1-hour TTL.
 * State includes: collected fields, intent, message history, turn count.
 */

import type { Message } from "./ai/types";

const REQUIRED_FIELDS = ["customer_name", "phone", "address", "service_type", "preferred_time"];
const CONVERSATION_TTL = 3600; // 1 hour

export interface ConversationState {
  callId: string;
  businessId: string;
  businessName: string;
  intent: string;
  collected: Record<string, string>;
  messages: Message[];
  turnCount: number;
  action: string;
}

function newConversation(callId: string, businessId: string, businessName: string): ConversationState {
  return {
    callId,
    businessId,
    businessName,
    intent: "unknown",
    collected: {},
    messages: [],
    turnCount: 0,
    action: "continue",
  };
}

export function getMissingFields(state: ConversationState): string[] {
  return REQUIRED_FIELDS.filter((f) => !(f in state.collected));
}

export function isComplete(state: ConversationState): boolean {
  return getMissingFields(state).length === 0;
}

export function toContextSummary(state: ConversationState): string {
  const lines = [`Intent: ${state.intent}`, `Turn: ${state.turnCount}`];
  if (Object.keys(state.collected).length > 0) {
    lines.push("Collected so far:");
    for (const [key, value] of Object.entries(state.collected)) {
      lines.push(`  - ${key}: ${value}`);
    }
  }
  const missing = getMissingFields(state);
  if (missing.length > 0) {
    lines.push(`Still needed: ${missing.join(", ")}`);
  }
  return lines.join("\n");
}

/** Get or create a conversation from Cloudflare KV. */
export async function getOrCreateConversation(
  kv: KVNamespace,
  callId: string,
  businessId: string,
  businessName: string,
): Promise<ConversationState> {
  const existing = await kv.get<ConversationState>(`conv:${callId}`, "json");
  if (existing) return existing;
  return newConversation(callId, businessId, businessName);
}

/** Save conversation state to Cloudflare KV. */
export async function saveConversation(kv: KVNamespace, state: ConversationState): Promise<void> {
  await kv.put(`conv:${state.callId}`, JSON.stringify(state), { expirationTtl: CONVERSATION_TTL });
}

/** Remove a conversation from KV. */
export async function endConversation(kv: KVNamespace, callId: string): Promise<void> {
  await kv.delete(`conv:${callId}`);
}
