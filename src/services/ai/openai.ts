import OpenAI from "openai";
import type { AIProvider, AIResponse, Message } from "./types";
import { parseAIResponse } from "./types";

export class OpenAIProvider implements AIProvider {
  name = "openai";
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, model = "gpt-4o") {
    this.client = new OpenAI({ apiKey });
    this.model = model;
  }

  async chat(systemPrompt: string, messages: Message[]): Promise<AIResponse> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      max_tokens: 512,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      ],
      response_format: { type: "json_object" as const },
    });

    const rawText = response.choices[0]?.message?.content ?? "";
    return parseAIResponse(rawText);
  }
}
