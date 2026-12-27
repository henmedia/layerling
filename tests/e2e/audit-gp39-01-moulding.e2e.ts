import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { MOULDING_CURVE_MESSAGE, mouldingSolid } from "@/lib/cadMoulding";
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

  it("rejects curved B-splines whose end and midpoint tangents match, and handles a singular cone-apex normal", () => {
    // Smooth bump B-spline (0.375 mm bulge over 100 mm) whose tangents at t=0, 0.5, 1 are all parallel to +X.
    const bumpEdge = cad.makeBSplineEdge([0, 0, 0, 25, 0, 0, 50, 0, 1, 75, 0, 0, 100, 0, 0], [1, 1, 1, 1, 1], [0, 1], [5, 5], 4);
    const bumpBody = cad.extrude(cad.makeFace(cad.makeWire([
      bumpEdge,
      cad.makeLineEdge(v([100, 0, 0]), v([100, 0, -20])),
      cad.makeLineEdge(v([100, 0, -20]), v([0, 0, -20])),
      cad.makeLineEdge(v([0, 0, -20]), v([0, 0, 0])),
    ])), 0, 20, 0);
    const topBump = edgesOf(bumpBody, (low, high) => Math.abs(low[1] - 20) < 1e-3 && Math.abs(high[1] - 20) < 1e-3 && high[2] > -1);
    expect(() => mouldingSolid(cad, topBump, { profile: mouldingProfile("batten", 3, 4), otherFace: false })).toThrow(MOULDING_CURVE_MESSAGE);
    cad.release(bumpBody);

    // Half-cone slant edges meet at the singular apex where surfaceNormal returns ~0: fallback inside the edge keeps the true normal.
    const cone = cad.rotate(cad.makeCone(25, 0, 30), { point: v([0, 0, 0]), direction: v([1, 0, 0]) }, -Math.PI / 2);
    const halfCone = cad.common(cone, cad.translate(cad.makeBox(60, 60, 60), -30, -5, 0));
    const slant = edgesOf(halfCone, (low, high) => Math.abs(low[2]) < 1e-3 && Math.abs(high[2]) < 1e-3 && high[1] > 29 && high[1] - low[1] > 1);
    const made = mouldingSolid(cad, slant, { profile: mouldingProfile("batten", 3, 4), otherFace: true });
    expect(made.openCorners).toBe(0);
    expect(cad.isValid(made.solid)).toBe(true);
    expect(cad.getVolume(cad.common(made.solid, halfCone))).toBeLessThan(1e-3);
    expect(cad.getVolume(made.solid)).toBeGreaterThan(800);
    cad.release(made.solid);
    cad.release(halfCone);
    cad.release(cone);
  }, 60_000);

  it("keeps a moulding whole where a long arc comes round into the edge it is joined to", () => {
    // A disc with a strap running off it as a tangent: the arc of three quarters ends on the strap's inner side.
    const upright = (shape: ShapeHandle) => cad.rotate(shape, { point: v([0, 0, 0]), direction: v([1, 0, 0]) }, -Math.PI / 2);
    const disc = upright(cad.makeCylinder(10, 6));
    const strap = cad.translate(cad.makeBox(30, 6, 3), 0, 0, 7);
    const body = cad.simplify(cad.fuse(disc, strap));
    const top = edgesOf(body, (low, high) => Math.abs(low[1] - 6) < 1e-3 && Math.abs(high[1] - 6) < 1e-3);
    const picked = top.filter(({ edge }) => {
      const b = cad.getBoundingBox(edge);
      return cad.curveType(edge) === "circle" || (b.zmin > 9.9 && b.xmax - b.xmin > 20);
    });
    expect(picked).toHaveLength(2);
    const { solid } = mouldingSolid(cad, picked, { profile: mouldingProfile("batten", 8, 4), otherFace: false });
    expect(cad.isValid(solid)).toBe(true);
    // Sewn from its parts the body would count the place where they run into each other twice.
    const both = picked.map((edge) => mouldingSolid(cad, [edge], { profile: mouldingProfile("batten", 8, 4), otherFace: false }).solid);
    expect(cad.getVolume(solid)).toBeCloseTo(cad.getVolume(cad.fuse(both[0], both[1])), 1);
    expect(cad.getVolume(solid)).toBeLessThan(cad.getVolume(both[0]) + cad.getVolume(both[1]) - 10);
  }, 60_000);
});
