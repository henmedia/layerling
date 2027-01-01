import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { describe, expect, it } from "vitest";
import { bodiesComeBack, bodiesToReadBack, facettedBrep } from "@/lib/stepReadBack";

/*
 * A body read back from its STEP file as "not valid" but with its volume is no reason to leave it out of the file: other
 * programs often heal it. Another volume or another number of solids is.
 */

type Body = { volume: number; valid?: boolean; solids?: Body[] };

/** A kernel whose file gives back `back`; each solid is meshed as one tetrahedron of its volume. */
function kernelThatGives(back: Body) {
  const solidsOf = (body: Body) => body.solids ?? [body];
  return {
    checkpoint: () => 0,
    releaseSince: () => undefined,
    importStep: () => back,
    isSolid: (body: Body) => !body.solids,
    getSubShapes: (body: Body) => solidsOf(body),
    isValid: (body: Body) => body.valid !== false,
    copy: (body: Body) => body,
    getBoundingBox: () => ({ xmin: 0, ymin: 0, zmin: 0, xmax: 10, ymax: 10, zmax: 10 }),
    getSurfaceArea: () => 100,
    getVolume: (body: Body) => body.volume,
    tessellate: (body: Body) => ({ positions: [0, 0, 0, 6 * body.volume, 0, 0, 0, 1, 0, 0, 0, 1], indices: [1, 2, 3] }),
  } as unknown as OcctKernel;
}

const comesBack = (back: Body, evenUnsound?: boolean) =>
  bodiesComeBack(kernelThatGives(back), [{ volume: 1000 } as unknown as ShapeHandle], "", evenUnsound);

describe("Audit gp55-14: what may keep a body out of a STEP file", () => {
  it("asks for a sound body first", () => {
    expect(comesBack({ volume: 1000 })).toBe(true);
    expect(comesBack({ volume: 1000, valid: false })).toBe(false);
  });

  it("lets an unsound one pass in the end that has its volume, and no other", () => {
    expect(comesBack({ volume: 1000, valid: false }, true)).toBe(true);
    expect(comesBack({ volume: 300, valid: false }, true)).toBe(false);
    expect(comesBack({ volume: -1000, valid: false }, true)).toBe(false);
    expect(comesBack({ volume: 0, valid: false, solids: [{ volume: 500 }, { volume: 500 }] }, true)).toBe(false);
  });

  it("takes the kernel's own volume where a body cannot be meshed or its surface not be reckoned", () => {
    const kernel = { ...kernelThatGives({ volume: 1000 }), tessellate: () => { throw new Error("no mesh"); }, getSurfaceArea: () => { throw new Error("no area"); } } as unknown as OcctKernel;
    expect(bodiesComeBack(kernel, [{ volume: 1000 } as unknown as ShapeHandle], "")).toBe(true);
    expect(bodiesComeBack(kernel, [{ volume: 500 } as unknown as ShapeHandle], "")).toBe(false);
  });

  it("leaves no body out because the file cannot be read", () => {
    const kernel = { ...kernelThatGives({ volume: 1000 }), importStep: () => { throw new Error("not read"); } } as unknown as OcctKernel;
    expect(bodiesComeBack(kernel, [{ volume: 1000 } as unknown as ShapeHandle], "")).toBe(false);
    expect(bodiesComeBack(kernel, [{ volume: 1000 } as unknown as ShapeHandle], "", true)).toBe(true);
  });

  it("makes no flat faces of an imported part with a loose surface beside its body: that would be gone", () => {
    const body = { volume: 1000, solids: [{ volume: 1000 }] };
    const meshed: unknown[] = [];
    const kernel = { ...kernelThatGives(body), subShapeCount: (shape: Body) => (shape.solids ? 7 : 6), tessellate: () => { meshed.push(1); throw new Error("asked"); } } as unknown as OcctKernel;
    expect(facettedBrep(kernel, body as unknown as ShapeHandle, { fine: 1, weld: 0.005 })).toBeNull();
    expect(meshed).toEqual([]);
  });

  it("stops looking for bodies to read back once the time is up", () => {
    const asked: unknown[] = [];
    const kernel = { ...kernelThatGives({ volume: 1000 }), subShapeCount: (_: Body, kind: string) => (kind === "face" ? 200 : 1), getSubShapes: () => { asked.push(1); return []; } } as unknown as OcctKernel;
    expect(bodiesToReadBack(kernel, [{ volume: 1 }, { volume: 2 }] as unknown as ShapeHandle[], -1)).toEqual([]);
    expect(asked).toEqual([]);
  });
});
