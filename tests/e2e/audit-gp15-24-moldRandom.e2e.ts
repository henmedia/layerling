import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, moldForSolid, normalizeMoldOptions, type MoldOptions } from "@/lib/moldTool";

type Solid = { delete?: () => void };
type Kernel = Awaited<ReturnType<typeof loadKernel>>;
type Body = ReturnType<Kernel["Manifold"]["cube"]>;

const kernelPromise = (async () => {
  const m = await Module();
  m.setup();
  return m;
})();

async function loadKernel() {
  return kernelPromise;
}

function toScene(body: Body, created: Solid[]): Body {
  const turned = body.rotate([-90, 0, 0]);
  created.push(turned);
  return turned;
}

function badEdges(solid: Body): number {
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
  let bad = 0;
  for (const count of edges.values()) if (count !== 2) bad += 1;
  return bad;
}

function overlap(a: Body, b: Body): number {
  const both = a.intersect(b);
  const v = both.volume();
  both.delete();
  return v;
}

describe("audit gp15-24: mold and slip mold regressions", () => {
  it("keeps slip side-seam keys clear of the base piece when slipBaseSeam is near or above the vessel rim", async () => {
    const k = await loadKernel();
    const created: Solid[] = [];
    try {
      const cyl = k.Manifold.cylinder(18, 20, 20, 32);
      created.push(cyl);
      const master = toScene(cyl, created);
      for (const slipBaseSeam of [15, 23, 60]) {
        const opts = normalizeMoldOptions({
          ...MOLD_DEFAULTS,
          kind: "slip",
          gap: 24,
          shrinkage: 0,
          plasterExpansion: 0,
          spare: 25,
          keys: true,
          keySize: 10,
          keyFit: 0.3,
          slipSides: 2,
          slipBase: true,
          slipBaseSeam,
          slipMake: "plaster",
          slipStraps: false,
        });
        const res = moldForSolid(k, master, opts, false);
        if ("error" in res) throw new Error(`seam=${slipBaseSeam}: ${res.error}`);
        res.parts.forEach((p) => created.push(p.solid));
        for (const p of res.parts) {
          expect(badEdges(p.solid), `seam=${slipBaseSeam} ${p.role}${p.number ?? ""}`).toBe(0);
        }
        for (let a = 0; a < res.parts.length; a++) {
          for (let b = a + 1; b < res.parts.length; b++) {
            expect(
              overlap(res.parts[a].solid, res.parts[b].solid),
              `seam=${slipBaseSeam} ${res.parts[a].role}${res.parts[a].number ?? ""} x ${res.parts[b].role}${res.parts[b].number ?? ""}`,
            ).toBeLessThan(0.01);
          }
        }
      }
    } finally {
      created.forEach((s) => s.delete?.());
    }
  });

  it("produces a watertight relief die punch (0 bad edges) on tapered as-is masters", async () => {
    const k = await loadKernel();
    const created: Solid[] = [];
    try {
      for (const [label, rBot, rTop, h] of [
        ["tapered", 21, 6, 39],
        ["gentleTaper", 27, 22, 19],
        ["straight", 20, 20, 12],
      ] as const) {
        const cyl = k.Manifold.cylinder(h, rBot, rTop, 36);
        created.push(cyl);
        const master = toScene(cyl, created);
        const opts = normalizeMoldOptions({
          ...MOLD_DEFAULTS,
          kind: "die",
          dieMode: "relief",
          material: 0.71,
          depth: 6.3,
          base: 6.6,
          pins: true,
          pinDiameter: 5.5,
          pinFit: 0.41,
        });
        const res = moldForSolid(k, master, opts, false);
        if ("error" in res) throw new Error(`${label}: ${res.error}`);
        res.parts.forEach((p) => created.push(p.solid));
        for (const p of res.parts) {
          expect(badEdges(p.solid), `${label} ${p.role}`).toBe(0);
          expect(p.solid.status(), `${label} ${p.role}`).toBe("NoError");
        }
      }
    } finally {
      created.forEach((s) => s.delete?.());
    }
  });

  it("builds a two-part contour shell with free direction without exponential vertex blowup", async () => {
    const k = await loadKernel();
    const created: Solid[] = [];
    try {
      const box = k.Manifold.cube([33, 25, 34], true).translate([292, 44, 17]);
      created.push(box);
      const master = toScene(box, created);
      const opts = normalizeMoldOptions({
        ...MOLD_DEFAULTS,
        kind: "twoPart",
        wall: 4.8,
        shrinkage: 10,
        keys: true,
        keySize: 6,
        keyFit: 0.41,
        sprue: false,
        vents: true,
        direction: "free",
        openTilt: 51,
        openTurn: -122,
        outer: "shell",
        prySlots: true,
        screws: true,
      });
      const t0 = performance.now();
      const res = moldForSolid(k, master, opts, false);
      const elapsed = performance.now() - t0;
      if ("error" in res) throw new Error(res.error);
      res.parts.forEach((p) => created.push(p.solid));
      // Before simplifying contourHalf layers, this case took ~70 s and produced >200,000 triangles.
      expect(elapsed).toBeLessThan(10_000);
      expect(res.parts).toHaveLength(2);
      for (const p of res.parts) {
        expect(p.solid.numTri()).toBeLessThan(20_000);
        expect(badEdges(p.solid)).toBe(0);
      }
      expect(overlap(res.parts[0].solid, res.parts[1].solid)).toBeLessThan(0.01);
    } finally {
      created.forEach((s) => s.delete?.());
    }
  });
});
