import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShelfConnectorGeometry, type ShelfConnectorFields } from "@/lib/shelfConnector";

function checkClosedManifold(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const tris = idx ? idx.count / 3 : pos.count / 3;
  const keyOf = (i: number) =>
    `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;

  const directed = new Map<string, number>();
  const undirected = new Map<string, number>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cross = new THREE.Vector3();
  let vol6 = 0;

  for (let t = 0; t < tris; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    cross.crossVectors(b, c);
    vol6 += a.dot(cross);

    const k0 = keyOf(i0);
    const k1 = keyOf(i1);
    const k2 = keyOf(i2);
    if (k0 === k1 || k1 === k2 || k2 === k0) continue;
    for (const [u, v] of [[k0, k1], [k1, k2], [k2, k0]] as const) {
      const dk = `${u}|${v}`;
      directed.set(dk, (directed.get(dk) ?? 0) + 1);
      const uk = u < v ? `${u}|${v}` : `${v}|${u}`;
      undirected.set(uk, (undirected.get(uk) ?? 0) + 1);
    }
  }

  let openEdges = 0;
  let nonManifold = 0;
  let flipped = 0;
  for (const count of undirected.values()) {
    if (count === 1) openEdges += 1;
    else if (count > 2) nonManifold += 1;
  }
  for (const count of directed.values()) {
    if (count > 1) flipped += 1;
  }
  return { openEdges, nonManifold, flipped, volume: vol6 / 6 };
}

describe("audit gp50-02: shelf connector channel floor keeps collinear bridge triangles closed", () => {
  const cases: Array<[string, ShelfConnectorFields]> = [
    [
      "cross with straight brace and countersink inside",
      {
        shelfConnectorType: "cross",
        shelfConnectorBoardThickness: 18,
        shelfConnectorClearance: 0,
        shelfConnectorArmLength: 12,
        shelfConnectorGripDepth: 10,
        shelfConnectorWall: 3,
        shelfConnectorBase: 3,
        shelfConnectorBrace: "straight",
        shelfConnectorBraceSize: 4,
        shelfConnectorBaseScrews: true,
        shelfConnectorSideScrews: true,
        shelfConnectorScrewHole: 3.5,
        shelfConnectorScrewHead: 7,
        shelfConnectorCountersinkInside: true,
      },
    ],
    [
      "t with straight brace and countersink inside",
      {
        shelfConnectorType: "t",
        shelfConnectorBoardThickness: 18,
        shelfConnectorClearance: 0,
        shelfConnectorArmLength: 12,
        shelfConnectorGripDepth: 10,
        shelfConnectorWall: 3,
        shelfConnectorBase: 3,
        shelfConnectorBrace: "straight",
        shelfConnectorBraceSize: 4,
        shelfConnectorBaseScrews: true,
        shelfConnectorSideScrews: true,
        shelfConnectorScrewHole: 2,
        shelfConnectorScrewHead: 6,
        shelfConnectorCountersinkInside: true,
      },
    ],
    [
      "t with thin board, no brace, countersink outside",
      {
        shelfConnectorType: "t",
        shelfConnectorBoardThickness: 4,
        shelfConnectorClearance: 0,
        shelfConnectorArmLength: 8,
        shelfConnectorGripDepth: 5,
        shelfConnectorWall: 2,
        shelfConnectorBase: 2,
        shelfConnectorBrace: "none",
        shelfConnectorBaseScrews: true,
        shelfConnectorSideScrews: true,
        shelfConnectorScrewHole: 2,
        shelfConnectorScrewHead: 6,
        shelfConnectorCountersinkInside: false,
      },
    ],
    [
      "cross with thin board, no brace, countersink inside",
      {
        shelfConnectorType: "cross",
        shelfConnectorBoardThickness: 4,
        shelfConnectorClearance: 0,
        shelfConnectorArmLength: 8,
        shelfConnectorGripDepth: 5,
        shelfConnectorWall: 2,
        shelfConnectorBase: 2,
        shelfConnectorBrace: "none",
        shelfConnectorBaseScrews: true,
        shelfConnectorSideScrews: true,
        shelfConnectorScrewHole: 2,
        shelfConnectorScrewHead: 16,
        shelfConnectorCountersinkInside: true,
      },
    ],
  ];

  for (const [name, fields] of cases) {
    it(`${name} produces a closed two-manifold mesh with zero open edges`, () => {
      const geom = createShelfConnectorGeometry(fields);
      const result = checkClosedManifold(geom);
      geom.dispose();
      expect(result.openEdges).toBe(0);
      expect(result.nonManifold).toBe(0);
      expect(result.flipped).toBe(0);
      expect(result.volume).toBeGreaterThan(0);
    });
  }
});
