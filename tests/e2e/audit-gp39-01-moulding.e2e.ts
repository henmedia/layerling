import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { mouldingSolid } from "@/lib/cadMoulding";
import { mouldingProfile, type MouldingProfile } from "@/lib/mouldingProfile";

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
});

const v = ([x, y, z]: number[]): Vec3 => ({ x, y, z });

function edgesOf(body: ShapeHandle, wanted: (low: number[], high: number[]) => boolean) {
  const faces = cad.getSubShapes(body, "face");
  const around = cad.ancestorsIndexed(body, "edge", "face");
  return cad.getSubShapes(body, "edge").flatMap((edge, id) => {
    const b = cad.getBoundingBox(edge);
    if (!wanted([b.xmin, b.ymin, b.zmin], [b.xmax, b.ymax, b.zmax])) return [];
    return [{ edge, faces: Array.from(around.values.subarray(around.offsets[id], around.offsets[id + 1])).map((face) => faces[face]) }];
  });
}

describe("audit gp39-01: moulding kernel fixes", () => {
  it("builds leaningSolid cleanly when an asymmetric mitre reaches past the edge midpoint", () => {
    // A 16 mm notch edge with a sharp 330-deg reflex corner at one end (mitre reaches 9.3 mm > 8 mm midpoint at w=2.5)
    // and a 249-deg reflex corner at the other end (mitre reaches 1.7 mm; total 11.0 < 16 mm), under a 45-deg roof.
    const asymNotch: [number, number][] = [
      [-30, -30], [8, -30], [8, -4.6], [0, 0], [16, 0], [22, -16], [40, -16], [40, 30], [-30, 30],
    ];
    const ring = [...asymNotch].reverse();
    const prism = cad.extrude(cad.makeFace(cad.makeWire(ring.map(([x, z], i, all) => {
      const [x2, z2] = all[(i + 1) % all.length];
      return cad.makeLineEdge(v([x, 0, z]), v([x2, 0, z2]));
    }))), 0, 80, 0);
    const ang = (45 * Math.PI) / 180;
    const cut = cad.common(prism, cad.halfSpace(v([0, 35, 0]), v([0, -Math.cos(ang), Math.sin(ang)])));
    const topEdges = edgesOf(cut, (low) => low[1] > 5);

    const batten2 = mouldingSolid(cad, topEdges, { profile: mouldingProfile("batten", 2, 3), otherFace: false });
    const batten25 = mouldingSolid(cad, topEdges, { profile: mouldingProfile("batten", 2.5, 3), otherFace: false });
    const ogee25 = mouldingSolid(cad, topEdges, { profile: mouldingProfile("ogee", 2.5, 3), otherFace: false });
    const qr2 = mouldingSolid(cad, topEdges, { profile: mouldingProfile("quarterRound", 2, 3), otherFace: false });
    const qr25 = mouldingSolid(cad, topEdges, { profile: mouldingProfile("quarterRound", 2.5, 3), otherFace: false });

    for (const made of [batten2, batten25, ogee25, qr2, qr25]) {
      expect(made.openCorners).toBe(0);
      expect(cad.isValid(made.solid)).toBe(true);
      expect(cad.getVolume(cad.common(made.solid, cut))).toBeLessThan(1e-3);
    }
    // At w=2.5 vs w=2.0, volume must grow by ~25% (previously quarterRound dropped to 1030 and batten/ogee threw).
    expect(cad.getVolume(batten25.solid)).toBeGreaterThan(cad.getVolume(batten2.solid) * 1.2);
    expect(cad.getVolume(qr25.solid)).toBeGreaterThan(cad.getVolume(qr2.solid) * 1.2);
    expect(cad.getVolume(ogee25.solid)).toBeGreaterThan(1800);

    for (const made of [batten2, batten25, ogee25, qr2, qr25]) cad.release(made.solid);
    cad.release(cut);
    cad.release(prism);
  }, 60_000);

  it("checks leaningSolid volume against exact circular arcs, not a 16-step polygon", () => {
    const rise = 20;
    const house = cad.extrude(cad.makeFace(cad.makeWire([[-20, 0], [20, 0], [20, 20], [0, 20 + rise], [-20, 20]].map(([x, y], i, all) => {
      const [x2, y2] = all[(i + 1) % all.length];
      return cad.makeLineEdge(v([x, y, 0]), v([x2, y2, 0]));
    }))), 0, 0, 50);
    const roof = edgesOf(house, (low, high) => low[1] > 19.9 && !(low[1] > 20.1 && high[2] - low[2] > 49));

    // Both profiles have >2% area difference between exact arcs and the 16-step polygon.
    const deepCut: MouldingProfile = {
      start: [0, 0],
      sides: [
        { kind: "line", to: [4.0, 0] },
        { kind: "line", to: [4.0, 0.05] },
        { kind: "arc", via: [0.05, 4.0], to: [4.0, 7.95] },
        { kind: "line", to: [4.0, 8.0] },
        { kind: "line", to: [0, 8.0] },
        { kind: "line", to: [0, 0] },
      ],
    };
    const bigTurn: MouldingProfile = {
      start: [0, 1.8],
      sides: [
        { kind: "arc", via: [5.0, 2.0], to: [0, 2.2] },
        { kind: "line", to: [0, 1.8] },
      ],
    };
    for (const profile of [deepCut, bigTurn]) {
      const made = mouldingSolid(cad, roof, { profile, otherFace: false });
      expect(made.openCorners).toBe(0);
      expect(cad.isValid(made.solid)).toBe(true);
      expect(cad.getVolume(made.solid)).toBeGreaterThan(1000);
      cad.release(made.solid);
    }
    cad.release(house);
  }, 60_000);
});
