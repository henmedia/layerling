import { describe, expect, it } from "vitest";
import { sketchProfileFromDxf } from "@/lib/dxfImport";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

function dxf(sections: { header?: string[]; tables?: string[]; blocks?: string[]; entities: string[] }) {
  const parts: string[] = [];
  if (sections.header) parts.push("0", "SECTION", "2", "HEADER", ...sections.header, "0", "ENDSEC");
  if (sections.tables) parts.push("0", "SECTION", "2", "TABLES", ...sections.tables, "0", "ENDSEC");
  if (sections.blocks) parts.push("0", "SECTION", "2", "BLOCKS", ...sections.blocks, "0", "ENDSEC");
  parts.push("0", "SECTION", "2", "ENTITIES", ...sections.entities, "0", "ENDSEC", "0", "EOF", "");
  return parts.join("\n");
}

function sampleProfile(profile: SketchProfile, steps = 16): Array<{ x: number; z: number }> {
  const byId = new Map(profile.points.map((p) => [p.id, p]));
  const out: Array<{ x: number; z: number }> = [];
  for (const seg of profile.segments) {
    const a = byId.get(seg.startId)!;
    const b = byId.get(seg.endId)!;
    if (seg.kind !== "bezier" || !a.handleOut || !b.handleIn) {
      out.push({ x: a.x, z: a.z }, { x: b.x, z: b.z });
      continue;
    }
    const c1 = a.handleOut;
    const c2 = b.handleIn;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const u = 1 - t;
      out.push({
        x: u * u * u * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * b.x,
        z: u * u * u * a.z + 3 * u * u * t * c1.z + 3 * u * t * t * c2.z + t * t * t * b.z,
      });
    }
  }
  return out;
}

function circleEntity(cx: number, cy: number, r: number, layer = "0", extra: string[] = []) {
  return ["0", "CIRCLE", "8", layer, "10", String(cx), "20", String(cy), "40", String(r), ...extra];
}

function rectLwPolyline(x: number, y: number, w: number, h: number, layer = "0", extra: string[] = []) {
  return [
    "0", "LWPOLYLINE", "8", layer, "90", "4", "70", "1", ...extra,
    "10", String(x), "20", String(y),
    "10", String(x + w), "20", String(y),
    "10", String(x + w), "20", String(y + h),
    "10", String(x), "20", String(y + h),
  ];
}

