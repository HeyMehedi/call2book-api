/** AI agent service — provider-agnostic conversation handler. */

import type { Env } from "../types";
import { getProvider } from "./ai";
import type { AIResponse } from "./ai";
import type { ConversationState } from "./conversation-state";
import { toContextSummary, saveConversation } from "./conversation-state";

const SYSTEM_PROMPT_TEMPLATE = `You are a friendly phone receptionist for {businessName}.

Your job:
1. Greet the caller warmly
2. Understand what they need (emergency, appointment, or question)
3. Collect their details one question at a time
4. Keep responses SHORT (1-2 sentences max) — this is a phone call, not a chat

Rules:
- NEVER make up information about pricing, availability, or services
- If unsure, say "Let me have someone get back to you on that"
- For emergencies (burst pipe, flooding, gas leak, no hot water), say "I'm going to connect you right away" and set action to "transfer"
- Always confirm details back before ending: "So that's [name] at [address] for [issue]"
- Be patient with callers — repeat or rephrase if they seem confused
- Ask for ONE piece of information at a time, never multiple

Business context:
- Name: {businessName}
- Current time: {currentTime}
- Timezone: {timezone}

Conversation state:
{conversationContext}

Respond ONLY with a JSON object (no other text):
{
    "speech": "What to say to the caller",
    "intent": "emergency | booking | inquiry | unknown",
    "collected": {"field_name": "value"},
    "action": "continue | transfer | save_lead | voicemail | end"
}

Action guide:
- "continue": Keep talking, ask the next question
- "transfer": Emergency — connect to business immediately
- "save_lead": All info collected — save and confirm to caller
- "voicemail": Caller wants to leave a message
- "end": Conversation is done, say goodbye`;

/** Process caller speech through the AI provider and update conversation state. */
export async function processCallerSpeech(
  speechText: string,
  conversation: ConversationState,
  env: Env,
  currentTime?: string,
  timezone?: string,
): Promise<AIResponse> {
  // Record the caller's speech
  conversation.messages.push({ role: "user", content: speechText });
  conversation.turnCount++;

  // Build the system prompt
  const systemPrompt = SYSTEM_PROMPT_TEMPLATE
    .replace(/{businessName}/g, conversation.businessName || "the business")
    .replace("{currentTime}", currentTime ?? new Date().toLocaleTimeString())
    .replace("{timezone}", timezone ?? "America/New_York")
    .replace("{conversationContext}", toContextSummary(conversation));

  // Send to the configured AI provider
  const provider = getProvider(env);
  const response = await provider.chat(systemPrompt, conversation.messages);

  // Update conversation state
  if (response.intent && response.intent !== "unknown") {
    conversation.intent = response.intent;
  }
  Object.assign(conversation.collected, response.collected);
  conversation.action = response.action;

  // Record AI response
  conversation.messages.push({ role: "assistant", content: response.speech });

  // Save to KV
  await saveConversation(env.CONVERSATIONS, conversation);

  return response;
}

/** Build a human-readable summary of the conversation. */
export function buildConversationSummary(conversation: ConversationState): string {
  const lines = [`Intent: ${conversation.intent}`];

  if (Object.keys(conversation.collected).length > 0) {
    lines.push("Details collected:");
    for (const [key, value] of Object.entries(conversation.collected)) {
      lines.push(`  ${key}: ${value}`);
    }
  }

  lines.push(`Turns: ${conversation.turnCount}`);
  lines.push(`Final action: ${conversation.action}`);

  if (conversation.messages.length > 0) {
    lines.push("\nTranscript:");
    for (const msg of conversation.messages) {
      const speaker = msg.role === "user" ? "Caller" : "Agent";
      lines.push(`  ${speaker}: ${msg.content}`);
    }
  }

  return lines.join("\n");
}
