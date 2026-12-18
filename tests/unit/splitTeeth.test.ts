import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildGroupedShapeFromSelection,
  buildIntersectionShapeFromSelection,
  previewSplitConnectors,
  splitFitRefusal,
  splitShapeByPlane,
  splitShapesByPlane,
  splitShapesIntoPieces,
  withConnectorsNote,
} from "@/lib/editorBooleans";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import {
  MAX_TEETH_DEPTH,
  MAX_TEETH_EDGE,
  MIN_TEETH_DEPTH,
  SPLIT_CONNECTOR_DEFAULTS,
  SPLIT_CONNECTOR_KINDS,
  normalizeSplitConnectorOptions,
  teethClearanceShift,
} from "@/lib/splitConnectors";
import {
  splitFitConnectorNeedsOneDirection,
  splitFitConnectorOverhang,
  splitFitPlan,
} from "@/lib/splitFit";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2800: interlocking teeth (triangle sawtooth / square finger joints) along the cut seam.

const triangleTeeth = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "teeth" as const, teethShape: "triangle" as const, teethDepth: 4, clearance: 0.2 };
const squareTeeth = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "teeth" as const, teethShape: "square" as const, teethDepth: 4, clearance: 0.2 };
const cutX: { axis: "x"; normal: [number, number, number]; position: number } = { axis: "x", normal: [1, 0, 0], position: 0 };
const cutY: { axis: "y"; normal: [number, number, number]; position: number } = { axis: "y", normal: [0, 1, 0], position: 20 };

function box(id: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: width, width, depth, height, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape;
}

function shape(id: string, kind: string, width: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: width, width, depth: width, height, rotation: 0, locked: false, hidden: false, sides: 64, ...extra } as WorkplaneShape;
}

function meshVolume(body: WorkplaneShape) {
  const mesh = meshForShape(body);
  return closedMeshVolume(mesh.vertices, mesh.faces);
}

/** Counts connected shells by shared rounded vertex coordinates. */
function shellCount(body: WorkplaneShape) {
  const mesh = meshForShape(body);
  const keys = mesh.vertices.map((vertex) => vertex.map((value) => Math.round(value * 1e4)).join(" "));
  const parent = new Map<string, string>(keys.map((key) => [key, key]));
  const root = (key: string): string => {
    let at = key;
    while (parent.get(at) !== at) at = parent.get(at)!;
    parent.set(key, at);
    return at;
  };
  for (const [first, ...others] of mesh.faces) {
    for (const other of others) parent.set(root(keys[other]), root(keys[first]));
  }
  return new Set(mesh.faces.map(([first]) => root(keys[first]))).size;
}

/** Verifies every directed edge has an opposite directed edge (closed, watertight 2-manifold). */
function openBoundaryEdgeCount(body: WorkplaneShape) {
  const mesh = meshForShape(body);
  const keys = mesh.vertices.map((vertex) => vertex.map((value) => Math.round(value * 1e4)).join(","));
  const counts = new Map<string, number>();
  for (const face of mesh.faces) {
    for (let i = 0; i < face.length; i += 1) {
      const a = keys[face[i]];
      const b = keys[face[(i + 1) % face.length]];
      if (a === b) continue;
      const forward = `${a}->${b}`;
      const reverse = `${b}->${a}`;
      if ((counts.get(reverse) ?? 0) > 0) {
        counts.set(reverse, counts.get(reverse)! - 1);
      } else {
        counts.set(forward, (counts.get(forward) ?? 0) + 1);
      }
    }
  }
  let open = 0;
  counts.forEach((value) => { open += value; });
  return open;
}

