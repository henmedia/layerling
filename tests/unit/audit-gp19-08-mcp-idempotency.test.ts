import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as protocol from "@/lib/layerlingMcpProtocol";

const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

describe("Audit gp19-08: change_edge_treatment is idempotent when parameters match", () => {
  it("mcpEdgeTreatmentUnchanged detects unchanged treatments and rejects any real change", () => {
    const fn = (protocol as Record<string, unknown>).mcpEdgeTreatmentUnchanged as
      | ((
          feature: {
            kind: "fillet" | "chamfer" | "chamfillet";
            amount: number;
            chamferAngle?: number;
            endAmount?: number;
            concave?: boolean;
            outward?: boolean;
          },
          params: Record<string, unknown>,
        ) => boolean)
      | undefined;

    expect(typeof fn).toBe("function");

    // Exact same chamfer
    expect(fn!({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { amount: 2 })).toBe(true);
    expect(fn!({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { amount: 2, chamferAngle: 45 })).toBe(true);
    // Different amount or angle
    expect(fn!({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { amount: 3 })).toBe(false);
    expect(fn!({ kind: "chamfer", amount: 2, chamferAngle: 45 }, { chamferAngle: 30 })).toBe(false);
    // Outward flip (-2 vs +2)
    expect(fn!({ kind: "chamfer", amount: 2, outward: true }, { amount: -2 })).toBe(true);
    expect(fn!({ kind: "chamfer", amount: 2, outward: true }, { amount: 2 })).toBe(false);
    expect(fn!({ kind: "chamfer", amount: 2 }, { amount: -2 })).toBe(false);
    // "largest" never treated as unchanged
    expect(fn!({ kind: "fillet", amount: 2 }, { amount: "largest" })).toBe(false);
    // Variable fillet endAmount
    expect(fn!({ kind: "fillet", amount: 2, endAmount: 4 }, { amount: 2, endAmount: 4 })).toBe(true);
    expect(fn!({ kind: "fillet", amount: 2, endAmount: 4 }, { endAmount: 0 })).toBe(false);
    expect(fn!({ kind: "fillet", amount: 2, endAmount: 4 }, { endAmount: null })).toBe(false);
    expect(fn!({ kind: "fillet", amount: 2 }, { amount: 2, endAmount: 0 })).toBe(true);
    // Bad non-numeric input must return false so validation throws
    expect(fn!({ kind: "chamfer", amount: 2 }, { amount: "bad" })).toBe(false);
  });

  it("changeEdgeTreatmentForMcp short-circuits before rebuilding when treatment is unchanged", () => {
    const start = editorSource.indexOf("const changeEdgeTreatmentForMcp = useCallback");
    expect(start).toBeGreaterThan(-1);
    const end = editorSource.indexOf("const relayNewerEdgeTreatments = useCallback", start);
    const block = editorSource.slice(start, end);
    expect(block).toContain("mcpEdgeTreatmentUnchanged(feature, params)");
  });
});
