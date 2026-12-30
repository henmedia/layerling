import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { cadLidSolid, type CadLidRequest } from "@/lib/cadLid";
import { shellSolid } from "@/lib/cadShell";

/*
 * The lid as an exact body (#1154): for a rounded box hollowed with its top open, every kind of lid comes out as one
 * valid solid whose rounded corners are cylinders, not facets, laid where it was asked to lie - and its top edge can
 * be rounded, which the mesh lid refused.
 */

let cad: OcctKernel;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

/** A 60 × 40 mm box 30 mm tall (y up) with its upright edges rounded to 6 mm, hollowed to 2 mm walls with its top open. */
function roundedTray(): ShapeHandle {
  const block = cad.translate(cad.makeBox(60, 30, 40), -30, 0, -20);
  const upright = cad.getSubShapes(block, "edge").filter((edge) => {
    const box = cad.getBoundingBox(edge);
    return box.ymax - box.ymin > 29;
  });
  return shellSolid(cad, cad.fillet(block, upright, 6), 2, "top");
}

const request = (type: CadLidRequest["type"], extra: Partial<CadLidRequest> = {}): CadLidRequest => ({
  type, thickness: 2, gap: 0.2, depth: 4, wall: 1.6, pockets: [], place: { x: 40, y: 0, z: -20 }, ...extra,
});

const surfaceKinds = (shape: ShapeHandle) => new Set(cad.getSubShapes(shape, "face").map((face) => cad.surfaceType(face)));