describe("interlocking teeth options & fit-printer rules", () => {
  it("registers teeth in SPLIT_CONNECTOR_KINDS and normalizes options", () => {
    expect(SPLIT_CONNECTOR_KINDS).toContain("teeth");
    const defaults = normalizeSplitConnectorOptions({ kind: "teeth" });
    expect(defaults.kind).toBe("teeth");
    expect(defaults.teethShape).toBe("triangle");
    expect(defaults.teethDepth).toBe(4);
    expect(defaults.teethTurn).toBe(0);

    const clamped = normalizeSplitConnectorOptions({
      kind: "teeth",
      teethShape: "square",
      teethDepth: 99,
      teethTurn: -200,
    });
    expect(clamped.teethShape).toBe("square");
    expect(clamped.teethDepth).toBe(MAX_TEETH_DEPTH);
    expect(clamped.teethTurn).toBe(-90);

    expect(defaults.teethEdge).toBe(0);
    expect(normalizeSplitConnectorOptions({ kind: "teeth", teethEdge: 3 }).teethEdge).toBe(3);
    expect(normalizeSplitConnectorOptions({ kind: "teeth", teethEdge: -4 }).teethEdge).toBe(0);
    expect(normalizeSplitConnectorOptions({ kind: "teeth", teethEdge: 500 }).teethEdge).toBe(MAX_TEETH_EDGE);

    const tooLow = normalizeSplitConnectorOptions({ kind: "teeth", teethDepth: 0.1 });
    expect(tooLow.teethDepth).toBe(MIN_TEETH_DEPTH);
  });

  it("requires one direction in Fit printer and reserves teethDepth overhang", () => {
    expect(splitFitConnectorNeedsOneDirection("teeth")).toBe(true);
    expect(splitFitConnectorOverhang(triangleTeeth)).toBe(4);
    expect(splitFitConnectorOverhang({ ...squareTeeth, teethDepth: 7 })).toBe(7);

    // 300 x 300 x 20 box on a 200 x 200 bed needs cuts in 2 directions -> refused with clear message.
    const big = box("big", 300, 300, 20);
    const plan2d = splitFitPlan(meshForShape(big).vertices, { width: 200, depth: 200, height: 0 }, 5, splitFitConnectorOverhang(triangleTeeth));
    expect(plan2d?.status).toBe("ready");
    expect(splitFitRefusal(plan2d, triangleTeeth)).toBeTruthy();

    // 300 x 80 x 20 bar on a 200 x 200 bed needs cuts in 1 direction -> allowed.
    const bar = box("bar", 300, 80, 20);
    const plan1d = splitFitPlan(meshForShape(bar).vertices, { width: 200, depth: 200, height: 0 }, 5, splitFitConnectorOverhang(triangleTeeth));
    expect(plan1d?.status).toBe("ready");
    expect(splitFitRefusal(plan1d, triangleTeeth)).toBeNull();
  });
});

