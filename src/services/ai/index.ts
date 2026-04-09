import type { Env } from "../../types";
import type { AIProvider } from "./types";
import { ClaudeProvider } from "./claude";
import { OpenAIProvider } from "./openai";
import { GroqProvider } from "./groq";
import { GeminiProvider } from "./gemini";

export type { AIProvider, AIResponse, Message } from "./types";
export { parseAIResponse } from "./types";

/** Create the AI provider configured in environment variables. */
export function getProvider(env: Env): AIProvider {
  const provider = (env.AI_PROVIDER || "claude").toLowerCase();

  switch (provider) {
    case "claude":
      return new ClaudeProvider(env.ANTHROPIC_API_KEY);
    case "openai":
      return new OpenAIProvider(env.OPENAI_API_KEY);
    case "groq":
      return new GroqProvider(env.GROQ_API_KEY);
    case "gemini":
      return new GeminiProvider(env.GOOGLE_API_KEY);
    default:
      throw new Error(`Unknown AI provider '${provider}'. Available: claude, openai, groq, gemini`);
  }
}
