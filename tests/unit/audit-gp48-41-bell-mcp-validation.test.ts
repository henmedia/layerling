import { describe, expect, it } from "vitest";
import {
  MAX_BELL_CLEARANCE,
  MAX_BELL_DEPTH,
  MIN_BELL_CLEARANCE,
  MIN_BELL_DEPTH,
  validateBellEndMcpParams,
} from "@/lib/tubeBell";

describe("Audit gp48-41: validateBellEndMcpParams enforces bellDepth and bellClearance bounds", () => {
  it("accepts omitted and boundary-valid bellEnd, bellDepth and bellClearance values", () => {
    expect(() => validateBellEndMcpParams({})).not.toThrow();
    expect(() => validateBellEndMcpParams({ bellEnd: "none" })).not.toThrow();
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellDepth: MIN_BELL_DEPTH, bellClearance: MIN_BELL_CLEARANCE })).not.toThrow();
    expect(() => validateBellEndMcpParams({ bellEnd: "both", bellDepth: MAX_BELL_DEPTH, bellClearance: MAX_BELL_CLEARANCE })).not.toThrow();
  });

  it("rejects out-of-range or non-finite bellDepth", () => {
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellDepth: 0.5 })).toThrow(/bellDepth/);
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellDepth: -10 })).toThrow(/bellDepth/);
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellDepth: 250 })).toThrow(/bellDepth/);
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellDepth: Number.NaN })).toThrow(/bellDepth/);
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellDepth: "deep" })).toThrow(/bellDepth/);
  });

  it("rejects out-of-range or non-finite bellClearance", () => {
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellClearance: -0.1 })).toThrow(/bellClearance/);
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellClearance: 2.5 })).toThrow(/bellClearance/);
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellClearance: Number.POSITIVE_INFINITY })).toThrow(/bellClearance/);
    expect(() => validateBellEndMcpParams({ bellEnd: "start", bellClearance: "tight" })).toThrow(/bellClearance/);
  });

  it("continues to reject unknown bellEnd modes", () => {
    expect(() => validateBellEndMcpParams({ bellEnd: "top" })).toThrow(/bellEnd/);
  });
});