describe("splitting with interlocking teeth (Manifold geometry)", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  for (const [label, opts] of [["triangle", triangleTeeth], ["square", squareTeeth]] as const) {
    it(`${label}: preserves volume at clearance 0, stays watertight, and creates exact clearance gap`, async () => {
      const bar = box("bar", 40, 60, 10);
      const originalVolume = meshVolume(bar);

      // Clearance 0: both halves partition the whole body with equal volumes.
      const zero = await splitShapeByPlane(bar, cutX, { ...opts, clearance: 0, count: 4 });
      if (!zero.parts) throw new Error(zero.error);
      expect(zero.parts).toHaveLength(2);
      expect(zero.connectors).toMatchObject({ placed: 4, faces: 1, tooSmall: 0, tooThin: 0 });
      const [zPlus, zMinus] = zero.parts;
      expect(openBoundaryEdgeCount(zPlus)).toBe(0);
      expect(openBoundaryEdgeCount(zMinus)).toBe(0);
      expect(shellCount(zPlus)).toBe(1);
      expect(shellCount(zMinus)).toBe(1);
      expect(meshVolume(zPlus)).toBeCloseTo(originalVolume / 2, 0);
      expect(meshVolume(zMinus)).toBeCloseTo(originalVolume / 2, 0);
      expect(meshVolume(zPlus) + meshVolume(zMinus)).toBeCloseTo(originalVolume, 0);

      // Clearance 0.2: non-overlapping, exact gap = clearance along the cut normal.
      const withGap = await splitShapeByPlane(bar, cutX, { ...opts, clearance: 0.2, count: 4 });
      if (!withGap.parts) throw new Error(withGap.error);
      const [plus, minus] = withGap.parts;
      expect(openBoundaryEdgeCount(plus)).toBe(0);
      expect(openBoundaryEdgeCount(minus)).toBe(0);
      expect(shellCount(plus)).toBe(1);
      expect(shellCount(minus)).toBe(1);
      expect(meshVolume(plus) + meshVolume(minus)).toBeLessThan(originalVolume);

      // Intersection of the two halves as cut must be empty.
      const overlap = await buildIntersectionShapeFromSelection([plus, minus], 400_000);
      expect(overlap.group).toBeNull();

      // Calculate exact shift along normal (X) where the two halves first touch:
      // 2 * teethClearanceShift(pitch, depth, clearance, shape)
      const pitch = 60 / 4;
      const expectedNormalGap = 2 * teethClearanceShift(pitch, opts.teethDepth, 0.2, opts.teethShape);
      const stillClear = await buildIntersectionShapeFromSelection([plus, { ...minus, x: minus.x + expectedNormalGap - 0.05 }], 400_000);
      expect(stillClear.group).toBeNull();
      const touching = await buildIntersectionShapeFromSelection([plus, { ...minus, x: minus.x + expectedNormalGap + 0.05 }], 400_000);
      expect(touching.group).toBeTruthy();

      // Also check that both halves protrude past x = 0 by half the tooth depth (minus half clearance).
      const plusMinX = Math.min(...meshForShape(plus).vertices.map(([x]) => x));
      const minusMaxX = Math.max(...meshForShape(minus).vertices.map(([x]) => x));
      expect(plusMinX).toBeLessThan(-1);
      expect(minusMaxX).toBeGreaterThan(1);
    });
  }

  it("works cleanly on a tilted cut plane", async () => {
    const bar = box("tilted", 40, 60, 12);
    const radians = (22 * Math.PI) / 180;
    const plane = { axis: "x" as const, normal: [Math.cos(radians), Math.sin(radians), 0] as [number, number, number], position: 0 };
    const result = await splitShapeByPlane(bar, plane, { ...triangleTeeth, count: 4 });
    if (!result.parts) throw new Error(result.error);
    expect(result.connectors).toMatchObject({ placed: 4, faces: 1, tooSmall: 0, tooThin: 0 });
    const [plus, minus] = result.parts;
    expect(openBoundaryEdgeCount(plus)).toBe(0);
    expect(openBoundaryEdgeCount(minus)).toBe(0);
    expect(shellCount(plus)).toBe(1);
    expect(shellCount(minus)).toBe(1);
    const overlap = await buildIntersectionShapeFromSelection([plus, minus], 400_000);
    expect(overlap.group).toBeNull();
  });

  it("handles multiple separate cut-face pieces (stool legs) and skips a piece that is too small", async () => {
    const legA = box("legA", 30, 10, 40, { x: -25 });
    const legB = box("legB", 30, 10, 40, { x: 25 });
    const tiny = box("tiny", 1, 1, 40, { x: 60 });
    const built = await buildGroupedShapeFromSelection([legA, legB, tiny], 400_000);
    if (!built.group) throw new Error("no stool");
    const result = await splitShapeByPlane(built.group, cutY, { ...squareTeeth, count: 3 });
    if (!result.parts) throw new Error(result.error);
    expect(result.connectors).toMatchObject({ placed: 6, faces: 3, tooSmall: 1, tooThin: 0 });
    const [plus, minus] = result.parts;
    expect(openBoundaryEdgeCount(plus)).toBe(0);
    expect(openBoundaryEdgeCount(minus)).toBe(0);
    const overlap = await buildIntersectionShapeFromSelection([plus, minus], 400_000);
    expect(overlap.group).toBeNull();
  });

  it("handles hollow cross-sections, spheres, and cones without detached splinters", async () => {
    // Hollow box
    const hollow = await buildGroupedShapeFromSelection([
      box("outer", 40, 40, 30),
      box("inner", 28, 28, 40, { elevation: -5, hole: true }),
    ], 400_000);
    if (!hollow.group) throw new Error("no hollow");
    const hollowSplit = await splitShapeByPlane(hollow.group, { axis: "y", normal: [0, 1, 0], position: 15 }, triangleTeeth);
    if (!hollowSplit.parts) throw new Error(hollowSplit.error);
    expect(hollowSplit.connectors?.placed).toBeGreaterThan(0);
    for (const half of hollowSplit.parts) {
      expect(openBoundaryEdgeCount(half)).toBe(0);
      expect(shellCount(half)).toBe(1);
    }

    // Sphere (both triangle and square teeth keep symmetric hemisphere volumes)
    const ball = shape("ball", "sphere", 30, 30);
    const flatBall = (await splitShapeByPlane(ball, { axis: "y", normal: [0, 1, 0], position: 15 })).parts!.map(meshVolume);
    for (const opts of [triangleTeeth, squareTeeth]) {
      const ballSplit = await splitShapeByPlane(ball, { axis: "y", normal: [0, 1, 0], position: 15 }, opts);
      if (!ballSplit.parts) throw new Error(ballSplit.error);
      expect(ballSplit.connectors?.placed).toBeGreaterThan(0);
      for (const half of ballSplit.parts) {
        expect(openBoundaryEdgeCount(half)).toBe(0);
        expect(shellCount(half)).toBe(1);
      }
      expect(Math.abs(meshVolume(ballSplit.parts[0]) - flatBall[0])).toBeLessThan(200);
      expect(Math.abs(meshVolume(ballSplit.parts[1]) - flatBall[1])).toBeLessThan(200);
      const ballOverlap = await buildIntersectionShapeFromSelection(ballSplit.parts, 400_000);
      expect(ballOverlap.group).toBeNull();
    }

    // Cone (leaning wall stays inside territory and preserves both halves' volumes)
    const cone = shape("cone", "cone", 30, 30);
    const flatCone = (await splitShapeByPlane(cone, { axis: "y", normal: [0, 1, 0], position: 10 })).parts!.map(meshVolume);
    for (const opts of [triangleTeeth, squareTeeth]) {
      const coneSplit = await splitShapeByPlane(cone, { axis: "y", normal: [0, 1, 0], position: 10 }, opts);
      if (!coneSplit.parts) throw new Error(coneSplit.error);
      expect(coneSplit.connectors?.placed).toBeGreaterThan(0);
      for (const half of coneSplit.parts) {
        expect(openBoundaryEdgeCount(half)).toBe(0);
        expect(shellCount(half)).toBe(1);
      }
      expect(Math.abs(meshVolume(coneSplit.parts[0]) - flatCone[0])).toBeLessThan(200);
      expect(Math.abs(meshVolume(coneSplit.parts[1]) - flatCone[1])).toBeLessThan(200);
      const coneOverlap = await buildIntersectionShapeFromSelection(coneSplit.parts, 400_000);
      expect(coneOverlap.group).toBeNull();
    }
  });

  it("keeps teeth local to the cut face on a single piece with an overhanging flange or side arm", async () => {
    const flange = (await buildGroupedShapeFromSelection([
      box("col", 20, 20, 40),
      box("flange", 60, 60, 5, { elevation: 21 }),
    ], 400_000)).group!;
    const flatFlange = (await splitShapeByPlane(flange, cutY)).parts!;
    const [flatFlangePos, flatFlangeNeg] = flatFlange.map(meshVolume);
    expect(flatFlangePos).toBeCloseTo(24000, 0);
    expect(flatFlangeNeg).toBeCloseTo(8000, 0);

    for (const opts of [triangleTeeth, squareTeeth]) {
      const split = await splitShapeByPlane(flange, cutY, opts);
      if (!split.parts) throw new Error(split.error);
      expect(split.parts).toHaveLength(2);
      const [pos, neg] = split.parts;
      expect(openBoundaryEdgeCount(pos)).toBe(0);
      expect(openBoundaryEdgeCount(neg)).toBe(0);
      expect(shellCount(pos)).toBe(1);
      expect(shellCount(neg)).toBe(1);
      // Outside the narrow maxBand rim around the 20x20 column, the 60x60 flange stays wholly on the upper half.
      expect(Math.abs(meshVolume(pos) - flatFlangePos)).toBeLessThan(200);
      expect(Math.abs(meshVolume(neg) - flatFlangeNeg)).toBeLessThan(100);
      const overlap = await buildIntersectionShapeFromSelection([pos, neg], 400_000);
      expect(overlap.group).toBeNull();
    }

    const uShape = (await buildGroupedShapeFromSelection([
      box("col", 20, 20, 40),
      box("bridge", 40, 20, 5, { x: 20, elevation: 35 }),
      box("arm", 10, 20, 19, { x: 35, elevation: 21 }),
    ], 400_000)).group!;
    const flatU = (await splitShapeByPlane(uShape, cutY)).parts!;
    const [flatUPos, flatUNeg] = flatU.map(meshVolume);
    expect(flatUPos).toBeCloseTo(13800, 0);
    expect(flatUNeg).toBeCloseTo(8000, 0);

    for (const opts of [triangleTeeth, squareTeeth]) {
      const split = await splitShapeByPlane(uShape, cutY, opts);
      if (!split.parts) throw new Error(split.error);
      expect(split.parts).toHaveLength(2);
      const [pos, neg] = split.parts;
      expect(openBoundaryEdgeCount(pos)).toBe(0);
      expect(openBoundaryEdgeCount(neg)).toBe(0);
      expect(shellCount(pos)).toBe(1);
      expect(shellCount(neg)).toBe(1);
      // The side arm never crosses the cut plane and sits outside the tooth territory, so only the seam clearance is lost.
      expect(Math.abs(meshVolume(pos) - flatUPos)).toBeLessThan(80);
      expect(Math.abs(meshVolume(neg) - flatUNeg)).toBeLessThan(80);
      const overlap = await buildIntersectionShapeFromSelection([pos, neg], 400_000);
      expect(overlap.group).toBeNull();
    }
  });

  it("reports tooThin and splits flat when a half is thinner than the tooth depth", async () => {
    const thin = box("thin", 4, 40, 10);
    const result = await splitShapeByPlane(thin, cutX, { ...triangleTeeth, teethDepth: 8 });
    if (!result.parts) throw new Error(result.error);
    expect(result.connectors).toMatchObject({ placed: 0, faces: 1, tooSmall: 0, tooThin: 1 });
    expect(withConnectorsNote("Split", "teeth", result.connectors)).toContain("without");
  });

  it("splits into N pieces with interlocking teeth cleanly", async () => {
    const longBar = box("longBar", 90, 30, 10);
    const planes = [
      { axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position: -15 },
      { axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position: 15 },
    ];
    const opts = { ...triangleTeeth, count: 3 };
    const result = await splitShapesIntoPieces([longBar], planes, (targets, plane) => splitShapesByPlane(targets, plane, () => true, undefined, opts));
    expect(result.status).toBe("done");
    if (result.status !== "done") throw new Error(result.message);
    const created = result.replacements.get("longBar") ?? [];
    expect(created).toHaveLength(3);
    expect(result.connectors?.placed).toBe(6);
    for (const piece of created) {
      expect(openBoundaryEdgeCount(piece)).toBe(0);
      expect(shellCount(piece)).toBe(1);
    }
  });

  it("builds a 3D wave ribbon preview for the viewport", async () => {
    const bar = box("bar", 40, 60, 10);
    const preview = await previewSplitConnectors([bar], cutX, { ...triangleTeeth, count: 4 });
    expect(preview.tally).toMatchObject({ placed: 4, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(preview.teeth).toHaveLength(1);
    expect(preview.teeth![0].front).toHaveLength(2 * 4 + 2);
    expect(preview.teeth![0].back).toHaveLength(2 * 4 + 2);
  });
  // Discussion #2800 (AussiePaul60): at the rim of a round part both halves are too low for a tooth, so the row stops short of it.
  it("leaves straight ends at the rim of a round part and where asked for", async () => {
    const rodX = (preview: Awaited<ReturnType<typeof previewSplitConnectors>>) => {
      // The tooth row runs across the depth (teethTurn 90), so its reach is the ribbon's extent in z.
      return Math.max(...preview.teeth![0].front.map((point) => Math.abs(point[2])));
    };
    const round = shape("round", "cylinder", 30, 40);
    const trimmed = await previewSplitConnectors([round], cutX, { ...triangleTeeth, teethTurn: 90 });
    expect(trimmed.tally.placed).toBeGreaterThan(0);
    expect(rodX(trimmed)).toBeLessThan(14.7);

    const flat = box("flat", 30, 30, 40);
    const rectangle = await previewSplitConnectors([flat], cutX, { ...triangleTeeth, teethTurn: 90 });
    expect(rodX(rectangle)).toBeCloseTo(15, 1);
    const withEdge = await previewSplitConnectors([flat], cutX, { ...triangleTeeth, teethTurn: 90, teethEdge: 3 });
    expect(withEdge.tally.placed).toBeGreaterThan(0);
    expect(rodX(withEdge)).toBeCloseTo(12, 1);

    const split = await splitShapeByPlane(round, cutX, { ...triangleTeeth, teethTurn: 90 });
    if (!split.parts) throw new Error(split.error);
    expect(split.connectors?.placed).toBeGreaterThan(0);
    for (const half of split.parts) {
      expect(openBoundaryEdgeCount(half)).toBe(0);
      expect(shellCount(half)).toBe(1);
    }
  });
  // Antigravity round 1: straight ends of square teeth step back to the flat plane, and a wider teethEdge never widens the row.
  it("keeps square teeth ends flat and makes teethEdge monotonic on a round part", async () => {
    const reachOf = (preview: Awaited<ReturnType<typeof previewSplitConnectors>>) => Math.max(...preview.teeth![0].front.map((point) => Math.abs(point[2])));
    const round = shape("round", "cylinder", 30, 40);
    let last = Number.POSITIVE_INFINITY;
    for (const teethEdge of [0, 0.5, 1, 1.1, 1.2, 2]) {
      const preview = await previewSplitConnectors([round], cutX, { ...triangleTeeth, teethDepth: 8, teethTurn: 90, teethEdge });
      const reach = reachOf(preview);
      expect(reach).toBeLessThanOrEqual(last + 1e-6);
      last = reach;
    }
    // A huge teethEdge leaves the narrowest row that still holds one tooth cycle, not the untrimmed one.
    const huge = await previewSplitConnectors([round], cutX, { ...squareTeeth, teethDepth: 6, teethTurn: 90, teethEdge: 30 });
    expect(huge.tally.placed).toBeGreaterThan(0);
    expect(reachOf(huge)).toBeLessThan(2);
    const flat = box("flat", 30, 30, 40);
    for (const body of [round, flat]) {
      for (const teethEdge of [0, 5]) {
        const split = await splitShapeByPlane(body, cutX, { ...squareTeeth, teethTurn: 90, teethEdge });
        if (!split.parts) throw new Error(split.error);
        expect(split.connectors?.placed).toBeGreaterThan(0);
        for (const half of split.parts) {
          expect(openBoundaryEdgeCount(half)).toBe(0);
          expect(shellCount(half)).toBe(1);
        }
        const overlap = await buildIntersectionShapeFromSelection(split.parts, 400_000);
        expect(overlap.group).toBeNull();
        const whole = meshVolume(body);
        const sum = meshVolume(split.parts[0]) + meshVolume(split.parts[1]);
        // Only the clearance gap is missing; the flat ends must not shave the rim of the other half.
        expect(whole - sum).toBeGreaterThan(0);
        expect(whole - sum).toBeLessThan(whole * 0.05);
      }
    }
  });
});
