import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { lostItsColors } from "@/components/workplane/groupColorsAsPaint";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintStrokeAt, paintedBodyMesh, withRebasedPaint } from "@/lib/paintMesh";
import { bakedSketchPose, movedWithEditedOutline, placeSketchShape, sketchBodyAnchor, sketchPoseOf } from "@/lib/sketchPlacement";
import { sketchPartAxes } from "@/lib/sketchOutlineParts";
import { meshForShape } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

const EDITOR_SOURCE = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)),
  "utf8",
);

function rectProfile(x0: number, z0: number, x1: number, z1: number): SketchProfile {
  return {
    points: [
      { id: "p0", x: x0, z: z0, mode: "corner" },
      { id: "p1", x: x1, z: z0, mode: "corner" },
      { id: "p2", x: x1, z: z1, mode: "corner" },
      { id: "p3", x: x0, z: z1, mode: "corner" },
    ],
    segments: [
      { id: "s0", startId: "p0", endId: "p1", kind: "line" },
      { id: "s1", startId: "p1", endId: "p2", kind: "line" },
      { id: "s2", startId: "p2", endId: "p3", kind: "line" },
      { id: "s3", startId: "p3", endId: "p0", kind: "line" },
    ],
  };
}

function boxMeshFrom(shape: WorkplaneShape): WorkplaneShape {
  const mesh = meshForShape({ ...shape, kind: "box", x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0, importedMesh: undefined });
  const positions: number[] = [];
  for (const [a, b, c] of mesh.faces) {
    positions.push(...mesh.vertices[a], ...mesh.vertices[b], ...mesh.vertices[c]);
  }
  return canonicalizeShape({
    ...shape,
    kind: "mesh",
    importedMesh: {
      positions,
      baseWidth: shape.width,
      baseDepth: shape.depth,
      baseHeight: shape.height,
      triangleCount: mesh.faces.length,
      sourceFormat: "json",
    },
    cadBrep: "stub-brep",
    cadBrepFrame: { x: shape.x, z: shape.z, elevation: shape.elevation ?? 0, width: shape.width, depth: shape.depth, height: shape.height },
  });
}

