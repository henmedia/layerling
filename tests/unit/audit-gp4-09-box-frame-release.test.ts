import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { boxFrameSolid } from "@/lib/cadBoxFrame";

function makeStubCad(failIn: "isSolid" | "getSubShapes" | null) {
  let nextId = 1;
  const live = new Set<number>();
  const alloc = () => {
    const id = nextId++;
    live.add(id);
    return id as unknown as ShapeHandle;
  };
  const cad = {
    makeBoxFromCorners: () => alloc(),
    cut: () => alloc(),
    isSolid: () => {
      if (failIn === "isSolid") throw new Error("isSolid boom");
      return failIn === null;
    },
    getSubShapes: () => {
      if (failIn === "getSubShapes") throw new Error("getSubShapes boom");
      return [alloc()];
    },
    release: (handle: ShapeHandle) => {
      live.delete(handle as unknown as number);
    },
  } as unknown as OcctKernel;
  return { cad, live };
}

describe("audit gp4-09: boxFrameSolid releases the body handle if isSolid or getSubShapes throws", () => {
  it("releases every created handle when isSolid throws", () => {
    const { cad, live } = makeStubCad("isSolid");
    expect(() => boxFrameSolid(cad, 20, 20, 20, { x: 10, y: 10, z: 10 })).toThrow("isSolid boom");
    expect(live.size).toBe(0);
  });

  it("releases every created handle when getSubShapes throws", () => {
    const { cad, live } = makeStubCad("getSubShapes");
    expect(() => boxFrameSolid(cad, 20, 20, 20, { x: 10, y: 10, z: 10 })).toThrow("getSubShapes boom");
    expect(live.size).toBe(0);
  });

  it("keeps only the returned handle alive on success", () => {
    const { cad, live } = makeStubCad(null);
    const result = boxFrameSolid(cad, 20, 20, 20, { x: 10, y: 10, z: 10 });
    expect(live.size).toBe(1);
    expect(live.has(result as unknown as number)).toBe(true);
  });
});
