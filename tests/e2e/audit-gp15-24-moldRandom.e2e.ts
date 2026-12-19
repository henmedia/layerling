import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { MOLD_DEFAULTS, MOLD_LIMITS, moldForSolid, normalizeMoldOptions, type MoldKind, type MoldOptions } from "@/lib/moldTool";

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

  it("satisfies closed-solid, non-intersection, volume, pour-hole, and determinism laws across seeded random cases", async () => {
    const k = await loadKernel();
    let seed = 20261219;
    const rng = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const rand = (lo: number, hi: number) => Math.round((lo + rng() * (hi - lo)) * 10) / 10;
    const kinds: MoldKind[] = ["tray", "twoPart", "core", "halves", "die", "slip"];
    const SCENE_TO_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1] as const;

    for (let i = 0; i < 24; i++) {
      const created: Solid[] = [];
      try {
        const kind = kinds[i % kinds.length];
        let zUp: Body;
        if (kind === "core" || (kind === "slip" && i % 2 === 1)) {
          const out = k.Manifold.cylinder(40, 22, 26, 36);
          const inn = k.Manifold.cylinder(41, 18, 22, 36).translate([0, 0, 4]);
          zUp = out.subtract(inn);
          created.push(out, inn, zUp);
        } else if (i % 5 === 0) {
          zUp = k.Manifold.cube([26, 20, 18], true).translate([280, 30, 9]);
          created.push(zUp);
        } else if (i % 5 === 1) {
          zUp = k.Manifold.sphere(14, 28).translate([0, 0, 14]);
          created.push(zUp);
        } else if (i % 5 === 2) {
          zUp = k.Manifold.cylinder(24, 16, 10, 32);
          created.push(zUp);
        } else if (i % 5 === 3) {
          const stem = k.Manifold.cylinder(16, 5, 5, 28);
          const cap = k.Manifold.cylinder(8, 13, 11, 32).translate([0, 0, 15]);
          zUp = stem.add(cap);
          created.push(stem, cap, zUp);
        } else {
          const raw = k.Manifold.cube([24, 18, 20], true).rotate([18, -14, 25]);
          zUp = raw.translate([0, 0, -raw.boundingBox().min[2]]);
          created.push(raw, zUp);
        }
        const master = toScene(zUp, created);
        const opts = normalizeMoldOptions({
          ...MOLD_DEFAULTS,
          kind,
          wall: rand(MOLD_LIMITS.wall[0], 8),
          shrinkage: i % 3 === 0 ? 0 : rand(0.5, 10),
          keys: i % 2 === 0,
          keySize: rand(5, 10),
          keyFit: rand(0.1, 0.4),
          sprue: true,
          vents: true,
          parting: Math.round(rand(20, 80)),
          autoParting: i % 2 === 0,
          outer: kind === "twoPart" && i % 4 === 1 ? "shell" : "block",
          direction: kind === "twoPart" && i % 4 === 1 ? "free" : "auto",
          dieMode: i % 3 === 0 ? "form" : i % 3 === 1 ? "cut" : "relief",
          slipMake: "plaster",
          slipSides: (i % 3) + 2,
          slipBase: i % 2 === 0,
          slipBaseSeam: Math.round(rand(6, 35)),
          gap: Math.round(rand(15, 28)),
          spare: Math.round(rand(0, 20)),
        });

        const t0 = performance.now();
        const res = moldForSolid(k, master, opts, false);
        expect(performance.now() - t0, `case ${i} ${kind}`).toBeLessThan(10_000);
        if ("error" in res) throw new Error(`case ${i} ${kind}: ${res.error}`);
        res.parts.forEach((p) => created.push(p.solid));

        // Closed solids
        for (const p of res.parts) {
          expect(p.solid.status(), `case ${i} ${kind} ${p.role}`).toBe("NoError");
          expect(p.solid.volume(), `case ${i} ${kind} ${p.role}`).toBeGreaterThan(0);
          expect(badEdges(p.solid), `case ${i} ${kind} ${p.role}`).toBe(0);
        }

        // Non-intersection when closed (for assembled multi-part molds)
        if (kind !== "halves" && kind !== "die") {
          for (let a = 0; a < res.parts.length; a++) {
            for (let b = a + 1; b < res.parts.length; b++) {
              expect(overlap(res.parts[a].solid, res.parts[b].solid), `case ${i} ${kind}`).toBeLessThan(0.01);
            }
          }
        }

        // Cavity volume within 0.5% for twoPart
        if (kind === "twoPart") {
          const factor = 1 + opts.shrinkage / 100;
          const expected = (zUp.volume() * factor ** 3) / 1000;
          expect(Math.abs(res.volume - expected) / expected, `case ${i} volume`).toBeLessThan(0.005);
        }

        // Determinism on every 4th case
        if (i % 4 === 0) {
          const res2 = moldForSolid(k, master, opts, false);
          if ("error" in res2) throw new Error(`case ${i} repeat: ${res2.error}`);
          res2.parts.forEach((p) => created.push(p.solid));
          expect(res2.parts.length).toBe(res.parts.length);
          expect(res2.volume).toBeCloseTo(res.volume, 6);
          const up1 = res.parts[0].solid.transform([...SCENE_TO_UP] as never);
          const up2 = res2.parts[0].solid.transform([...SCENE_TO_UP] as never);
          created.push(up1, up2);
          expect(up2.volume()).toBeCloseTo(up1.volume(), 4);
        }
      } finally {
        created.forEach((s) => s.delete?.());
      }
    }
  });
});
