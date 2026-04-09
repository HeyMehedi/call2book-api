import { GoogleGenAI } from "@google/genai";
import type { AIProvider, AIResponse, Message } from "./types";
import { parseAIResponse } from "./types";

export class GeminiProvider implements AIProvider {
  name = "gemini";
  private client: GoogleGenAI;
  private model: string;

  constructor(apiKey: string, model = "gemini-2.5-flash") {
    this.client = new GoogleGenAI({ apiKey });
    this.model = model;
  }

  async chat(systemPrompt: string, messages: Message[]): Promise<AIResponse> {
    const contents = messages.map((m) => ({
      role: m.role === "user" ? ("user" as const) : ("model" as const),
      parts: [{ text: m.content }],
    }));

    const response = await this.client.models.generateContent({
      model: this.model,
      contents,
      config: {
        systemInstruction: systemPrompt,
        maxOutputTokens: 512,
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text ?? "";
    return parseAIResponse(rawText);
  }
}
