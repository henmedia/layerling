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
});
