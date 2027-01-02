import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { deleteFacesSolid } from "@/lib/cadDeleteFaces";

/*
 * Audit gp57-31: a groove picked together with the face it goes round, or the ridge between two grooves. Once the
 * groove is filled, the faces beside it lie where the picked one was; that is no face the kernel could not delete.
 */
let cad: OcctKernel;

beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
});

const box = (x: number, y: number, z: number, w: number, d: number, h: number) => cad.translate(cad.makeBox(w, d, h), x, y, z);
const cylinder = (x: number, y: number, z: number, r: number, h: number) => cad.translate(cad.makeCylinder(r, h), x, y, z);
const cut = (a: ShapeHandle, b: ShapeHandle) => {
  const made = cad.cut(a, b);
  return cad.isSolid(made) ? made : cad.getSubShapes(made, "solid")[0];
};

function volumeWithout(body: ShapeHandle, count: number, inside: (box: ReturnType<OcctKernel["getBoundingBox"]>) => boolean) {
  const picked = cad.getSubShapes(body, "face").filter((face) => inside(cad.getBoundingBox(face, false)));
  expect(picked).toHaveLength(count);
  const result = deleteFacesSolid(cad, body, picked);
  expect(cad.isValid(result)).toBe(true);
  return cad.getVolume(result);
}

describe("audit gp57-31: deleting a groove with the face it parts off", () => {
  it("fills a ring groove picked with the island in it", () => {
    const grooved = cut(box(0, 0, 0, 40, 30, 10), cut(cylinder(20, 15, 7, 8, 5), cylinder(20, 15, 6, 5, 8)));
    expect(volumeWithout(grooved, 4, (bb) => bb.xmin > 11 && bb.xmax < 29 && bb.zmin > 6)).toBeCloseTo(12000, 2);
  });

  it("fills two slots picked with the ridge between them", () => {
    const slotted = cut(cut(box(0, 0, 0, 40, 30, 10), box(10, -1, 7, 4, 40, 5)), box(20, -1, 7, 4, 40, 5));
    expect(volumeWithout(slotted, 7, (bb) => bb.xmin > 9 && bb.xmax < 25 && bb.zmin > 6)).toBeCloseTo(12000, 2);
  });

  it("fills two grooves round a shaft picked with the collar between them", () => {
    const ring = (z: number) => cut(cylinder(0, 0, z, 12, 5), cylinder(0, 0, z - 1, 8, 8));
    const shaft = cut(cut(cylinder(0, 0, 0, 10, 40), ring(15)), ring(25));
    expect(volumeWithout(shaft, 7, (bb) => bb.zmin > 14 && bb.zmax < 31)).toBeCloseTo(Math.PI * 4000, 2);
  });
});
