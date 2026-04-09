import Anthropic from "@anthropic-ai/sdk";
import type { AIProvider, AIResponse, Message } from "./types";
import { parseAIResponse } from "./types";

export class ClaudeProvider implements AIProvider {
  name = "claude";
  private client: Anthropic;
  private model: string;

  constructor(apiKey: string, model = "claude-sonnet-4-20250514") {
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  async chat(systemPrompt: string, messages: Message[]): Promise<AIResponse> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 512,
      system: systemPrompt,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const rawText = response.content[0].type === "text" ? response.content[0].text : "";
    return parseAIResponse(rawText);
  }
}
