import { describe, expect, it } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { buildExtrudedSketchSolid } from "@/lib/cadSketchExtrude";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchProfile } from "@/types/layerling";

function mockKernel(invalidateFirstAttempt = false) {
  let nextId = 1;
  const live = new Set<number>();
  let extrudeCalls = 0;
  const alloc = () => {
    const id = nextId++;
    live.add(id);
    return id as unknown as ShapeHandle;
  };
  const cad = {
    makeLineEdge: () => alloc(),
    makeBezierEdge: () => alloc(),
    makeArcEdge: () => alloc(),
    makeWire: () => alloc(),
    makeFace: () => alloc(),
    addHolesInFace: () => alloc(),
    extrude: () => {
      extrudeCalls += 1;
      return alloc();
    },
    makeCompound: () => alloc(),
    isValid: () => (invalidateFirstAttempt ? extrudeCalls > 1 : true),
    getVolume: () => 100,
    release: (handle: ShapeHandle) => {
      live.delete(handle as unknown as number);
    },
  } as unknown as OcctKernel;
  return { cad, live };
}

describe("Audit gp35-14: buildExtrudedSketchSolid releases intermediate OCCT handles", () => {
  it("keeps only the returned solid handle live after extruding a multi-region sketch with a hole", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a0", x: 0, z: 0 }, { id: "a1", x: 40, z: 0 }, { id: "a2", x: 40, z: 40 }, { id: "a3", x: 0, z: 40 },
        { id: "h0", x: 10, z: 10 }, { id: "h1", x: 30, z: 10 }, { id: "h2", x: 30, z: 30 }, { id: "h3", x: 10, z: 30 },
        { id: "b0", x: 60, z: 0 }, { id: "b1", x: 80, z: 0 }, { id: "b2", x: 80, z: 20 }, { id: "b3", x: 60, z: 20 },
      ],
      segments: [
        { id: "sa0", startId: "a0", endId: "a1", kind: "line" }, { id: "sa1", startId: "a1", endId: "a2", kind: "line" },
        { id: "sa2", startId: "a2", endId: "a3", kind: "line" }, { id: "sa3", startId: "a3", endId: "a0", kind: "line" },
        { id: "sh0", startId: "h0", endId: "h1", kind: "line" }, { id: "sh1", startId: "h1", endId: "h2", kind: "line" },
        { id: "sh2", startId: "h2", endId: "h3", kind: "line" }, { id: "sh3", startId: "h3", endId: "h0", kind: "line" },
        { id: "sb0", startId: "b0", endId: "b1", kind: "line" }, { id: "sb1", startId: "b1", endId: "b2", kind: "line" },
        { id: "sb2", startId: "b2", endId: "b3", kind: "line" }, { id: "sb3", startId: "b3", endId: "b0", kind: "line" },
      ],
    };
    const { cad, live } = mockKernel(false);
    const solid = buildExtrudedSketchSolid(cad, cadSketchRegions(profile), 10);
    expect([...live]).toEqual([solid]);
  });

  it("releases failed-attempt handles when falling back to corner-hole wire repair", () => {
    const profile: SketchProfile = {
      points: [
        { id: "o0", x: 0, z: 0 }, { id: "o1", x: 40, z: 0 }, { id: "o2", x: 40, z: 40 }, { id: "o3", x: 0, z: 40 },
        { id: "h0", x: 0, z: 0 }, { id: "h1", x: 15, z: 5 }, { id: "h2", x: 5, z: 15 },
      ],
      segments: [
        { id: "o-0", startId: "o0", endId: "o1", kind: "line" }, { id: "o-1", startId: "o1", endId: "o2", kind: "line" },
        { id: "o-2", startId: "o2", endId: "o3", kind: "line" }, { id: "o-3", startId: "o3", endId: "o0", kind: "line" },
        { id: "h-0", startId: "h0", endId: "h1", kind: "line" }, { id: "h-1", startId: "h1", endId: "h2", kind: "line" },
        { id: "h-2", startId: "h2", endId: "h0", kind: "line" },
      ],
    };
    const { cad, live } = mockKernel(true);
    const solid = buildExtrudedSketchSolid(cad, cadSketchRegions(profile), 10);
    expect([...live]).toEqual([solid]);
  });
});
