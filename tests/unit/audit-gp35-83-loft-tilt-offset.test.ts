import { describe, expect, it } from "vitest";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import { createLoftGeometry, loftFittedTilt, loftFrameSize, loftMeasures } from "@/lib/loftGeometry";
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

describe("Audit gp35-83: tilted transitions with opposing offset repair only inverted cases", () => {
  it("repairs inverted solid, hollow, twisted, smooth, and polygon transitions so signed volume is positive", () => {
    const invertedCases: Array<[string, Partial<WorkplaneShape>]> = [
      ["twisted round opposing tilt+offset", {
        loftBottomOutline: "round", loftTopOutline: "round", loftBottomWidth: 4, loftBottomDepth: 4, loftTopWidth: 4, loftTopDepth: 4,
        height: 2, loftWall: 0, loftTwist: -180, loftOffsetX: -30, loftOffsetZ: -30, loftTiltX: -30, loftTiltZ: -30,
      }],
      ["rect solid opposing X offset and tiltZ", {
        loftBottomOutline: "rect", loftTopOutline: "rect", loftBottomWidth: 20, loftBottomDepth: 20, loftTopWidth: 20, loftTopDepth: 20,
        height: 10, loftWall: 0, loftTwist: 0, loftOffsetX: -30, loftOffsetZ: 0, loftTiltX: 0, loftTiltZ: -30,
      }],
      ["rect hollow opposing X offset and tiltZ", {
        loftBottomOutline: "rect", loftTopOutline: "rect", loftBottomWidth: 20, loftBottomDepth: 20, loftTopWidth: 20, loftTopDepth: 20,
        height: 10, loftWall: 2, loftTwist: 0, loftOffsetX: -30, loftOffsetZ: 0, loftTiltX: 0, loftTiltZ: -30,
      }],
      ["polygon hollow opposing offset+tilt", {
        loftBottomOutline: "polygon", loftTopOutline: "polygon", loftBottomSides: 6, loftTopSides: 5,
        loftBottomWidth: 32.7, loftBottomDepth: 37.1, loftTopWidth: 27.2, loftTopDepth: 27.2,
        height: 11.1, loftWall: 1.8, loftTwist: 0, loftOffsetX: 23.6, loftOffsetZ: -32.3, loftTiltX: -39, loftTiltZ: 17.7,
      }],
      ["smooth rect opposing offset+tilt", {
        loftBottomOutline: "rect", loftTopOutline: "rect", loftBottomWidth: 5.7, loftBottomDepth: 5.7, loftTopWidth: 9.2, loftTopDepth: 9.2,
        height: 11.5, loftWall: 0, loftTwist: 0, loftSmooth: 100, loftOffsetX: 17.4, loftOffsetZ: 6.2, loftTiltX: 2.9, loftTiltZ: 45,
      }],
      ["smooth twisted hollow round barely negative", {
        loftBottomOutline: "round", loftTopOutline: "round", loftBottomWidth: 60.5, loftBottomDepth: 9.2, loftTopWidth: 36.2, loftTopDepth: 33.9,
        height: 5.9, loftWall: 1.1, loftTwist: 25.6, loftSmooth: 35.1, loftOffsetX: 22.5, loftOffsetZ: 22.5, loftTiltX: 36.9, loftTiltZ: 25.5,
      }],
    ];

    for (const [label, patch] of invertedCases) {
      const shape = buildLoft(patch);
      const res = inspectLoft(shape);
      expect(res.openEdges, label).toBe(0);
      expect(res.nonManifoldEdges, label).toBe(0);
      expect(res.flippedEdges, label).toBe(0);
      expect(res.signedVolume, label).toBeGreaterThan(0);
      expect(res.minY, label).toBeGreaterThanOrEqual(-1e-3);
      expect(res.maxY, label).toBeLessThanOrEqual(shape.height + 1e-3);
    }
  });

  it("leaves sound opposing-offset tilted transitions (which gp35-72 altered) untouched", () => {
    // Cases 41 and 108 from the 3,000-seed audit where gp35-72's advances check altered already-sound transitions.
    const sound41 = buildLoft({
      loftBottomOutline: "round", loftTopOutline: "round", loftBottomWidth: 69.1, loftBottomDepth: 69.1, loftTopWidth: 12.1, loftTopDepth: 12.1,
      height: 11.2, loftOffsetX: -23.2, loftOffsetZ: -13.8, loftTiltX: -35.7, loftTiltZ: -18.6, loftTwist: 0, loftSmooth: 0,
    });
    const m41 = loftMeasures(sound41);
    const f41 = loftFittedTilt(m41, sound41.height);
    expect(inspectLoft(sound41).signedVolume).toBeGreaterThan(0);
    // Must not shrink tilt further than the v1.214.0 plate-clearance fit.
    expect(f41.tiltX).toBeCloseTo(-25.130605, 5);

    const sound108 = buildLoft({
      loftBottomOutline: "round", loftTopOutline: "round", loftBottomWidth: 18.3, loftBottomDepth: 18.3, loftTopWidth: 72.9, loftTopDepth: 72.9,
      height: 72.3, loftOffsetX: -20.7, loftOffsetZ: -25.7, loftTiltX: -39.8, loftTiltZ: -44.3, loftTwist: 0, loftSmooth: 0,
    });
    const m108 = loftMeasures(sound108);
    const f108 = loftFittedTilt(m108, sound108.height);
    expect(f108.tiltX).toBeCloseTo(-39.8, 5);
    expect(f108.tiltZ).toBeCloseTo(-44.3, 5);
  });
});
