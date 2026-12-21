import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions, type MoldOptions } from "@/lib/moldTool";
import { slipMold } from "@/lib/slipMold";

const kernel = (async () => { const k = await Module(); k.setup(); return k; })();
const scene = (body: any) => body.rotate([-90, 0, 0]);

async function pot() {
  const k = await kernel;
  const bead = Array.from({ length: 13 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * i) / 12;
    return [65 + 6 * Math.cos(a), 112 + 6 * Math.sin(a)];
  });
  const outside = new k.CrossSection([[[0, 4], [44.6, 4], [45, 0], [50, 0], [64, 106], ...bead, [64, 120], [0, 120]]] as any).revolve(64);
  const inside = new k.CrossSection([[[0, 10], [44, 10], [58, 120.5], [0, 120.5]]] as any).revolve(64);
  return { k, body: scene(outside.subtract(inside)) };
}

function badEdges(solid: any) {
  const mesh = solid.getMesh();
  const ids = new Map<string, number>();
  const id = (corner: number) => {
    const o = mesh.triVerts[corner] * mesh.numProp;
    const key = [0, 1, 2].map((c) => Math.round(mesh.vertProperties[o + c] * 1e4)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const v = [id(t), id(t + 1), id(t + 2)];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    for (let e = 0; e < 3; e += 1) {
      const a = Math.min(v[e], v[(e + 1) % 3]);
      const b = Math.max(v[e], v[(e + 1) % 3]);
      const key = `${a},${b}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges.values()].filter((count) => count !== 2).length;
}

function bodies(solid: any) {
  return solid.decompose().filter((part: any) => part.volume() > 0).length;
}

function projectionHoleAreas(solid: any) {
  const proj = solid.project();
  const polys = proj.toPolygons() as unknown as [number, number][][];
  proj.delete?.();
  return polys
    .map((poly) => {
      let area = 0;
      for (let i = 0; i < poly.length; i += 1) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        area += (a[0] * b[1] - b[0] * a[1]) / 2;
      }
      return area;
    })
    .filter((area) => area < -1e-4)
    .map((area) => -area);
}

describe("audit gp29-03: slip mold thick base, split plates, and clip counts", () => {
  it("keeps split base plate lap joints clear of base key sockets so no daylight through-hole opens", async () => {
    const { k, body } = await pot();
    const cases: Array<[string, Partial<MoldOptions>]> = [
      ["2 sides turn 5° thick", { slipSides: 2, slipTurn: 5, keySize: 12, wall: 4, slipPlate: [170, 170, 0], slipThickBase: true }],
      ["3 sides turn 6° thick", { slipSides: 3, slipTurn: 6, keySize: 12, wall: 4, slipPlate: [190, 190, 0], slipThickBase: true }],
      ["2 sides turn 5° key 20 thick", { slipSides: 2, slipTurn: 5, keySize: 20, wall: 4, slipPlate: [170, 170, 0], slipThickBase: true }],
      ["2 sides turn 5° bossed", { slipSides: 2, slipTurn: 5, keySize: 12, wall: 4, slipPlate: [170, 170, 0], slipThickBase: false }],
      ["5 sides dense 6-way split", { slipSides: 5, slipTurn: 0, keySize: 16, wall: 4, slipPlate: [145, 145, 0], slipThickBase: true }],
      // Case already handled cleanly before the fix: stays intact and watertight.
      ["3 sides turn 0° unchanged good case", { slipSides: 3, slipTurn: 0, keySize: 12, wall: 4, slipPlate: [170, 170, 0], slipThickBase: true }],
    ];
    for (const [label, extra] of cases) {
      const opts = normalizeMoldOptions({
        ...MOLD_DEFAULTS,
        kind: "slip",
        gap: 30,
        shrinkage: 8,
        keyFit: 0.3,
        slipBase: true,
        keys: true,
        slipMake: "cases",
        slipClips: "printed",
        ...extra,
      });
      const res = moldForSolid(k, body, opts, false);
      if ("error" in res) throw new Error(`${label}: ${res.error}`);
      const plates = res.parts.filter((part) => part.role === "slipBasePlate").map((part) => part.solid.rotate([90, 0, 0]));
      const plateSizes = res.slip!.cases!.sizes.filter((size) => size.name === "basePlate");
      expect(plates.length, `${label} split`).toBeGreaterThan(1);
      for (const size of plateSizes) {
        expect(Math.max(size.x, size.y), `${label} piece ${size.piece} fits plate`).toBeLessThanOrEqual(opts.slipPlate[0]);
      }
      for (let i = 0; i < plates.length; i += 1) {
        expect(bodies(plates[i]), `${label} piece ${i + 1} bodies`).toBe(1);
        expect(badEdges(plates[i]), `${label} piece ${i + 1} bad edges`).toBe(0);
        for (let j = i + 1; j < plates.length; j += 1) {
          expect(plates[i].intersect(plates[j]).volume(), `${label} overlap ${i + 1}/${j + 1}`).toBeLessThan(0.05);
        }
      }
      const assembled = k.Manifold.union(plates);
      expect(projectionHoleAreas(assembled), `${label} daylight through-holes`).toEqual([]);
      assembled.delete?.();
      plates.forEach((p) => p.delete?.());
      res.parts.forEach((p) => p.solid.delete?.());
    }
  }, 120000);

  it("keeps default straight Math.PI / 2 base-plate cuts unchanged when no through-hole opens", async () => {
    const { k, body } = await pot();
    const upright = body.rotate([90, 0, 0]);
    const soundCases: Array<[string, { sides: number; turn: number; keySize: number; caseWall: number; plate: [number, number, number]; thickBase: boolean }]> = [
      ["2 sides turn 0 key 6 wall 2 plate 120 thick (socket on butt cut s=0)", { sides: 2, turn: 0, keySize: 6, caseWall: 2, plate: [120, 120, 0], thickBase: true }],
      ["3 sides turn 0 key 12 wall 8 plate 200 bossed (socket on butt cut s=0)", { sides: 3, turn: 0, keySize: 12, caseWall: 8, plate: [200, 200, 0], thickBase: false }],
      ["3 sides turn 5 key 6 wall 8 plate 170 bossed (shallow socket below plateMid)", { sides: 3, turn: 5, keySize: 6, caseWall: 8, plate: [170, 170, 0], thickBase: false }],
    ];
    try {
      for (const [label, extra] of soundCases) {
        const created: { delete?: () => void }[] = [];
        try {
          const res = slipMold(k, created, upright, {
            base: true,
            baseSeam: 8,
            clayShrinkage: 8,
            plasterExpansion: 0.21,
            plaster: 30,
            spare: 30,
            keys: true,
            keyFit: 0.3,
            make: "cases",
            clips: "printed",
            fitTest: false,
            play: 0.25,
            straps: true,
            spout: false,
            ...extra,
          });
          const plates = res.parts.filter((part) => part.name === "basePlate");
          expect(plates.length, `${label} split`).toBeGreaterThan(1);
          const step = 360 / plates.length;
          plates.forEach((part, idx) => {
            expect(part.turn?.[0], `${label} piece ${idx + 1} turn[0]`).toBe(180);
            expect(part.turn?.[1], `${label} piece ${idx + 1} turn[1]`).toBe(0);
            expect(part.turn?.[2], `${label} piece ${idx + 1} straight Math.PI/2 cut`).toBeCloseTo(180 + (idx + 0.5) * step, 6);
          });
          const assembled = k.Manifold.union(plates.map((part) => part.solid));
          expect(projectionHoleAreas(assembled), `${label} daylight through-holes`).toEqual([]);
          assembled.delete?.();
        } finally {
          created.forEach((item) => item.delete?.());
        }
      }
    } finally {
      upright.delete?.();
      body.delete?.();
    }
  }, 120000);

  it("includes split-ring clips in report.cases.perCase", async () => {
    const { k, body } = await pot();
    const run = (extra: Partial<MoldOptions>) => {
      const res = moldForSolid(
        k,
        body,
        normalizeMoldOptions({
          ...MOLD_DEFAULTS,
          kind: "slip",
          gap: 30,
          shrinkage: 8,
          keySize: 12,
          wall: 4,
          slipMake: "cases",
          slipClips: "printed",
          ...extra,
        }),
        false,
      );
      if ("error" in res) throw new Error(res.error);
      res.parts.forEach((p) => p.solid.delete?.());
      return res.slip!.cases!;
    };
    // Single drop-out case split across a small plate: total clips and perCase must agree.
    const splitDrop = run({ slipSides: 1, slipBase: false, slipPlate: [100, 100, 0] });
    expect(splitDrop.clips).toBeGreaterThan(14);
    expect(splitDrop.perCase).toBe(splitDrop.clips);
    // Unsplit single drop-out case keeps its previous clip counts.
    const wholeDrop = run({ slipSides: 1, slipBase: false, slipPlate: [256, 256, 0] });
    expect(wholeDrop.perCase).toBe(wholeDrop.clips);
    // Tall base ring split vertically: base case clip count includes vertical-split clips.
    const tallBase = run({ slipSides: 1, slipBase: true, slipBaseSeam: 80, slipPlate: [256, 256, 50] });
    expect(tallBase.perCase).toBeGreaterThanOrEqual(24);
  }, 60000);

  it("does not chop an XY-fitting base plate into 8 pieces when only its height exceeds plateHigh", async () => {
    const { k, body } = await pot();
    const run = (extra: Partial<MoldOptions>) => {
      const res = moldForSolid(
        k,
        body,
        normalizeMoldOptions({
          ...MOLD_DEFAULTS,
          kind: "slip",
          gap: 30,
          shrinkage: 8,
          slipSides: 3,
          slipBase: true,
          keys: true,
          keySize: 12,
          wall: 4,
          slipMake: "cases",
          slipClips: "printed",
          slipThickBase: true,
          ...extra,
        }),
        false,
      );
      if ("error" in res) throw new Error(res.error);
      res.parts.forEach((p) => p.solid.delete?.());
      return res.slip!.cases!.sizes.filter((s) => s.name === "basePlate");
    };
    // Fits 256×256 in XY, only Z (~92.2 mm) exceeds plateHigh (90 mm): must stay 1 piece.
    const tallFitsXY = run({ slipBaseSeam: 85, slipPlate: [256, 256, 90] });
    expect(tallFitsXY).toHaveLength(1);
    expect(tallFitsXY[0].z).toBeGreaterThan(90);
    // Oversized in XY AND taller than plateHigh: splits to minimum XY count (5), not 8.
    const tallOversizedXY = run({ slipBaseSeam: 85, slipPlate: [170, 170, 90] });
    expect(tallOversizedXY).toHaveLength(5);
    for (const piece of tallOversizedXY) {
      expect(Math.max(piece.x, piece.y)).toBeLessThanOrEqual(170);
    }
    // Normal height within plateHigh still splits the same way when XY exceeds plate.
    const normalOversizedXY = run({ slipBaseSeam: 8, slipPlate: [170, 170, 200] });
    expect(normalOversizedXY).toHaveLength(5);
  }, 60000);
});
