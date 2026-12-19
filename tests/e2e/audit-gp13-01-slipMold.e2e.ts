import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions, type MoldOptions } from "@/lib/moldTool";

const kernel = (async () => { const k = await Module(); k.setup(); return k; })();
const scene = (body: any) => body.rotate([-90, 0, 0]);

function badEdges(solid: any) {
  const mesh = solid.getMesh();
  const ids = new Map<string, number>();
  const id = (corner: number) => {
    const o = mesh.triVerts[corner] * mesh.numProp;
    const key = [0, 1, 2].map((k) => Math.round(mesh.vertProperties[o + k] * 1e4)).join(",");
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  for (let t = 0; t < mesh.triVerts.length; t += 3) {
    const v = [id(t), id(t + 1), id(t + 2)];
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue;
    for (let e = 0; e < 3; e++) {
      const a = Math.min(v[e], v[(e + 1) % 3]);
      const b = Math.max(v[e], v[(e + 1) % 3]);
      const key = `${a},${b}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges.values()].filter((count) => count !== 2).length;
}

describe("audit gp13-01: slip mold regressions", () => {
  it("produces watertight parts (0 bad edges) with a spare on widening and concave vessels", async () => {
    const k = await kernel;
    const openCup = (() => {
      const out = new k.CrossSection([[[0, 0], [35, 0], [45, 90], [0, 90]]] as any).revolve(64);
      const inn = new k.CrossSection([[[0, 6], [30, 6], [40, 91], [0, 91]]] as any).revolve(64);
      return scene(out.subtract(inn));
    })();
    const steepBowl = (() => {
      const out = new k.CrossSection([[[0, 0], [30, 0], [55, 80], [0, 80]]] as any).revolve(64);
      const inn = new k.CrossSection([[[0, 6], [25, 6], [50, 81], [0, 81]]] as any).revolve(64);
      return scene(out.subtract(inn));
    })();
    const concaveVase = (() => {
      const out = new k.CrossSection([[[0, 0], [40, 0], [48, 30], [28, 65], [45, 110], [0, 110]]] as any).revolve(64);
      const inn = new k.CrossSection([[[0, 6], [34, 6], [42, 30], [22, 65], [39, 111], [0, 111]]] as any).revolve(64);
      return scene(out.subtract(inn));
    })();
    const cases: [string, any, Partial<MoldOptions>][] = [
      ["openCup_drop_plaster", openCup, { slipSides: 1, slipBase: false, slipMake: "plaster", spare: 30 }],
      ["openCup_drop_cases", openCup, { slipSides: 1, slipBase: false, slipMake: "cases", spare: 30 }],
      ["openCup_3sides_cases", openCup, { slipSides: 3, slipBase: true, slipBaseSeam: 8, slipMake: "cases", spare: 30 }],
      ["steepBowl_2sides_cases", steepBowl, { slipSides: 2, slipBase: false, slipMake: "cases", spare: 30 }],
      ["concaveVase_3sides_cases", concaveVase, { slipSides: 3, slipBase: true, slipBaseSeam: 10, slipMake: "cases", spare: 30 }],
    ];
    for (const [label, body, extra] of cases) {
      const opts = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "slip", gap: 30, shrinkage: 10, keySize: 12, keyFit: 0.3, wall: 4, ...extra });
      const res = moldForSolid(k, body, opts, false);
      if ("error" in res) throw new Error(`${label}: ${res.error}`);
      for (const part of res.parts) {
        expect(badEdges(part.solid), `${label} ${part.role}${part.number ?? ""}`).toBe(0);
      }
    }
  }, 120000);

  it("places vertical-split flange brackets on the upper flange when a ring prints upside down", async () => {
    const k = await kernel;
    const tallCup = (() => {
      const out = new k.CrossSection([[[0, 0], [35, 0], [45, 140], [0, 140]]] as any).revolve(64);
      const inn = new k.CrossSection([[[0, 6], [30, 6], [40, 141], [0, 141]]] as any).revolve(64);
      return scene(out.subtract(inn));
    })();
    const ceilings = (solid: any) => {
      const { min } = solid.boundingBox();
      const mesh = solid.getMesh();
      const levels = new Map<number, number>();
      for (let t = 0; t < mesh.triVerts.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((q) => { const o = mesh.triVerts[t + q] * mesh.numProp; return [0, 1, 2].map((e) => mesh.vertProperties[o + e]); });
        const twice = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (twice >= 0 || Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]) > 0.01 || a[2] < min[2] + 2) continue;
        const level = Math.round(a[2] * 20) / 20;
        levels.set(level, (levels.get(level) ?? 0) - twice / 2);
      }
      return [...levels].filter(([, area]) => area > 30).flatMap(([level]) =>
        solid.slice(level + 0.1).subtract(solid.slice(level - 0.1).offset(0.5, "Miter", 4)).decompose().map((piece: any) => {
          const points = piece.toPolygons().flat() as [number, number][];
          let across = 0;
          for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) across = Math.max(across, Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]));
          return { area: piece.area(), across };
        })).filter((piece) => piece.area > 30);
    };
    // Drop-out ring prints upside down (over = true): upper piece's flange is up in the air and needs brackets.
    const drop = moldForSolid(k, tallCup, normalizeMoldOptions({
      ...MOLD_DEFAULTS, kind: "slip", gap: 25, shrinkage: 0, plasterExpansion: 0, spare: 0,
      slipSides: 1, slipBase: false, slipMake: "cases", slipClips: "bulldog", wall: 4, slipPlate: [300, 300, 90],
    }), true);
    if ("error" in drop) throw new Error(drop.error);
    const rings = drop.parts.filter((part) => part.role === "slipDropRing");
    expect(rings.length).toBeGreaterThan(2);
    for (const ring of rings) {
      const zUp = ring.solid.rotate([90, 0, 0]);
      for (const bridge of ceilings(zUp)) expect(bridge.across, `dropRing${ring.number}-p${ring.piece}`).toBeLessThan(45);
      expect(badEdges(ring.solid), `dropRing${ring.number}-p${ring.piece} bad edges`).toBe(0);
    }
    // Normal arc prints upright (over = false): still gets brackets on its upper flange only.
    const sided = moldForSolid(k, tallCup, normalizeMoldOptions({
      ...MOLD_DEFAULTS, kind: "slip", gap: 25, shrinkage: 0, plasterExpansion: 0, spare: 0,
      slipSides: 2, slipBase: false, slipMake: "cases", slipClips: "bulldog", wall: 4, slipPlate: [300, 300, 90],
    }), true);
    if ("error" in sided) throw new Error(sided.error);
    const arcs = sided.parts.filter((part) => part.role === "slipArc" && part.number === 1);
    expect(arcs.length).toBeGreaterThan(1);
    for (const arc of arcs) {
      const zUp = arc.solid.rotate([90, 0, 0]);
      for (const bridge of ceilings(zUp)) expect(bridge.across, `arc1-p${arc.piece}`).toBeLessThan(45);
    }
  }, 120000);

  it("does not punch piece labels through thin plaster walls on small vessels", async () => {
    const k = await kernel;
    const tiny = scene(k.Manifold.cylinder(15, 5, 6, 48));
    for (const gap of [3, 5, 8]) {
      const opts = normalizeMoldOptions({
        ...MOLD_DEFAULTS, kind: "slip", gap, shrinkage: 0, plasterExpansion: 0, spare: 10,
        keys: false, slipSides: 3, slipBase: false, slipStraps: false, slipMake: "plaster",
      });
      const res = moldForSolid(k, tiny, opts, false);
      if ("error" in res) throw new Error(`gap=${gap}: ${res.error}`);
      for (const part of res.parts) {
        const bodies = part.solid.decompose().filter((p: any) => p.volume() > 0).length;
        expect(bodies, `gap=${gap} ${part.role}${part.number ?? ""}`).toBe(1);
        expect(badEdges(part.solid), `gap=${gap} ${part.role}${part.number ?? ""} bad edges`).toBe(0);
      }
    }
  }, 120000);

  it("still makes a mould when the base seam is set above the vessel", async () => {
    const k = await kernel;
    const cup = scene(k.Manifold.cylinder(40, 20, 20, 64));
    for (const slipBaseSeam of [38, 60, 200]) {
      const opts = normalizeMoldOptions({
        ...MOLD_DEFAULTS, kind: "slip", gap: 10, shrinkage: 0, plasterExpansion: 0, spare: 10,
        keys: false, slipSides: 2, slipBase: true, slipBaseSeam, slipStraps: false, slipMake: "plaster",
      });
      const res = moldForSolid(k, cup, opts, false);
      if ("error" in res) throw new Error(`seam=${slipBaseSeam}: ${res.error}`);
      expect(res.parts.length, `seam=${slipBaseSeam}`).toBeGreaterThan(2);
      for (const part of res.parts) expect(badEdges(part.solid), `seam=${slipBaseSeam} ${part.role}${part.number ?? ""}`).toBe(0);
    }
  }, 120000);
});
