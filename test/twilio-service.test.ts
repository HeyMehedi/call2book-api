import { describe, it, expect } from "vitest";
import {
  buildGreetingTwiml,
  buildGatherTwiml,
  buildTransferTwiml,
  buildVoicemailTwiml,
  buildEndCallTwiml,
} from "../src/services/twilio";

describe("TwiML Builders", () => {
  it("buildGreetingTwiml includes business name and Gather", () => {
    const twiml = buildGreetingTwiml("Ace Plumbing", "https://example.com/gather");
    expect(twiml).toContain("Ace Plumbing");
    expect(twiml).toContain("<Gather");
    expect(twiml).toContain("How can I help you");
  });

  it("buildGatherTwiml includes speech text and action URL", () => {
    const twiml = buildGatherTwiml("What is your name?", "https://example.com/gather");
    expect(twiml).toContain("What is your name?");
    expect(twiml).toContain("<Gather");
    expect(twiml).toContain("example.com/gather");
  });

  it("buildTransferTwiml includes forward number and timeout", () => {
    const twiml = buildTransferTwiml("+15551234567", "https://example.com/fallback", 45);
    expect(twiml).toContain("+15551234567");
    expect(twiml).toContain('timeout="45"');
    expect(twiml).toContain("<Dial");
  });

  it("buildVoicemailTwiml includes Record element", () => {
    const twiml = buildVoicemailTwiml("Ace Plumbing", "https://example.com/recording");
    expect(twiml).toContain("Ace Plumbing");
    expect(twiml).toContain("<Record");
    expect(twiml).toContain("leave a message");
  });

  it("buildEndCallTwiml includes message and Hangup", () => {
    const twiml = buildEndCallTwiml("Goodbye!");
    expect(twiml).toContain("Goodbye!");
    expect(twiml).toContain("<Hangup");
  });

  it("escapes XML special characters", () => {
    const twiml = buildEndCallTwiml('Thanks & goodbye <caller>');
    expect(twiml).toContain("&amp;");
    expect(twiml).toContain("&lt;caller&gt;");
  });
});
