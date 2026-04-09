/** Structured response from any AI provider. */
export interface AIResponse {
  speech: string;
  intent: "emergency" | "booking" | "inquiry" | "unknown";
  collected: Record<string, string>;
  action: "continue" | "transfer" | "save_lead" | "voicemail" | "end";
  rawText: string;
}

/** A single message in the conversation history. */
export interface Message {
  role: "user" | "assistant";
  content: string;
}

/** Interface every AI provider must implement. */
export interface AIProvider {
  name: string;
  chat(systemPrompt: string, messages: Message[]): Promise<AIResponse>;
}

/** Parse raw AI text into a structured AIResponse. */
export function parseAIResponse(rawText: string): AIResponse {
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return { speech: rawText.trim(), intent: "unknown", collected: {}, action: "continue", rawText };
  }

  try {
    const data = JSON.parse(jsonMatch[0]);
    return {
      speech: data.speech ?? "",
      intent: data.intent ?? "unknown",
      collected: data.collected ?? {},
      action: data.action ?? "continue",
      rawText,
    };
  } catch {
    return { speech: rawText.trim(), intent: "unknown", collected: {}, action: "continue", rawText };
  }
}
