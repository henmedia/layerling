import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle, type Vec3 } from "occt-wasm";
import { boxBeyond, boxOfPoints, cadTreatmentInvertsFace, distanceToPolyline } from "@/lib/cadInvertedFaces";

/*
 * The look for a face turned inside out (#3017) measured every line of the treated face against every piece of every
 * treated edge: over a second for each preview of a plate with 400 holes, and again for each size the search for the
 * largest one tried. Only the edges near a line are measured piece by piece now. Counted here in coordinates read, not in time.
 */

const COLUMNS = 8;

function drilledPlate(cad: OcctKernel, gap: number) {
  const step = 6 + gap;
  const drills: ShapeHandle[] = [];
  for (let index = 0; index < COLUMNS * COLUMNS; index += 1) {
    drills.push(cad.translate(cad.makeCylinder(3, 9), step * (0.5 + (index % COLUMNS)), step * (0.5 + Math.floor(index / COLUMNS)), -2));
  }
  const plate = cad.getSubShapes(cad.cutAll(cad.makeBox(step * COLUMNS, step * COLUMNS, 5), drills), "solid")[0];
  const top = cad.getSubShapes(plate, "edge").filter((edge) => {
    const { first, last } = cad.curveParameters(edge);
    return [first, (first + last) / 2, last].every((param) => Math.abs(cad.curvePointAtParam(edge, param).z - 5) < 1e-6);
  });
  return { plate, top };
}

/** The kernel, with every point it gives on a curve counting how often its x is read. */
function countingReads(cad: OcctKernel) {
  const count = { reads: 0 };
  const watched = new Proxy(cad, {
    get(target, key) {
      const value = Reflect.get(target, key, target) as unknown;
      if (typeof value !== "function") return value;
      if (key !== "curvePointAtParam") return (value as (...args: unknown[]) => unknown).bind(target);
      return (edge: ShapeHandle, param: number): Vec3 => {
        const { x, y, z } = target.curvePointAtParam(edge, param);
        return { get x() { count.reads += 1; return x; }, y, z };
      };
    },
  });
  return { watched, count };
}

describe("the look for a face turned inside out on a plate with many holes", () => {
  it("measures only the edges near a line, and says the same", async () => {
    const cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
    const { plate, top } = drilledPlate(cad, 4);
    expect(top.length).toBe(COLUMNS * COLUMNS + 4);
    for (const kind of ["fillet", "chamfer"] as const) {
      const body = kind === "fillet" ? cad.fillet(plate, top, 0.6) : cad.chamfer(plate, top, 0.6);
      const { watched, count } = countingReads(cad);
      expect(cadTreatmentInvertsFace(watched, plate, top, body, { kind, amount: 0.6, chamferAngle: 45 })).toBe(false);
      expect(count.reads, `${kind}: coordinates read`).toBeGreaterThan(0);
      expect(count.reads, `${kind}: coordinates read`).toBeLessThan(150_000);
    }
  }, 60_000);

  it("never leaves out an edge that is near enough to count", () => {
    let seed = 64;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const place = (spread: number): Vec3 => ({ x: (random() - 0.5) * spread, y: (random() - 0.5) * spread, z: random() < 0.5 ? 5 : (random() - 0.5) * spread });
    let beyond = 0;
    for (let round = 0; round < 20_000; round += 1) {
      const line = Array.from({ length: 2 + Math.floor(random() * 8) }, () => place(20));
      const point = place(60);
      const { distance } = distanceToPolyline(point, line, random() < 0.5);
      const box = boxOfPoints(line);
      expect(boxBeyond(point, box, distance)).toBe(false);
      const reach = random() * 30 - 1;
      if (!boxBeyond(point, box, reach)) continue;
      beyond += 1;
      expect(distance).toBeGreaterThan(reach);
    }
    expect(beyond).toBeGreaterThan(5_000);
  });
});
