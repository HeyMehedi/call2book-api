import { describe, it, expect } from "vitest";
import { getMissingFields, isComplete, toContextSummary } from "../src/services/conversation-state";
import type { ConversationState } from "../src/services/conversation-state";

function makeState(overrides: Partial<ConversationState> = {}): ConversationState {
  return {
    callId: "test-call",
    businessId: "test-biz",
    businessName: "Ace Plumbing",
    intent: "unknown",
    collected: {},
    messages: [],
    turnCount: 0,
    action: "continue",
    ...overrides,
  };
}

describe("getMissingFields", () => {
  it("returns all required fields when nothing collected", () => {
    const state = makeState();
    const missing = getMissingFields(state);
    expect(missing).toContain("customer_name");
    expect(missing).toContain("phone");
    expect(missing).toContain("address");
    expect(missing.length).toBe(5);
  });

  it("excludes collected fields", () => {
    const state = makeState({ collected: { customer_name: "John", phone: "+15551234567" } });
    const missing = getMissingFields(state);
    expect(missing).not.toContain("customer_name");
    expect(missing).not.toContain("phone");
    expect(missing).toContain("address");
  });
});

describe("isComplete", () => {
  it("returns false when fields are missing", () => {
    expect(isComplete(makeState())).toBe(false);
  });

  it("returns true when all fields collected", () => {
    const state = makeState({
      collected: {
        customer_name: "John",
        phone: "+15551234567",
        address: "12 Main St",
        service_type: "drain_cleaning",
        preferred_time: "tomorrow morning",
      },
    });
    expect(isComplete(state)).toBe(true);
  });
});

describe("toContextSummary", () => {
  it("includes intent and collected fields", () => {
    const state = makeState({ intent: "booking", collected: { customer_name: "John" }, turnCount: 2 });
    const summary = toContextSummary(state);
    expect(summary).toContain("booking");
    expect(summary).toContain("John");
    expect(summary).toContain("Still needed");
  });
});
