import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { threadPartSolid } from "@/lib/threadSolid";
import { createThreadGeometry } from "@/lib/threadGeometry";
import { cadModifierThreadForShape } from "@/lib/cadProfileExtrusion";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * On short chamfered outside threads (both chamfers or a single chamfer), the
 * revolved `outsideThreadBound` outline extended each 45-degree chamfer cone to
 * `r = clear`, past the opposite end face or past the other chamfer cone. That
 * formed a self-intersecting bow-tie polygon, which made OCCT split the boolean
 * `common` into 2 solids and throw ("The thread's thread came out as 2 solids").
 * All cases below fail on the reverted outline (`39bfef83d`) and pass when the
 * outline stops at the cone-meet / end-face intersection.
 */

let cad: Awaited<ReturnType<typeof OcctKernel.init>>;

beforeAll(async () => {
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  cad = await OcctKernel.init({ wasm });
});

function meshVolume(geometry: ReturnType<typeof createThreadGeometry>) {
  const p = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  let volume = 0;
  const tris = idx ? idx.count / 3 : p.count / 3;
  for (let t = 0; t < tris; t += 1) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const ax = p.getX(i0), ay = p.getY(i0), az = p.getZ(i0);
    const bx = p.getX(i1), by = p.getY(i1), bz = p.getZ(i1);
    const cx = p.getX(i2), cy = p.getY(i2), cz = p.getZ(i2);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

describe("audit gp4-10: short chamfered outside threads build as one valid solid", () => {
  const cases: Array<[string, Partial<WorkplaneShape>]> = [
    ["M10x1.5 rod h=1mm both chamfers", { threadRole: "rod", threadDiameter: 10, threadPitch: 1.5, height: 1, threadChamfer: 1.5, threadChamferBottom: 1.5 }],
    ["M24x3 rod h=1.5mm both chamfers", { threadRole: "rod", threadDiameter: 24, threadPitch: 3, height: 1.5, threadChamfer: 3, threadChamferBottom: 3 }],
    ["M24x3 rod h=0.5mm bottom chamfer only", { threadRole: "rod", threadDiameter: 24, threadPitch: 3, height: 0.5, threadChamfer: 0, threadChamferBottom: 3 }],
    ["M24x3 rod h=0.5mm top chamfer only", { threadRole: "rod", threadDiameter: 24, threadPitch: 3, height: 0.5, threadChamfer: 3, threadChamferBottom: 0 }],
    ["M6x1 rod h=0.2mm both chamfers", { threadRole: "rod", threadDiameter: 6, threadPitch: 1, height: 0.2, threadChamfer: 1, threadChamferBottom: 1 }],
  ];

  it.each(cases)("%s", (_label, fields) => {
    const diameter = fields.threadDiameter ?? 10;
    const shape = {
      id: "t", name: "T", kind: "thread", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0,
      width: diameter, depth: diameter, size: diameter, height: fields.height ?? 1,
      ...fields,
    } as WorkplaneShape;
    const part = cadModifierThreadForShape(shape);
    expect(part).toBeTruthy();
    const solid = threadPartSolid(cad, part!);
    expect(cad.isValid(solid)).toBe(true);
    const solidVol = cad.getVolume(solid);
    const mesh = createThreadGeometry(shape);
    const mVol = meshVolume(mesh);
    mesh.dispose();
    cad.release(solid);
    expect(solidVol).toBeGreaterThan(0);
    expect(Math.abs(solidVol - mVol) / mVol).toBeLessThan(0.02);
  });
});
