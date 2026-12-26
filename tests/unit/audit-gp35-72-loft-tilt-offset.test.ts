import { describe, expect, it } from "vitest";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import { createLoftGeometry, loftFrameSize, loftMeasures } from "@/lib/loftGeometry";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function buildLoft(patch: Partial<WorkplaneShape>) {
  const base = makeShapeFromAsset(toolbarShapeAssets.find((a) => a.id === "loft")!);
  const raw = { ...base, ...patch } as WorkplaneShape;
  const frame = loftFrameSize(loftMeasures(raw), raw.height);
  return { ...raw, width: frame.width, depth: frame.depth, size: Math.max(frame.width, frame.depth) } as WorkplaneShape;
}

function inspectLoft(shape: WorkplaneShape) {
  const geom = createLoftGeometry(shape);
  const pos = geom.getAttribute("position");
  const idx = geom.getIndex();
  const vertices: Array<[number, number, number]> = [];
  for (let i = 0; i < pos.count; i += 1) vertices.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  const faces: Array<[number, number, number]> = [];
  if (idx) {
    for (let i = 0; i < idx.count; i += 3) faces.push([idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]);
  } else {
    for (let i = 0; i < pos.count; i += 3) faces.push([i, i + 1, i + 2]);
  }
  const { ids } = weldOnGrid(vertices, 1e-4);
  const edges = new EdgeTable(faces.length * 3);
  const fwd = new Uint32Array(edges.capacity);
  const bwd = new Uint32Array(edges.capacity);
  const used: number[] = [];
  let signedVolume = 0;
  for (const [a, b, c] of faces) {
    const ia = ids[a], ib = ids[b], ic = ids[c];
    for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]]) {
      const s = edges.slot(u, v);
      if (edges.added) used.push(s);
      if (u < v) fwd[s] += 1;
      else bwd[s] += 1;
    }
    const va = vertices[a], vb = vertices[b], vc = vertices[c];
    signedVolume += (
      va[0] * (vb[1] * vc[2] - vb[2] * vc[1])
      + va[1] * (vb[2] * vc[0] - vb[0] * vc[2])
      + va[2] * (vb[0] * vc[1] - vb[1] * vc[0])
    ) / 6;
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  let flippedEdges = 0;
  for (const s of used) {
    const total = fwd[s] + bwd[s];
    if (total === 1) openEdges += 1;
    else if (total > 2) nonManifoldEdges += 1;
    else if (fwd[s] !== 1 || bwd[s] !== 1) flippedEdges += 1;
  }
  const box = geom.boundingBox!;
  geom.dispose();
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume, minY: box.min.y, maxY: box.max.y };
}

describe("audit gp35-72: tilted loft with opposing offset does not invert inside-out", () => {
  it("gives way in tilt so sections advance forward with positive signed volume", () => {
    const cases: Array<Partial<WorkplaneShape>> = [
      {
        loftBottomOutline: "circle",
        loftTopOutline: "circle",
        loftBottomWidth: 4,
        loftBottomDepth: 4,
        loftTopWidth: 4,
        loftTopDepth: 4,
        height: 2,
        loftWall: 0,
        loftTwist: -180,
        loftOffsetX: -30,
        loftOffsetZ: -30,
        loftTiltX: -30,
        loftTiltZ: -30,
      },
      {
        loftBottomOutline: "rect",
        loftTopOutline: "rect",
        loftBottomWidth: 20,
        loftBottomDepth: 20,
        loftTopWidth: 20,
        loftTopDepth: 20,
        height: 10,
        loftWall: 0,
        loftTwist: 0,
        loftOffsetX: -30,
        loftOffsetZ: 0,
        loftTiltX: 0,
        loftTiltZ: -30,
      },
      {
        loftBottomOutline: "rect",
        loftTopOutline: "rect",
        loftBottomWidth: 20,
        loftBottomDepth: 20,
        loftTopWidth: 20,
        loftTopDepth: 20,
        height: 10,
        loftWall: 2,
        loftTwist: 0,
        loftOffsetX: -30,
        loftOffsetZ: 0,
        loftTiltX: 0,
        loftTiltZ: -30,
      },
      {
        loftBottomOutline: "circle",
        loftTopOutline: "circle",
        loftBottomWidth: 20,
        loftBottomDepth: 20,
        loftTopWidth: 20,
        loftTopDepth: 20,
        height: 10,
        loftWall: 0,
        loftTwist: 0,
        loftOffsetX: 30,
        loftOffsetZ: 0,
        loftTiltX: 0,
        loftTiltZ: 30,
      },
      {
        loftBottomOutline: "circle",
        loftTopOutline: "circle",
        loftBottomWidth: 20,
        loftBottomDepth: 20,
        loftTopWidth: 20,
        loftTopDepth: 20,
        height: 10,
        loftWall: 0,
        loftTwist: 0,
        loftOffsetX: 0,
        loftOffsetZ: 30,
        loftTiltX: 30,
        loftTiltZ: 0,
      },
    ];
    for (const patch of cases) {
      const shape = buildLoft(patch);
      const res = inspectLoft(shape);
      expect(res.openEdges).toBe(0);
      expect(res.nonManifoldEdges).toBe(0);
      expect(res.flippedEdges).toBe(0);
      expect(res.signedVolume).toBeGreaterThan(0);
      expect(res.minY).toBeGreaterThanOrEqual(-1e-3);
      expect(res.maxY).toBeLessThanOrEqual(shape.height + 1e-3);
    }
  });
});
