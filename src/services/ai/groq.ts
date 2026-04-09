import OpenAI from "openai";
import type { AIProvider, AIResponse, Message } from "./types";
import { parseAIResponse } from "./types";

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export class GroqProvider implements AIProvider {
  name = "groq";
  private client: OpenAI;
  private model: string;

  constructor(apiKey: string, model = "llama-3.3-70b-versatile") {
    this.client = new OpenAI({ apiKey, baseURL: GROQ_BASE_URL });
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
