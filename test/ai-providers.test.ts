import { describe, it, expect } from "vitest";
import { parseAIResponse } from "../src/services/ai/types";

describe("parseAIResponse", () => {
  it("parses valid JSON into structured response", () => {
    const raw = '{"speech": "Hello!", "intent": "booking", "collected": {"customer_name": "Jane"}, "action": "continue"}';
    const result = parseAIResponse(raw);
    expect(result.speech).toBe("Hello!");
    expect(result.intent).toBe("booking");
    expect(result.collected.customer_name).toBe("Jane");
    expect(result.action).toBe("continue");
  });

  it("parses JSON wrapped in markdown code blocks", () => {
    const raw = '```json\n{"speech": "Got it", "intent": "inquiry", "collected": {}, "action": "end"}\n```';
    const result = parseAIResponse(raw);
    expect(result.speech).toBe("Got it");
    expect(result.action).toBe("end");
  });

  it("falls back to raw text as speech when no JSON found", () => {
    const raw = "I'm sorry, I can't help with that right now.";
    const result = parseAIResponse(raw);
    expect(result.speech).toBe(raw);
    expect(result.intent).toBe("unknown");
    expect(result.action).toBe("continue");
  });

  it("handles partial JSON with defaults for missing fields", () => {
    const raw = '{"speech": "What is your address?"}';
    const result = parseAIResponse(raw);
    expect(result.speech).toBe("What is your address?");
    expect(result.intent).toBe("unknown");
    expect(result.action).toBe("continue");
    expect(result.collected).toEqual({});
  });

  it("handles malformed JSON gracefully", () => {
    const raw = '{"speech": "Hello", "intent": broken}';
    const result = parseAIResponse(raw);
    expect(result.rawText).toBe(raw);
  });
});

describe("getProvider", () => {
  it("throws on unknown provider", async () => {
    const { getProvider } = await import("../src/services/ai/index");
    expect(() => getProvider({ AI_PROVIDER: "nonexistent" } as any)).toThrow("Unknown AI provider");
  });

  it("returns claude provider", async () => {
    const { getProvider } = await import("../src/services/ai/index");
    const provider = getProvider({ AI_PROVIDER: "claude", ANTHROPIC_API_KEY: "test" } as any);
    expect(provider.name).toBe("claude");
  });

  it("returns openai provider", async () => {
    const { getProvider } = await import("../src/services/ai/index");
    const provider = getProvider({ AI_PROVIDER: "openai", OPENAI_API_KEY: "test" } as any);
    expect(provider.name).toBe("openai");
  });

  it("returns groq provider", async () => {
    const { getProvider } = await import("../src/services/ai/index");
    const provider = getProvider({ AI_PROVIDER: "groq", GROQ_API_KEY: "test" } as any);
    expect(provider.name).toBe("groq");
  });

  it("returns gemini provider", async () => {
    const { getProvider } = await import("../src/services/ai/index");
    const provider = getProvider({ AI_PROVIDER: "gemini", GOOGLE_API_KEY: "test" } as any);
    expect(provider.name).toBe("gemini");
  });

  it("is case-insensitive", async () => {
    const { getProvider } = await import("../src/services/ai/index");
    const provider = getProvider({ AI_PROVIDER: "Claude", ANTHROPIC_API_KEY: "test" } as any);
    expect(provider.name).toBe("claude");
  });
});