describe("an exact lid for a rounded box", () => {
  for (const type of ["plug", "cap", "both", "flat"] as const) {
    it(`builds a ${type} lid as one valid solid with round corners, where it was asked to lie`, () => {
      const lid = cadLidSolid(cad, roundedTray(), request(type));
      expect(lid).not.toBeNull();
      expect(cad.isValid(lid!)).toBe(true);
      expect(cad.getSubShapes(lid!, "solid")).toHaveLength(1);
      expect(surfaceKinds(lid!).has("cylinder")).toBe(true);
      const box = cad.getBoundingBox(lid!);
      expect(box.xmin).toBeCloseTo(40, 3);
      expect(box.ymin).toBeCloseTo(0, 3);
      expect(box.zmin).toBeCloseTo(-20, 3);
      const expectedHeight = type === "flat" ? 2 : 6;
      expect(box.ymax - box.ymin).toBeCloseTo(expectedHeight, 3);
    });
  }

  it("makes a plug lid the size of the box, with a lip that fits the opening with its gap", () => {
    const lid = cadLidSolid(cad, roundedTray(), request("plug"))!;
    const box = cad.getBoundingBox(lid);
    expect(box.xmax - box.xmin).toBeCloseTo(60, 3);
    expect(box.zmax - box.zmin).toBeCloseTo(40, 3);
    // Plate: the rounded outline, 2 mm. Lip: the opening (56 × 36, corners 4) set in by 0.2, a 1.6 mm ring, 4 mm deep.
    const plate = 2 * (60 * 40 - (4 - Math.PI) * 36);
    const ring = (w: number, d: number, r: number) => w * d - (4 - Math.PI) * r * r;
    const lip = 4 * (ring(55.6, 35.6, 3.8) - ring(52.4, 32.4, 2.2));
    expect(cad.getVolume(lid)).toBeCloseTo(plate + lip, 0);
  });

  it("lets the top edge of the lid be rounded", () => {
    const lid = cadLidSolid(cad, roundedTray(), request("plug"))!;
    // Turned over, the plate lies on the plate: its outer edge on top is the one at y = 2 round the outside.
    const box = cad.getBoundingBox(lid);
    const rimEdges = cad.getSubShapes(lid, "edge").filter((edge) => {
      const edgeBox = cad.getBoundingBox(edge);
      return Math.abs(edgeBox.ymin) < 1e-6 && Math.abs(edgeBox.ymax) < 1e-6
        && (Math.abs(edgeBox.xmin - box.xmin) < 6.01 || Math.abs(edgeBox.xmax - box.xmax) < 6.01 || Math.abs(edgeBox.zmin - box.zmin) < 6.01 || Math.abs(edgeBox.zmax - box.zmax) < 6.01);
    });
    expect(rimEdges.length).toBeGreaterThanOrEqual(8);
    const rounded = cad.fillet(lid, rimEdges, 1);
    expect(cad.isValid(rounded)).toBe(true);
    expect(cad.getVolume(rounded)).toBeLessThan(cad.getVolume(lid));
  });

  it("cuts the magnets' pockets into the plate's underside", () => {
    const plain = cadLidSolid(cad, roundedTray(), request("plug", { thickness: 3 }))!;
    const pockets = [[-22, -12], [22, -12], [22, 12], [-22, 12]].map(([x, z]) => ({ x, z, radius: 3.1, depth: 2.2, overcut: 1 }));
    const withPockets = cadLidSolid(cad, roundedTray(), request("plug", { thickness: 3, pockets }))!;
    expect(cad.isValid(withPockets)).toBe(true);
    expect(cad.getVolume(plain) - cad.getVolume(withPockets)).toBeCloseTo(4 * Math.PI * 3.1 * 3.1 * 2.2, 0);
  });

  it("cuts six-sided pockets with their corners on the radius given (Discussion #2963)", () => {
    const plain = cadLidSolid(cad, roundedTray(), request("plug", { thickness: 3 }))!;
    const pockets = [[-22, -12], [22, -12], [22, 12], [-22, 12]].map(([x, z]) => ({ x, z, radius: 3.6, depth: 2.2, overcut: 1, hex: { rotation: 20 } }));
    const withPockets = cadLidSolid(cad, roundedTray(), request("plug", { thickness: 3, pockets }))!;
    expect(cad.isValid(withPockets)).toBe(true);
    expect(cad.getVolume(plain) - cad.getVolume(withPockets)).toBeCloseTo(4 * 1.5 * Math.sqrt(3) * 3.6 * 3.6 * 2.2, 3);
  });

  it("gives up on a body closed at the top, so the mesh lid can say why", () => {
    expect(cadLidSolid(cad, cad.makeBox(20, 20, 20), request("plug"))).toBeNull();
  });

  // Two wavy polyline outlines where OCCT's offsetWire2D fails for the inner lip offset (-1.8) while succeeding for
  // the outer lip offset (-0.2), which used to turn the lid's lip into a solid plug (Discussion #3189).
  const WAVY_OUTLINES: readonly [string, readonly (readonly [number, number])[]][] = [
    ["wavy outline A", [
      [32.8235, 0], [31.8942, 0.8306], [31.7308, 2.0662], [31.7589, 3.403], [31.404, 4.5374],
      [30.0917, 5.1655], [29.9443, 6.477], [30.6874, 7.5678], [31.6532, 8.6034], [32.1736, 9.7494],
      [31.581, 11.1714], [33.4871, 15.2715], [37.6052, 17.1385], [42.2762, 18.4474], [45.8413, 20.8727],
      [46.6415, 26.0893], [43.0636, 28.1918], [39.8147, 27.2225], [36.6973, 25.0245], [33.5141, 23.4409],
      [30.0678, 24.3147], [34.8245, 26.3268], [37.766, 28.9652], [38.8923, 32.2298], [38.2035, 36.1207],
      [35.6994, 40.6378], [24.5647, 36.5167], [14.4188, 35.79], [5.2617, 38.4575], [-2.9067, 44.5194],
      [-10.0862, 53.9756], [-24.0514, 56.3953], [-34.7574, 54.6743], [-42.2044, 48.8127], [-46.3922, 38.8105],
      [-47.3208, 24.6677], [-44.0813, 15.2758], [-47.746, 6.0415], [-53.1369, -3.1534], [-55.0755, -12.427],
      [-48.3839, -21.8977], [-39.1378, -24.2835], [-33.6806, -32.1194], [-29.1706, -41.3179], [-22.7662, -47.7913],
      [-11.6256, -47.452], [-1.8843, -53.6077], [7.2195, -51.2088], [16.0683, -45.3881], [25.0446, -41.2783],
      [34.5309, -44.0122], [43.978, -34.83], [48.5308, -25.8377], [48.1893, -17.0353], [42.9535, -8.4227],
    ]],
    ["wavy outline B", [
      [58.1604, 0], [56.0679, 3.9953], [53.4058, 6.7139], [50.174, 8.1559], [46.3726, 8.3212],
      [42.0016, 7.2099], [44.3644, 10.6213], [48.101, 12.4265], [52.1811, 13.8301], [55.5742, 16.0368],
      [57.25, 20.2514], [49.974, 22.3911], [43.5704, 20.1997], [37.5158, 16.276], [31.2866, 13.2185],
      [24.3596, 13.6257], [32.41, 14.9207], [38.5985, 17.9249], [42.925, 22.6382], [45.3897, 29.0607],
      [45.9924, 37.1923], [44.0855, 38.0062], [42.8269, 39.6538], [41.7303, 41.5098], [40.3096, 42.949],
      [38.0785, 43.346], [32.5762, 53.4281], [25.679, 60.2345], [17.3871, 63.7653], [7.7003, 64.0205],
      [-3.3812, 61], [-12.8467, 58.727], [-18.5711, 52.1925], [-22.7991, 43.9533], [-27.7752, 36.5665],
      [-35.7443, 32.5889], [-39.1123, 24.2442], [-46.1537, 18.6408], [-54.1134, 13.7229], [-60.2364, 7.4342],
      [-61.7678, -2.2812], [-61.377, -12.4884], [-55.8315, -19.7232], [-48.224, -25.7691], [-41.6476, -32.4094],
      [-39.1949, -41.4276], [-32.7524, -49.7791], [-25.5166, -54.9588], [-17.4876, -56.9668], [-8.6654, -55.8031],
      [0.9501, -51.4676], [10.8483, -56.4662], [20.0602, -58.0969], [28.5859, -56.3596], [36.4252, -51.2544],
      [43.5783, -42.7813], [53.2548, -36.5292], [59.5512, -29.125], [62.4676, -20.5688], [62.004, -10.8604],
    ]],
  ];

  function wavyTray(points: readonly (readonly [number, number])[]) {
    const edges = points.map(([x, z], index) => {
      const [nx, nz] = points[(index + 1) % points.length];
      return cad.makeLineEdge({ x, y: 0, z }, { x: nx, y: 0, z: nz });
    });
    const wire = cad.makeWire(edges);
    const face = cad.makeFace(wire);
    const outerArea = cad.getSurfaceArea(face);
    const solid = cad.extrude(face, 0, 50, 0);
    const inner = [cad.offsetWire2D(wire, 2.5), cad.offsetWire2D(wire, -2.5)]
      .map((w) => cad.makeFace(w))
      .find((f) => cad.getSurfaceArea(f) < outerArea)!;
    const openingArea = cad.getSurfaceArea(inner);
    const tray = cad.cut(solid, cad.translate(cad.extrude(inner, 0, 50, 0), 0, 2.5, 0));
    return { tray, outerArea, openingArea };
  }

  for (const [label, points] of WAVY_OUTLINES) {
    it(`never turns ${label} into a solid plug when the inner lip offset fails (Discussion #3189)`, () => {
      const { tray, outerArea, openingArea } = wavyTray(points);
      const lid = cadLidSolid(cad, tray, request("plug", { place: { x: 0, y: 0, z: 0 } }));
      if (lid !== null) {
        expect(cad.isValid(lid)).toBe(true);
        const lipVolume = cad.getVolume(lid) - outerArea * 2;
        // A solid plug fills almost the whole opening (openingArea * depth); a proper 1.6 mm ring is a small fraction of it.
        expect(lipVolume).toBeLessThan(openingArea * 4 * 0.5);
      }
    });
  }

  it("still builds a filled lip for an opening truly too narrow for a ring", () => {
    // 7.4 × 24 box with 2 mm walls -> 3.4 × 20 opening; smaller side 3.4 <= 2 * (0.2 + 1.6) = 3.6.
    const block = cad.translate(cad.makeBox(7.4, 20, 24), -3.7, 0, -12);
    const narrowTray = shellSolid(cad, block, 2, "top");
    const expectedLip = 4 * 3.0 * 19.6;
    const lid = cadLidSolid(cad, narrowTray, request("plug", { expectedLipVolume: expectedLip }));
    expect(lid).not.toBeNull();
    expect(cad.isValid(lid!)).toBe(true);
    expect(cad.getVolume(lid!)).toBeCloseTo(2 * 7.4 * 24 + expectedLip, 0);
  });

  it("rejects the exact lid when expectedLipVolume clearly disagrees (Discussion #3189)", () => {
    const tray = roundedTray();
    // Real plug lip volume on roundedTray is ~1093 mm³; passing a mismatched value rejects the exact lid.
    expect(cadLidSolid(cad, tray, request("plug", { expectedLipVolume: 500 }))).toBeNull();
    expect(cadLidSolid(cad, tray, request("plug", { expectedLipVolume: 7900 }))).toBeNull();
    expect(cadLidSolid(cad, tray, request("flat", { expectedLipVolume: 100 }))).toBeNull();
  });

  it("accepts the exact lid for plug, cap, both and magnet pockets when expectedLipVolume matches", () => {
    const tray = roundedTray();
    const ring = (w: number, d: number, r: number) => w * d - (4 - Math.PI) * r * r;
    const plugLip = 4 * (ring(55.6, 35.6, 3.8) - ring(52.4, 32.4, 2.2));
    const capRim = 4 * (ring(63.6, 43.6, 7.8) - ring(60.4, 40.4, 6.2));
    const expected: Record<"plug" | "cap" | "both", number> = {
      plug: plugLip,
      cap: capRim,
      both: plugLip + capRim,
    };
    for (const type of ["plug", "cap", "both"] as const) {
      const exact = cadLidSolid(cad, tray, request(type, { expectedLipVolume: expected[type] }));
      expect(exact, `${type} exact`).not.toBeNull();
      expect(cad.isValid(exact!)).toBe(true);
      // A small facet difference (1.5 %) still keeps the exact lid.
      const faceted = cadLidSolid(cad, tray, request(type, { expectedLipVolume: expected[type] * 0.985 }));
      expect(faceted, `${type} faceted`).not.toBeNull();
    }
    // Magnet pockets open in the plate's underside and must not change the lip volume above place.y + thickness.
    const pockets = [[-22, -12], [22, -12], [22, 12], [-22, 12]].map(([x, z]) => ({ x, z, radius: 3.1, depth: 2.2, overcut: 1 }));
    const withPockets = cadLidSolid(cad, tray, request("plug", { thickness: 3, pockets, expectedLipVolume: plugLip }));
    expect(withPockets).not.toBeNull();
    expect(cad.isValid(withPockets!)).toBe(true);
    expect(cadLidSolid(cad, tray, request("flat", { expectedLipVolume: 0 }))).not.toBeNull();
  });
});
