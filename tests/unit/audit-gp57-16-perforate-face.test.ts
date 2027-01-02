import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_HOLE_PATTERN,
  HOLE_PATTERN_MAX_EDGE_BORDER,
  HOLE_PATTERN_MAX_HOLE_TILT,
  HOLE_PATTERN_MAX_HOLES,
  HOLE_PATTERN_MAX_MARGIN,
  HOLE_PATTERN_MAX_PERIMETER_START,
  HOLE_PATTERN_MAX_PER_ROW,
  HOLE_PATTERN_MAX_SEED,
  HOLE_PATTERN_MAX_SIZE,
  HOLE_PATTERN_MAX_SIZE_SPREAD,
  HOLE_PATTERN_MAX_SPACING,
  HOLE_PATTERN_MAX_TURN_SPREAD,
  HOLE_PATTERN_MIN_SIZE,
  HOLE_PATTERN_TOP_LAYER_MIN,
} from "@/lib/holePattern";
import { runMcpAction } from "./helpers/mcpActionHarness";

describe("audit gp57-16: perforate_face boolean switches and topLayerColor validation", () => {
  const target = { id: "b1", name: "Box", hidden: false, hole: false, x: 0, z: 0, elevation: 0, height: 20 };

  function makeScope(onNormalized: (asked: Record<string, unknown>) => void) {
    return {
      THREE,
      DEFAULT_HOLE_PATTERN,
      HOLE_PATTERN_MIN_SIZE,
      HOLE_PATTERN_MAX_SIZE,
      HOLE_PATTERN_MAX_SPACING,
      HOLE_PATTERN_MAX_MARGIN,
      HOLE_PATTERN_MAX_EDGE_BORDER,
      HOLE_PATTERN_MAX_PERIMETER_START,
      HOLE_PATTERN_MAX_HOLE_TILT,
      HOLE_PATTERN_MAX_SIZE_SPREAD,
      HOLE_PATTERN_MAX_TURN_SPREAD,
      HOLE_PATTERN_TOP_LAYER_MIN,
      HOLE_PATTERN_MAX_HOLES,
      HOLE_PATTERN_MAX_SEED,
      HOLE_PATTERN_MAX_PER_ROW,
      mcpTargetShape: () => target,
      bodyLocked: () => false,
      isNonSolidShape: () => false,
      currentShapes: () => [target],
      projectShapesFingerprint: () => "fp",
      projectInfoRef: { current: { projectId: "p1" } },
      geometryAbortRef: { current: null },
      faceReadPositionsOffThread: async () => new Float64Array(),
      readHolePatternFace: () => ({ ok: true, face: {} }),
      normalizeHolePatternOn: (_face: unknown, asked: Record<string, unknown>) => {
        onNormalized(asked);
        throw new Error("stop after normalize");
      },
    };
  }

  it("refuses invalid boolean flags and accepts 'true'/'false' text, null and blank strings", async () => {
    const seen: Record<string, unknown>[] = [];
    const scope = makeScope((asked) => { seen.push(asked); });
    const base = { targetId: "b1", point: [0, 20, 0], normal: [0, 1, 0] };

    for (const key of ["corners", "toCenter", "headOnFarSide", "centerHole", "rack"] as const) {
      await expect(runMcpAction("perforate_face", { ...base, [key]: "yes" }, scope)).rejects.toThrow(`${key} must be true or false`);
    }

    await expect(runMcpAction("perforate_face", {
      ...base,
      arrangement: "corners",
      corners: "false",
      toCenter: "true",
      headOnFarSide: "true",
      centerHole: "true",
      rack: "true",
    }, scope)).rejects.toThrow("stop after normalize");
    expect(seen[0]).toMatchObject({
      perimeterCorners: false,
      cornerToCenter: true,
      headOnFarSide: true,
      centerHole: true,
      rack: true,
    });
  });

  it("validates and normalizes topLayerColor (hex and English names)", async () => {
    const seen: Record<string, unknown>[] = [];
    const scope = makeScope((asked) => { seen.push(asked); });
    const base = { targetId: "b1", point: [0, 20, 0], normal: [0, 1, 0] };

    await expect(runMcpAction("perforate_face", { ...base, topLayerColor: "notacolor" }, scope))
      .rejects.toThrow("topLayerColor must be a colour");
    await expect(runMcpAction("perforate_face", { ...base, topLayerColor: 123 }, scope))
      .rejects.toThrow("topLayerColor must be a colour");

    await expect(runMcpAction("perforate_face", { ...base, topLayer: 1, topLayerColor: "red" }, scope))
      .rejects.toThrow("stop after normalize");
    expect(seen[0].topLayerColor).toMatch(/^#[0-9a-f]{6}$/i);

    await expect(runMcpAction("perforate_face", { ...base, topLayer: 1, topLayerColor: "" }, scope))
      .rejects.toThrow("stop after normalize");
    expect(seen[1].topLayerColor).toBeUndefined();
  });
});
