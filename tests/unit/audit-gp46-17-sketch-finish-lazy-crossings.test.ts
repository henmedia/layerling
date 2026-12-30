import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { sketchFinishProblems } from "@/lib/sketchCadProfile";
import { parseMcpSketchProfile } from "@/lib/mcpSketchProfile";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp46-17: lazy self-crossing check in sketchFinishProblems callers", () => {
  it("keeps ambiguous and leftOut identical with checkCrossings: false while skipping crossing detection", () => {
    const bowtie: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 10 },
        { id: "c", x: 10, z: 0 },
        { id: "d", x: 0, z: 10 },
      ],
      segments: [
        { id: "s0", startId: "a", endId: "b", kind: "line" },
        { id: "s1", startId: "b", endId: "c", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
        { id: "s3", startId: "d", endId: "a", kind: "line" },
      ],
    };
    expect(sketchFinishProblems(bowtie, { checkCrossings: false })).toEqual({ ambiguous: [], leftOut: 0 });
    expect(sketchFinishProblems(bowtie).crossings).toHaveLength(1);

    // Ambiguous junction (3 lines meeting at a point) is still caught without checkCrossings.
    const tJunction: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 10, z: 0 },
        { id: "c", x: 10, z: 10 },
        { id: "d", x: 0, z: 10 },
        { id: "e", x: 5, z: 5 },
      ],
      segments: [
        { id: "s0", startId: "a", endId: "b", kind: "line" },
        { id: "s1", startId: "b", endId: "c", kind: "line" },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
        { id: "s3", startId: "d", endId: "a", kind: "line" },
        { id: "s4", startId: "a", endId: "e", kind: "line" },
        { id: "s5", startId: "c", endId: "e", kind: "line" },
      ],
    };
    expect(sketchFinishProblems(tJunction, { checkCrossings: false })).toEqual(sketchFinishProblems(tJunction));

    // MCP sketch validation accepts valid closed loops and rejects ambiguous junctions identically.
    const ok = parseMcpSketchProfile({
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 20, z: 0 },
        { id: "p2", x: 20, z: 20 },
        { id: "p3", x: 0, z: 20 },
      ],
      segments: [
        { startId: "p0", endId: "p1" },
        { startId: "p1", endId: "p2" },
        { startId: "p2", endId: "p3" },
        { startId: "p3", endId: "p0" },
      ],
    });
    expect(ok.segments).toHaveLength(4);
  });

  it("defers self-crossing checks in LayerlingEditor until build failure", () => {
    const editorSrc = readFileSync(
      fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)),
      "utf8",
    );
    const finishAnchor = editorSrc.indexOf("const problems = sketchOperation === \"sweep\"");
    expect(finishAnchor).toBeGreaterThan(-1);
    const snippet = editorSrc.slice(finishAnchor, finishAnchor + 1200);
    expect(snippet).toContain("sketchFinishProblems(sketchProfile, { checkCrossings: false })");
    expect(snippet).toContain("problems.crossings = sketchFinishProblems(sketchProfile).crossings;");
  });
});
