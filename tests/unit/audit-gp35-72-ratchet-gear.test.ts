import { describe, expect, it } from "vitest";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import { createGearGeometry, gearCenterHoleLimits, gearSizeForModule } from "@/lib/gearGeometry";

function inspectGear(options: Parameters<typeof createGearGeometry>[0]) {
  const geom = createGearGeometry(options);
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
  geom.dispose();
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume, triangles: faces.length };
}

describe("audit gp35-72: ratchet gear caps stay closed when a radial tooth flank aligns with the bore bridge", () => {
  it("builds closed watertight meshes for even-tooth ratchet wheels with round bores", () => {
    const sz = gearSizeForModule(4.44, { gearType: "ratchet", teeth: 8 });
    const repro = inspectGear({
      width: sz.width,
      depth: sz.depth,
      height: 5.48,
      teeth: 8,
      toothSize: 4.44,
      centerHoleSize: 10.16,
      gearType: "ratchet",
      ratchetToothDepth: 0.29,
      ratchetDirection: "clockwise",
    });
    expect(repro.openEdges).toBe(0);
    expect(repro.nonManifoldEdges).toBe(0);
    expect(repro.flippedEdges).toBe(0);
    expect(repro.signedVolume).toBeGreaterThan(0);

    for (const direction of ["clockwise", "anticlockwise"] as const) {
      for (const teeth of [6, 8, 10, 12, 16]) {
        for (const ratchetToothDepth of [0.15, 0.29, 0.5, 0.8]) {
          const lim = gearCenterHoleLimits(44.4, 44.4, 2, { gearType: "ratchet", teeth, ratchetToothDepth, ratchetDirection: direction });
          for (const frac of [0.3, 0.5, 0.8, 1.0]) {
            const res = inspectGear({
              width: 44.4,
              depth: 44.4,
              height: 6,
              teeth,
              gearType: "ratchet",
              ratchetToothDepth,
              ratchetDirection: direction,
              centerHoleSize: lim.max * frac,
            });
            expect(res.openEdges).toBe(0);
            expect(res.nonManifoldEdges).toBe(0);
            expect(res.flippedEdges).toBe(0);
            expect(res.signedVolume).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});
