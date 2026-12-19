import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { buildInsetSketchSolid } from "@/lib/cadSketchInset";
import type { SketchProfile } from "@/types/layerling";

describe("audit gp4-11: sketch inset single pathWire", () => {
  it("builds pathWire only once per loop in buildInsetSketchSolid", () => {
    let nextHandle = 10;
    const makeWire = vi.fn(() => (++nextHandle) as unknown as ShapeHandle);
    const cad = {
      makeLineEdge: () => (++nextHandle) as unknown as ShapeHandle,
      makeWire,
      makeFace: () => (++nextHandle) as unknown as ShapeHandle,
      getSurfaceArea: vi.fn().mockReturnValueOnce(400).mockReturnValueOnce(300),
      offsetWire2D: () => (++nextHandle) as unknown as ShapeHandle,
      getSubShapes: () => [],
      extrude: () => (++nextHandle) as unknown as ShapeHandle,
      isValid: () => true,
      getVolume: () => 3000,
      release: () => {},
    } as unknown as OcctKernel;

    const profile: SketchProfile = {
      points: [
        { id: "o0", x: 0, z: 0, mode: "corner" },
        { id: "o1", x: 20, z: 0, mode: "corner" },
        { id: "o2", x: 20, z: 20, mode: "corner" },
        { id: "o3", x: 0, z: 20, mode: "corner" },
      ],
      segments: [
        { id: "os0", startId: "o0", endId: "o1" },
        { id: "os1", startId: "o1", endId: "o2" },
        { id: "os2", startId: "o2", endId: "o3" },
        { id: "os3", startId: "o3", endId: "o0" },
      ],
    };

    const solid = buildInsetSketchSolid(cad, profile, { distance: 1, radius: 0 }, 10);
    expect(solid).not.toBeNull();
    expect(makeWire).toHaveBeenCalledTimes(1);
  });
});
