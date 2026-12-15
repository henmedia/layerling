import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import { buildInsetSketchSolid } from "@/lib/cadSketchInset";
import type { SketchProfile } from "@/types/layerling";

describe("audit gp4-11: sketch sweep fuzzyCut and sketch inset single pathWire", () => {
  it("uses fuzzyCut (booleanOp Cut with fuzzyValue) when cutting a swept hole", () => {
    let nextHandle = 10;
    const booleanOp = vi.fn(() => ({ result: (++nextHandle) as unknown as ShapeHandle }));
    const cad = {
      makeLineEdge: () => (++nextHandle) as unknown as ShapeHandle,
      makeWire: () => (++nextHandle) as unknown as ShapeHandle,
      sweepAdvanced: () => (++nextHandle) as unknown as ShapeHandle,
      booleanOp,
      cut: () => (++nextHandle) as unknown as ShapeHandle,
      isValid: () => true,
      release: () => undefined,
    } as unknown as OcctKernel;

    // Cross-section: outer square (0..20) + inner square hole (5..15), plus a construction line path.
    const profile: SketchProfile = {
      points: [
        { id: "o0", x: 0, z: 0, mode: "corner" },
        { id: "o1", x: 20, z: 0, mode: "corner" },
        { id: "o2", x: 20, z: 20, mode: "corner" },
        { id: "o3", x: 0, z: 20, mode: "corner" },
        { id: "h0", x: 5, z: 5, mode: "corner" },
        { id: "h1", x: 15, z: 5, mode: "corner" },
        { id: "h2", x: 15, z: 15, mode: "corner" },
        { id: "h3", x: 5, z: 15, mode: "corner" },
        { id: "p0", x: 0, z: 0, mode: "corner" },
        { id: "p1", x: 0, z: 40, mode: "corner" },
      ],
      segments: [
        { id: "os0", startId: "o0", endId: "o1" },
        { id: "os1", startId: "o1", endId: "o2" },
        { id: "os2", startId: "o2", endId: "o3" },
        { id: "os3", startId: "o3", endId: "o0" },
        { id: "hs0", startId: "h0", endId: "h1" },
        { id: "hs1", startId: "h1", endId: "h2" },
        { id: "hs2", startId: "h2", endId: "h3" },
        { id: "hs3", startId: "h3", endId: "h0" },
        { id: "ps0", startId: "p0", endId: "p1", construction: true },
      ],
    };

    const result = buildSweptSketchSolid(cad, profile);
    expect(result).toBeDefined();
    expect(booleanOp).toHaveBeenCalledTimes(1);
  });

  it("builds pathWire only once per loop in buildInsetSketchSolid", () => {
    let nextHandle = 10;
    const makeWire = vi.fn(() => (++nextHandle) as unknown as ShapeHandle);
    const cad = {
      makeLineEdge: () => (++nextHandle) as unknown as ShapeHandle,
      makeWire,
      makeFace: () => (++nextHandle) as unknown as ShapeHandle,
      getSurfaceArea: vi.fn().mockReturnValueOnce(400).mockReturnValueOnce(300),
      offsetWire2D: () => (++nextHandle) as unknown as ShapeHandle,
      extrude: () => (++nextHandle) as unknown as ShapeHandle,
      isValid: () => true,
      getVolume: () => 3000,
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