describe("gp48-25: DXF hand-verified geometry, units, blocks, bulges, splines, ellipses, extrusion, layers, and tiny gaps", () => {
  it.each([
    ["no $INSUNITS (unitless -> mm)", undefined, 50, 30, null, true],
    ["$INSUNITS=0 (unitless -> mm)", 0, 50, 30, null, true],
    ["$INSUNITS=4 (mm)", 4, 50, 30, null, false],
    ["$INSUNITS=5 (cm -> 10x mm)", 5, 500, 300, "cm", false],
    ["$INSUNITS=1 (in -> 25.4x mm)", 1, 50 * 25.4, 30 * 25.4, "in", false],
    ["$INSUNITS=2 (ft -> 304.8x mm)", 2, 50 * 304.8, 30 * 304.8, "ft", false],
    ["$INSUNITS=6 (m -> 1000x mm)", 6, 50000, 30000, "m", false],
  ])("scales %s accurately", (_label, code, expectedW, expectedD, expectedUnit, expectedUnitless) => {
    const text = dxf({
      header: code !== undefined ? ["9", "$INSUNITS", "70", String(code)] : undefined,
      entities: rectLwPolyline(0, 0, 50, 30),
    });
    const res = sketchProfileFromDxf(text);
    expect(res.width).toBeCloseTo(expectedW, 4);
    expect(res.depth).toBeCloseTo(expectedD, 4);
    expect(res.unit).toBe(expectedUnit);
    expect(res.unitless).toBe(expectedUnitless);
  });

  it("reads blocks with non-zero base point, nested rotation/non-uniform scale/mirror, and array offsets", () => {
    const text = dxf({
      header: ["9", "$INSUNITS", "70", "4"],
      blocks: [
        // Block with base point (10, 5) containing a 20x10 rect at (10..30, 5..15) -> local (0..20, 0..10)
        "0", "BLOCK", "2", "TAB", "10", "10", "20", "5",
        ...rectLwPolyline(10, 5, 20, 10),
        "0", "ENDBLK",
      ],
      entities: [
        // Insert 1: at (0,0), scale (1,1) -> x in [0, 20], y in [0, 10]
        "0", "INSERT", "8", "0", "2", "TAB", "10", "0", "20", "0",
        // Insert 2: mirrored sx=-1 at (0,0) -> x in [-20, 0], y in [0, 10]
        "0", "INSERT", "8", "0", "2", "TAB", "10", "0", "20", "0", "41", "-1", "42", "1",
        // Insert 3: rotated 90 deg at (50, 0), scaled (2, 1) -> local (0..40, 0..10) rotated 90 -> (-10..0, 0..40) + (50, 0) = (40..50, 0..40)
        "0", "INSERT", "8", "0", "2", "TAB", "10", "50", "20", "0", "41", "2", "42", "1", "50", "90",
      ],
    });
    const res = sketchProfileFromDxf(text);
    expect(res.outlines).toBe(3);
    // Hand-worked bounds: x from -20 to 50 (width 70), y from 0 to 40 (depth 40).
    expect(res.width).toBeCloseTo(70, 4);
    expect(res.depth).toBeCloseTo(40, 4);
  });

  it("reads LWPOLYLINE and heavy POLYLINE bulges (positive, negative, >180 deg, 2-vertex circle)", () => {
    // 2-vertex closed LWPOLYLINE circle of diameter 20 (bulge = 1 on both vertices)
    const twoVertexCircle = dxf({
      entities: [
        "0", "LWPOLYLINE", "8", "0", "90", "2", "70", "1",
        "10", "0", "20", "0", "42", "1",
        "10", "20", "20", "0", "42", "1",
      ],
    });
    const c = sketchProfileFromDxf(twoVertexCircle);
    expect(c.outlines).toBe(1);
    expect(c.width).toBeCloseTo(20, 4);
    expect(c.depth).toBeCloseTo(20, 4);

    // Heavy R12 POLYLINE with bulge > 1 (+2 on chord 10: sagitta = 10 below y=0 -> total height 10 + 10 = 20, width = 2 * radius = 12.5)
    // Radius = (5^2 + 10^2) / (2*10) = 6.25, center = (5, -3.75), x spans [5 - 6.25, 5 + 6.25] = [-1.25, 11.25] -> width 12.5
    // y spans [-10, 10] -> depth 20
    const heavyBulge = dxf({
      entities: [
        "0", "POLYLINE", "8", "0", "66", "1", "70", "1",
        "0", "VERTEX", "8", "0", "10", "0", "20", "0", "42", "2",
        "0", "VERTEX", "8", "0", "10", "10", "20", "0",
        "0", "VERTEX", "8", "0", "10", "10", "20", "10",
        "0", "VERTEX", "8", "0", "10", "0", "20", "10",
        "0", "SEQEND",
      ],
    });
    const hb = sketchProfileFromDxf(heavyBulge);
    expect(hb.outlines).toBe(1);
    expect(hb.width).toBeCloseTo(12.5, 3);
    expect(hb.depth).toBeCloseTo(20, 3);
  });

  it("reads rational NURBS SPLINE circles accurately even when weight 41=1 is omitted (sparse weights)", () => {
    const s = Math.SQRT1_2;
    const ctrl: Array<[number, number, number | null]> = [
      [10, 0, null], [10, 10, s], [0, 10, null], [-10, 10, s],
      [-10, 0, null], [-10, -10, s], [0, -10, null], [10, -10, s], [10, 0, null],
    ];
    const knots = [0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 4];
    const sparseSpline = dxf({
      entities: [
        "0", "SPLINE", "8", "0", "70", "5", "71", "2", "72", String(knots.length), "73", String(ctrl.length),
        ...knots.flatMap((k) => ["40", String(k)]),
        ...ctrl.flatMap(([x, y, w]) => ["10", String(x), "20", String(y), ...(w !== null ? ["41", String(w)] : [])]),
      ],
    });
    const res = sketchProfileFromDxf(sparseSpline);
    expect(res.outlines).toBe(1);
    expect(res.width).toBeCloseTo(20, 3);
    expect(res.depth).toBeCloseTo(20, 3);
    // Every sampled point must lie on the circle of radius 10 (without sparse weights, 45-deg radius was 10.607!).
    const pts = sampleProfile(res.profile);
    const radii = pts.map((p) => Math.hypot(p.x, p.z));
    expect(Math.min(...radii)).toBeGreaterThan(9.99);
    expect(Math.max(...radii)).toBeLessThan(10.01);
  });

  it("computes rotated ELLIPSE bounding box against analytical formula", () => {
    // Semi-major a=10 at 30 deg, semi-minor b=5 (ratio 0.5):
    // halfW = sqrt((10 cos 30)^2 + (5 sin 30)^2) = sqrt(75 + 6.25) = sqrt(81.25) = 9.013878
    // halfD = sqrt((10 sin 30)^2 + (5 cos 30)^2) = sqrt(25 + 18.75) = sqrt(43.75) = 6.614378
    const rad = Math.PI / 6;
    const text = dxf({
      entities: [
        "0", "ELLIPSE", "8", "0",
        "10", "0", "20", "0",
        "11", String(10 * Math.cos(rad)), "21", String(10 * Math.sin(rad)),
        "40", "0.5", "41", "0", "42", String(Math.PI * 2),
      ],
    });
    const res = sketchProfileFromDxf(text);
    expect(res.outlines).toBe(1);
    expect(res.width).toBeCloseTo(2 * Math.sqrt(81.25), 2);
    expect(res.depth).toBeCloseTo(2 * Math.sqrt(43.75), 2);
  });

  it("mirrors OCS entities (CIRCLE, LWPOLYLINE, INSERT) with extrusion (0,0,-1)", () => {
    const down = ["210", "0", "220", "0", "230", "-1"];
    const text = dxf({
      blocks: [
        "0", "BLOCK", "2", "PIN", "10", "0", "20", "0",
        ...circleEntity(0, 0, 2),
        "0", "ENDBLK",
      ],
      entities: [
        // Reference circle at WCS x=0, y=0, r=5 -> x in [-5, 5]
        ...circleEntity(0, 0, 5),
        // Mirrored circle at OCS (20, 0), r=3 -> WCS (-20, 0) -> x in [-23, -17]
        ...circleEntity(20, 0, 3, "0", down),
        // Mirrored INSERT at OCS (-30, 0) -> WCS (+30, 0), r=2 -> x in [28, 32]
        "0", "INSERT", "8", "0", "2", "PIN", "10", "-30", "20", "0", ...down,
      ],
    });
    const res = sketchProfileFromDxf(text);
    expect(res.outlines).toBe(3);
    // Total x span: -23 to +32 = 55 mm!
    expect(res.width).toBeCloseTo(55, 3);
    expect(res.depth).toBeCloseTo(10, 3);
  });

  it("skips layers that are off (negative colour 62) or frozen (flag 70 & 1), while preserving block layer-0 inheritance", () => {
    const layer = (name: string, color: number, flags: number) => ["0", "LAYER", "2", name, "62", String(color), "70", String(flags)];
    const text = dxf({
      tables: [
        "0", "TABLE", "2", "LAYER",
        ...layer("0", -7, 0),          // layer 0 switched OFF
        ...layer("CUT", 7, 0),         // visible
        ...layer("OFF_L", -3, 0),      // switched off
        ...layer("FRZ_L", 7, 1),       // frozen
        ...layer("FRZ_LOCK", 7, 5),    // frozen + locked
        "0", "ENDTAB",
      ],
      blocks: [
        "0", "BLOCK", "2", "HOLE_BLK", "10", "0", "20", "0",
        ...circleEntity(0, 0, 4, "0"), // layer 0 inside block inherits INSERT's layer!
        "0", "ENDBLK",
      ],
      entities: [
        ...rectLwPolyline(0, 0, 40, 20, "CUT"),
        ...rectLwPolyline(0, 0, 200, 200, "off_l"),     // case-insensitive off
        ...rectLwPolyline(0, 0, 150, 150, "FRZ_L"),     // frozen
        ...rectLwPolyline(0, 0, 120, 120, "FRZ_LOCK"),  // frozen + locked
        "0", "INSERT", "8", "CUT", "2", "HOLE_BLK", "10", "20", "20", "10",     // visible via CUT!
        "0", "INSERT", "8", "FRZ_L", "2", "HOLE_BLK", "10", "80", "20", "10",   // hidden via frozen INSERT layer!
      ],
    });
    const res = sketchProfileFromDxf(text);
    expect(res.outlines).toBe(2); // CUT rect + HOLE_BLK on CUT
    expect(res.width).toBeCloseTo(40, 4);
    expect(res.depth).toBeCloseTo(20, 4);
    expect(res.parts.roundHoles).toHaveLength(1);
    expect(res.parts.roundHoles[0].diameter).toBeCloseTo(8, 4);
  });

  it("bridges tiny gaps (<= 0.01 mm) in mm and inch outlines and leaves larger gaps (> 0.01 mm) open", () => {
    const line = (x1: number, y1: number, x2: number, y2: number) =>
      ["0", "LINE", "8", "0", "10", String(x1), "20", String(y1), "11", String(x2), "21", String(y2)];
    // 50x30 mm rectangle with 0.006 mm gap at each corner
    const tinyGapMm = dxf({
      header: ["9", "$INSUNITS", "70", "4"],
      entities: [
        ...line(0, 0, 50, 0),
        ...line(50.006, 0, 50.006, 30),
        ...line(50, 30.006, 0, 30.006),
        ...line(-0.006, 30, -0.006, 0),
      ],
    });
    const mmRes = sketchProfileFromDxf(tinyGapMm);
    expect(mmRes.outlines).toBe(1);
    expect(mmRes.openLeftOut).toBe(0);
    expect(mmRes.width).toBeCloseTo(50, 1);
    expect(mmRes.depth).toBeCloseTo(30, 1);

    // 2x1 in rectangle with 0.0002 in (= 0.00508 mm <= 0.01 mm) gap
    const tinyGapIn = dxf({
      header: ["9", "$INSUNITS", "70", "1"],
      entities: [
        ...line(0, 0, 2, 0),
        ...line(2.0002, 0, 2.0002, 1),
        ...line(2, 1, 0, 1),
        ...line(0, 1, 0, 0),
      ],
    });
    const inRes = sketchProfileFromDxf(tinyGapIn);
    expect(inRes.outlines).toBe(1);
    expect(inRes.openLeftOut).toBe(0);
    expect(inRes.width).toBeCloseTo(50.8, 1);
    expect(inRes.depth).toBeCloseTo(25.4, 1);

    // 0.05 mm gap (> 0.01 mm tolerance) must stay open alongside a closed circle
    const bigGap = dxf({
      entities: [
        ...circleEntity(0, 0, 5),
        ...line(20, 0, 40, 0),
        ...line(40.05, 0, 40.05, 20),
        ...line(40.05, 20, 20, 20),
        ...line(20, 20, 20, 0),
      ],
    });
    const bigRes = sketchProfileFromDxf(bigGap);
    expect(bigRes.outlines).toBe(1);
    expect(bigRes.openLeftOut).toBeGreaterThan(0);
  });
});
