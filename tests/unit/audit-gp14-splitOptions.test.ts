import { describe, expect, it } from "vitest";
import { BOLT_SPLIT_DEFAULTS, normalizeBoltSplitOptions } from "@/lib/boltSplit";
import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";

describe("split option normalization edge cases (audit gp-14)", () => {
  it("keeps default pinPlay for null, empty, whitespace, boolean or array inputs in normalizeBoltSplitOptions", () => {
    for (const bad of [null, "", "   ", false, true, []]) {
      expect(normalizeBoltSplitOptions({ pinPlay: bad }).pinPlay).toBe(BOLT_SPLIT_DEFAULTS.pinPlay);
    }
    expect(normalizeBoltSplitOptions({ pinPlay: 0 }).pinPlay).toBe(0);
    expect(normalizeBoltSplitOptions({ pinPlay: "0,25" }).pinPlay).toBe(0.25);
  });

  it("ignores whitespace, booleans and arrays in normalizeSplitConnectorOptions", () => {
    for (const bad of ["   ", false, true, []]) {
      const normalized = normalizeSplitConnectorOptions({ diameter: bad, clearance: bad, depth: bad });
      expect(normalized.diameter).toBe(SPLIT_CONNECTOR_DEFAULTS.diameter);
      expect(normalized.clearance).toBe(SPLIT_CONNECTOR_DEFAULTS.clearance);
      expect(normalized.depth).toBe(SPLIT_CONNECTOR_DEFAULTS.depth);
    }
    expect(normalizeSplitConnectorOptions({ clearance: 0 }).clearance).toBe(0);
    expect(normalizeSplitConnectorOptions({ clearance: " 0,15 " }).clearance).toBe(0.15);
  });
});
