import { describe, expect, it } from "vitest";
import { EdgeTable } from "@/lib/edgeTable";
import { weldOnGrid } from "@/lib/gridWeld";
import { meshFaceComponents, withCavitiesJoined } from "@/lib/meshPartCount";
import { createScrewBossGeometry, screwBossFootprint, screwBossPlan, type ScrewBossFields } from "@/lib/screwBoss";

function inspectGeometry(shape: ScrewBossFields) {
  const geom = createScrewBossGeometry(shape);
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
  const parts = withCavitiesJoined({ vertices, faces }, meshFaceComponents({ vertices, faces }, 1e-4)).length;
  geom.dispose();
  return { openEdges, nonManifoldEdges, flippedEdges, signedVolume, parts };
}

describe("audit gp35-72: screw boss post stays closed above wide gussets with thin walls", () => {
  it("closes the top cap and stays one watertight solid when wide gussets meet a large bore", () => {
    const cases: ScrewBossFields[] = [
      {
        width: 24,
        depth: 24,
        height: 43.3,
        screwBossFastener: "custom",
        screwBossDiameter: 7.82,
        screwBossHole: 8.61,
        screwBossHoleDepth: 31.44,
        screwBossGussets: 1,
        screwBossGussetHeight: 2.71,
        screwBossGussetThickness: 4.31,
      },
      {
        width: 24,
        depth: 24,
        height: 50.67,
        screwBossFastener: "selfTapping",
        screwBossDiameter: 8.67,
        screwBossHole: 11.66,
        screwBossHoleDepth: 16.61,
        screwBossGussets: 4,
        screwBossGussetHeight: 4.02,
        screwBossGussetThickness: 5.53,
      },
      {
        width: 20,
        depth: 20,
        height: 12,
        screwBossFastener: "custom",
        screwBossDiameter: 8,
        screwBossHole: 7.2,
        screwBossHoleDepth: 12,
        screwBossGussets: 4,
        screwBossGussetHeight: 6,
        screwBossGussetThickness: 3.6,
      },
    ];
    for (const fields of cases) {
      const plan = screwBossPlan(fields);
      const fp = screwBossFootprint(plan.radius * 2, plan.gussets, plan.gussetReach);
      const result = inspectGeometry({ ...fields, width: fp, depth: fp });
      expect(result.openEdges).toBe(0);
      expect(result.nonManifoldEdges).toBe(0);
      expect(result.flippedEdges).toBe(0);
      expect(result.parts).toBe(1);
      expect(result.signedVolume).toBeGreaterThan(0);
    }
  });
});
