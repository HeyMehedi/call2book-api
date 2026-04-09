import { describe, it, expect } from "vitest";
import { determineTransferFallback } from "../src/services/call-router";

describe("determineTransferFallback", () => {
  it("completed call returns 'completed'", () => {
    expect(determineTransferFallback("completed", true)).toBe("completed");
  });

  it("no-answer with voicemail returns 'voicemail'", () => {
    expect(determineTransferFallback("no-answer", true)).toBe("voicemail");
  });

  it("busy with voicemail returns 'voicemail'", () => {
    expect(determineTransferFallback("busy", true)).toBe("voicemail");
  });

  it("no-answer without voicemail returns 'end_call'", () => {
    expect(determineTransferFallback("no-answer", false)).toBe("end_call");
  });

  it("failed without voicemail returns 'end_call'", () => {
    expect(determineTransferFallback("failed", false)).toBe("end_call");
  });
});
