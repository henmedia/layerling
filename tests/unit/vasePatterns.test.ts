import { describe, expect, it, vi } from "vitest";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";
import { LEAF_SHAPES } from "@/lib/vase/vase-patterns.mjs";
import { FAMILIES, openEdges } from "./helpers/vasePatternsHarness";

/*
 * The vase's relief patterns (vase-patterns.mjs): closed-body mesh builds across every family and leaf shape.
 * Pattern behavior and print-check suites live in vasePatternsBehavior.test.ts and vasePatternsChecks.test.ts
 * so CI runs them in parallel.
 */

// Building a vase with a relief takes a few hundred milliseconds; the tests build many.
vi.setConfig({ testTimeout: 120_000 });

describe("vase relief patterns: closed bodies", () => {
  it("builds every family as a closed body, solid and hollow", () => {
    for (const effect of FAMILIES) {
      for (const body of ["voll", "hohl"]) {
        const mesh = buildVase({ effect, body, profile: "bauchig", quality: "entwurf" });
        expect(openEdges(mesh), `${effect} ${body}`).toBe(0);
      }
    }
  });

  it("builds every leaf shape, one's own leaf too, as a closed body", () => {
    for (const leafShape of Object.keys(LEAF_SHAPES)) {
      const mesh = buildVase({ effect: "blaetter", leafShape, body: "hohl", profile: "flasche", quality: "entwurf", leafPoints: leafShape === "eigen" ? [[0, 0.2], [0.5, 1], [1, 0.05]] : null });
      expect(openEdges(mesh), leafShape).toBe(0);
    }
  });
});
