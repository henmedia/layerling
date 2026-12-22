import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Module from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { createSkadisGeometry, skadisCadPart, type SkadisGeometryOptions } from "@/lib/skadisGeometry";
import { skadisPartSolid } from "@/lib/skadisSolid";

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  const manifold = await Module();
  manifold.setup();
  rememberManifoldRuntime(manifold);
}, 120_000);

/** The mesh's volume and box. */
function measure(options: SkadisGeometryOptions) {
  const geometry = createSkadisGeometry(options);
  const position = geometry.getAttribute("position");
  const index = geometry.index;
  let volume = 0;
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [a, b, c].flatMap((v) => [position.getX(v), position.getY(v), position.getZ(v)]);
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!.clone();
  geometry.dispose();
  return { volume, box };
}

/** The exact body against the mesh: one valid solid, the same box and nearly the same volume, and it survives STEP. */
function compare(options: SkadisGeometryOptions, tolerance: number) {
  const fields = skadisCadPart(options);
  expect(fields, JSON.stringify(options)).not.toBeNull();
  const solid = skadisPartSolid(cad, fields!);
  try {
    expect(cad.isValid(solid), JSON.stringify(options)).toBe(true);
    const exact = cad.getVolume(solid);
    const mesh = measure(options);
    expect(Math.abs(exact - mesh.volume), `${JSON.stringify(options)} exact ${exact} mesh ${mesh.volume}`).toBeLessThan(tolerance);
    const box = cad.getBoundingBox(solid);
    for (const [a, b] of [[box.xmin, mesh.box.min.x], [box.xmax, mesh.box.max.x], [box.ymin, mesh.box.min.y], [box.ymax, mesh.box.max.y], [box.zmin, mesh.box.min.z], [box.zmax, mesh.box.max.z]]) {
      expect(Math.abs(a - b), JSON.stringify(options)).toBeLessThan(0.02);
    }
    const again = cad.importStep(cad.exportStep(solid));
    expect(Math.abs(cad.getVolume(again) - exact)).toBeLessThan(exact * 0.002);
  } finally {
    cad.release(solid);
  }
}

describe("the snap peg and the snap lock as exact CAD bodies (#2955)", () => {
  it("builds the snap peg as its mesh, over its settings", () => {
    const base = { skadisPart: "snapPeg", width: 29, height: 4.6, depth: 52.7 } as SkadisGeometryOptions;
    const cases = [
      {}, { skadisTip: 0 }, { skadisTip: 0.5 }, { skadisTip: 2 }, { skadisTip: 3.5 }, { skadisTip: 30 },
      { skadisBoard: 3 }, { skadisBoard: 10 }, { skadisClearance: 0 }, { skadisClearance: 1 },
      { skadisArm: 5, skadisArmThickness: 2 }, { skadisArm: 150, skadisArmThickness: 15 },
    ];
    for (const settings of cases) compare({ ...base, ...settings } as SkadisGeometryOptions, 1.5);
  }, 120_000);

  it("builds the hook with its snap lock as its mesh, over sizes and styles", () => {
    const base = { skadisPart: "hook", skadisSnapLock: true, width: 44, height: 45, depth: 20, skadisFillet: 0 } as SkadisGeometryOptions;
    const cases = [
      {}, { width: 11, height: 26, depth: 10 }, { width: 46 }, { width: 130, height: 90 }, { skadisClearance: 0 }, { skadisClearance: 1 },
      { skadisHookStyle: "j", depth: 40 }, { skadisHookStyle: "double", width: 60, depth: 40 }, { skadisHookStyle: "fork", depth: 40 },
      { skadisHookStyle: "shelf", width: 90, depth: 60 }, { skadisHookStyle: "pins", width: 60, depth: 40 }, { skadisFillet: 1 },
    ];
    // The pins are true cylinders here and prisms in the mesh, which alone is some 15 mm³ apart.
    for (const settings of cases) compare({ ...base, ...settings } as SkadisGeometryOptions, "skadisHookStyle" in settings && settings.skadisHookStyle === "pins" ? 20 : 8);
  }, 180_000);

  it("builds the lock with hooks placed by hand as its mesh: no tongue where the top place has no hook", () => {
    const base = { skadisPart: "hook", skadisSnapLock: true, width: 110, height: 90, depth: 20, skadisFillet: 0 } as SkadisGeometryOptions;
    for (const skadisHookMarks of ["HH/HH", "HP/P-", "-H/HP", "PP/HH"]) compare({ ...base, skadisHookMarks }, 8);
  }, 120_000);

  it("cuts the lock: it takes away and adds what the mesh does", () => {
    const hook = { skadisPart: "hook", width: 44, height: 45, depth: 20, skadisFillet: 0 } as SkadisGeometryOptions;
    const exact = (options: SkadisGeometryOptions) => {
      const solid = skadisPartSolid(cad, skadisCadPart(options)!);
      const volume = cad.getVolume(solid);
      cad.release(solid);
      return volume;
    };
    const on = { ...hook, skadisSnapLock: true } as SkadisGeometryOptions;
    const meshDifference = measure(on).volume - measure(hook).volume;
    expect(Math.abs(meshDifference)).toBeGreaterThan(20);
    expect(Math.abs(exact(on) - exact(hook) - meshDifference)).toBeLessThan(3);
  }, 120_000);
});

describe("the edge tools on the snap peg and the snap lock (#2955)", () => {
  it("rounds an edge of each exact body, also of a wide hook with many tongues", () => {
    for (const options of [
      { skadisPart: "snapPeg", width: 29, height: 4.6, depth: 52.7 },
      { skadisPart: "hook", skadisSnapLock: true, width: 44, height: 45, depth: 20, skadisFillet: 0 },
      { skadisPart: "hook", skadisSnapLock: true, width: 400, height: 45, depth: 20, skadisFillet: 0 },
    ] as SkadisGeometryOptions[]) {
      const started = Date.now();
      const solid = skadisPartSolid(cad, skadisCadPart(options)!);
      const edges = cad.getSubShapes(solid, "edge").sort((a, b) => cad.getLength(b) - cad.getLength(a));
      const rounded = cad.fillet(solid, [edges[0]], 0.3);
      expect(cad.isValid(rounded)).toBe(true);
      expect(Date.now() - started).toBeLessThan(20_000);
      console.log(options.skadisPart, options.width, `${Date.now() - started} ms`);
      for (const shape of [rounded, ...edges, solid]) cad.release(shape);
    }
  }, 120_000);
});
