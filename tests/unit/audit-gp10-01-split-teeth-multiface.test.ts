import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildGroupedShapeFromSelection,
  buildIntersectionShapeFromSelection,
  splitShapeByPlane,
} from "@/lib/editorBooleans";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { SPLIT_CONNECTOR_DEFAULTS, teethClearanceShift } from "@/lib/splitConnectors";
import type { WorkplaneShape } from "@/types/layerling";

const triTeeth = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "teeth" as const, teethShape: "triangle" as const, teethDepth: 4, clearance: 0.2, count: 3 };
const sqTeeth = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "teeth" as const, teethShape: "square" as const, teethDepth: 4, clearance: 0.2, count: 3 };
const cutY = { axis: "y" as const, normal: [0, 1, 0] as [number, number, number], position: 20 };

function box(id: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id, name: id, kind: "box", color: "#2f9bd8", x: 0, z: 0, elevation: 0,
    size: Math.max(width, depth), width, depth, height, rotation: 0, locked: false, hidden: false,
    ...extra,
  } as WorkplaneShape;
}

function openEdges(body: WorkplaneShape) {
  const mesh = meshForShape(body);
  const keys = mesh.vertices.map((v) => v.map((n) => Math.round(n * 1e4)).join(","));
  const counts = new Map<string, number>();
  for (const face of mesh.faces) {
    for (let i = 0; i < face.length; i += 1) {
      const a = keys[face[i]];
      const b = keys[face[(i + 1) % face.length]];
      if (a === b) continue;
      const fwd = `${a}->${b}`;
      const rev = `${b}->${a}`;
      if ((counts.get(rev) ?? 0) > 0) counts.set(rev, counts.get(rev)! - 1);
      else counts.set(fwd, (counts.get(fwd) ?? 0) + 1);
    }
  }
  let open = 0;
  counts.forEach((v) => { open += v; });
  return open;
}

function minMaxY(body: WorkplaneShape) {
  const ys = meshForShape(body).vertices.map(([, y]) => y);
  return { min: Math.min(...ys), max: Math.max(...ys) };
}

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

describe("Audit gp10-01: interlocking teeth on multi-piece cut faces", () => {
  for (const [label, opts] of [["triangle", triTeeth], ["square", sqTeeth]] as const) {
    it(`${label}: cuts actual protruding teeth into every eligible piece of a multi-piece cross-section`, async () => {
      const legA = box("legA", 30, 10, 40, { x: -25 });
      const legB = box("legB", 30, 10, 40, { x: 25 });
      const tiny = box("tiny", 1, 1, 40, { x: 60 });
      const built = await buildGroupedShapeFromSelection([legA, legB, tiny], 400_000);
      if (!built.group) throw new Error("failed to build stool legs");

      const result = await splitShapeByPlane(built.group, cutY, opts);
      if (!result.parts) throw new Error(result.error);
      expect(result.connectors).toMatchObject({ placed: 6, faces: 3, tooSmall: 1, tooThin: 0 });
      const [plus, minus] = result.parts;

      expect(openEdges(plus)).toBe(0);
      expect(openEdges(minus)).toBe(0);

      // Both halves must actually protrude past the cut plane y = 20 by ~half the tooth depth (minus clearance shift).
      const plusY = minMaxY(plus);
      const minusY = minMaxY(minus);
      expect(plusY.min).toBeLessThan(20 - 1);
      expect(minusY.max).toBeGreaterThan(20 + 1);

      // Halves must not overlap as cut, and must touch after closing the stated clearance gap.
      const overlap = await buildIntersectionShapeFromSelection([plus, minus], 400_000);
      expect(overlap.group).toBeNull();
      const pitch = 30 / 3;
      const expectedGap = 2 * teethClearanceShift(pitch, opts.teethDepth, opts.clearance, opts.teethShape);
      const touching = await buildIntersectionShapeFromSelection(
        [plus, { ...minus, elevation: minus.elevation + expectedGap + 0.05 }],
        400_000,
      );
      expect(touching.group).toBeTruthy();

      // Volume loss matches the clearance gap, not zero (which happened when the cut stayed flat).
      const flat = await splitShapeByPlane(built.group, cutY);
      if (!flat.parts) throw new Error(flat.error);
      const flatVol = closedMeshVolume(meshForShape(flat.parts[0]).vertices, meshForShape(flat.parts[0]).faces)
        + closedMeshVolume(meshForShape(flat.parts[1]).vertices, meshForShape(flat.parts[1]).faces);
      const teethVol = closedMeshVolume(meshForShape(plus).vertices, meshForShape(plus).faces)
        + closedMeshVolume(meshForShape(minus).vertices, meshForShape(minus).faces);
      expect(flatVol - teethVol).toBeGreaterThan(50);
    });
  }
});
