import { beforeAll, describe, expect, it } from "vitest";
import { shapeGeometrySignature } from "@/components/workplane/viewportShapeObjects";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Bodies of many kinds are objects of many forms, and reading hundreds of fields they do not have off each of them took
 * most of the time of drawing a design and of a pointer move that changes nothing. Both now read what a body holds.
 */
const bodies = new Map<string, WorkplaneShape>();
beforeAll(async () => {
  await loadTextFonts();
  for (const asset of libraryShapeAssets) {
    const shape = canonicalizeShape(makeShapeFromAsset(asset, { x: 3, z: 4, elevation: 1 }));
    if (!bodies.has(shape.kind)) bodies.set(shape.kind, shape);
  }
});

/** The body, counting how often a field is read off it. */
function counted(shape: WorkplaneShape) {
  const reads = { count: 0 };
  return { reads, shape: new Proxy(shape, { get: (target, key) => { reads.count += 1; return Reflect.get(target, key); } }) };
}

describe("reading the fields of a body", () => {
  it("makes the signature of every kind without asking for hundreds of missing fields", () => {
    expect(bodies.size).toBeGreaterThan(70);
    bodies.forEach((body, kind) => {
      const plain = shapeGeometrySignature(body);
      const { reads, shape } = counted(body);
      expect(shapeGeometrySignature(shape), kind).toBe(plain);
      expect(reads.count, kind).toBeLessThan(250);
    });
  });

  it("leaves nothing of one body in the signature of the next", () => {
    const list = [...bodies.values()];
    const alone = list.map((body) => shapeGeometrySignature(body));
    list.forEach((_, at) => {
      shapeGeometrySignature(list[(at * 7 + 3) % list.length]);
      expect(shapeGeometrySignature(list[at]), list[at].kind).toBe(alone[at]);
    });
    alone.forEach((signature, at) => expect(signature.includes(`"kind":"${list[at].kind}"`), list[at].kind).toBe(true));
  });

  it("finds two bodies with the same values equal by what they hold, and every other change still a change", () => {
    bodies.forEach((body, kind) => {
      const { reads, shape } = counted(body);
      expect(workplaneShapesEqual(shape, { ...body }), kind).toBe(true);
      expect(reads.count, kind).toBeLessThan(150);
      expect(workplaneShapesEqual(body, { ...body, radius: undefined, x: body.x }), kind).toBe(body.radius === undefined);
      expect(workplaneShapesEqual(body, { ...body, keyringTab: true }), kind).toBe(Boolean(body.keyringTab));
      expect(workplaneShapesEqual({ ...body, x: Number.NaN }, { ...body, x: Number.NaN }), kind).toBe(false);
      // Said in another way, but the same: not decided by the fields alone.
      expect(workplaneShapesEqual(body, { ...body, multicolorFromPaint: false }), kind).toBe(!body.multicolorFromPaint);
    });
  });
});