describe("Audit gp46-02: sketch rebuild rebases paint and reports lost paint", () => {
  it("keeps paint at its exact world position after an asymmetric sketch dimension edit", () => {
    const original = boxMeshFrom(canonicalizeShape({
      id: "sk-1",
      name: "Sketch",
      kind: "box",
      color: "#d41721",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 10,
      rotation: 0,
      sketchProfile: rectProfile(-10, -10, 10, 10),
      sketchOperation: "extrude",
    }));

    const stroke = paintStrokeAt(original, { x: 5, y: 10, z: 0 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "circle", diameter: 4, color: "#0055ff" })!;
    expect(stroke).toBeTruthy();
    const painted: WorkplaneShape = { ...original, paint: [stroke] };

    // Widen right edge from +10 to +30 -> width 40, center shifts to x=10 while left edge stays at x=-10
    const rebuiltRaw = boxMeshFrom(canonicalizeShape({
      ...painted,
      x: 10,
      width: 40,
      size: 40,
      sketchProfile: rectProfile(-10, -10, 30, 10),
      edgeTreatments: undefined,
      edgeTreatmentHistory: undefined,
    }));
    const placed = placeSketchShape(rebuiltRaw, horizontalPlacementWorkplane(), painted);
    const moved = movedWithEditedOutline(placed, painted, sketchBodyAnchor(painted), { x: 10, z: 0 }, sketchPartAxes(painted));

    // Without rebasing, raw paint stretches about new center x=10 and jumps to world x=20 (15 mm drift)
    const unRebasedX = moved.x + moved.paint![0].point![0] * (moved.width / moved.paint![0].size[0]);
    expect(Math.abs(unRebasedX - 5)).toBeCloseTo(15, 3);

    // With rebasing from the pre-edit body, paint stays at world x=5 (0 mm drift)
    const rebased = withRebasedPaint(painted, moved);
    const rebasedX = rebased.x + rebased.paint![0].point![0] * (rebased.width / rebased.paint![0].size[0]);
    expect(rebasedX).toBeCloseTo(5, 3);
    expect(lostItsColors(painted, rebased)).toBe(false);
  });

  it("un-rotates paint back out of a baked edge-treatment frame when editing a rotated sketch body", () => {
    const base = boxMeshFrom(canonicalizeShape({
      id: "sk-rot",
      name: "Rotated Sketch",
      kind: "box",
      color: "#d41721",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 10,
      rotation: 45,
      sketchProfile: rectProfile(-10, -10, 10, 10),
      sketchOperation: "extrude",
    }));

    // Bake the 45° turn into a mesh as fillet/hollow does, preserving sketchPose
    const pose = bakedSketchPose(base);
    expect(pose).toBeTruthy();
    const rad = (45 * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const bakedPositions: number[] = [];
    const srcPos = base.importedMesh!.positions;
    for (let i = 0; i < srcPos.length; i += 3) {
      const lx = srcPos[i];
      const ly = srcPos[i + 1];
      const lz = srcPos[i + 2];
      // Three.js rotation.y = +45° maps (x, y, z) -> (x cos + z sin, y, -x sin + z cos)
      bakedPositions.push(lx * cos + lz * sin, ly, -lx * sin + lz * cos);
    }
    const span = 20 * Math.SQRT2;
    const treated = canonicalizeShape({
      ...base,
      rotation: 0,
      width: span,
      depth: span,
      size: span,
      importedMesh: { ...base.importedMesh!, positions: bakedPositions, baseWidth: span, baseDepth: span },
      cadBrepFrame: { x: 0, z: 0, elevation: 0, width: span, depth: span, height: 10 },
      sketchPose: pose,
      edgeTreatments: [{ kind: "shell", amount: 1.5, openings: ["top"] }],
    });

    // Paint the baked body's +X local face (normal in world/baked frame is (cos45, 0, -sin45))
    const fill = paintStrokeAt(
      treated,
      { x: 10 * cos, y: 5, z: -10 * sin },
      { x: cos, y: 0, z: -sin },
      { ...DEFAULT_PAINT_TOOL, mode: "fill", color: "#00aa00" },
    )!;
    expect(fill).toBeTruthy();
    const paintedTreated: WorkplaneShape = { ...treated, paint: [fill] };
    expect(paintedBodyMesh(paintedTreated)?.colors.some((c) => c === "#00aa00")).toBe(true);

    // Edit sketch -> rebuilt body is placed back at rotation=45° via sketchPoseOf
    const restoredPose = sketchPoseOf(paintedTreated);
    expect(restoredPose.rotation).toBeCloseTo(45, 4);
    const rebuilt = boxMeshFrom(canonicalizeShape({
      ...restoredPose,
      width: 20,
      depth: 20,
      size: 20,
      edgeTreatments: undefined,
      sketchPose: undefined,
    }));

    // Un-rebased paint keeps the baked normal (0.707, 0, -0.707) on the un-baked box, missing the +X face!
    expect(paintedBodyMesh(rebuilt)?.colors.some((c) => c === "#00aa00")).toBe(false);

    // Rebased paint transforms the normal back to (1, 0, 0) in the restored 45°-rotated frame and paints the +X face!
    const rebased = withRebasedPaint(paintedTreated, rebuilt);
    expect(rebased.paint?.[0]?.normal?.[0]).toBeCloseTo(1, 3);
    expect(Math.abs(rebased.paint?.[0]?.normal?.[2] ?? 1)).toBeLessThan(1e-3);
    expect(paintedBodyMesh(rebased)?.colors.some((c) => c === "#00aa00")).toBe(true);
    expect(lostItsColors(paintedTreated, rebased)).toBe(false);
  });

  it("wires paint rebasing and lost-paint notices into finishSketch, fill/revolve rebuilds, relay, and MCP sketch edits", () => {
    const sliceBetween = (startAnchor: string, endAnchor: string) => {
      const start = EDITOR_SOURCE.indexOf(startAnchor);
      expect(start).toBeGreaterThan(-1);
      const end = EDITOR_SOURCE.indexOf(endAnchor, start);
      expect(end).toBeGreaterThan(start);
      return EDITOR_SOURCE.slice(start, end);
    };

    const finish = sliceBetween("const finishSketch = useCallback(", "const designSidesNow = () =>");
    expect(finish).toContain("withRebasedPaint(editedBody, resolved)");
    expect(finish).toContain("lostItsColors(editedBody, resolved)");
    expect(finish).toContain('t("status.paintCleared")');

    const fill = sliceBetween("const rebuildSketchBodyFill = useCallback(", "const rebuiltBodyMayLand = useCallback(");
    expect(fill).toContain("withRebasedPaint(current, moved)");

    const revolve = sliceBetween("const revolvedShapeWithSettings = useCallback(", "const scheduleRevolveShapeUpdate = useCallback(");
    expect(revolve).toContain("withRebasedPaint(current, rebuilt)");

    const relay = sliceBetween("const relaySketchEdgeTreatments = useCallback(", "const applyEdgeModifier = useCallback(");
    expect(relay).toContain("lostItsColors(poseTarget, rebuilt)");
    expect(relay).toContain('t("status.paintCleared")');
  });
});
