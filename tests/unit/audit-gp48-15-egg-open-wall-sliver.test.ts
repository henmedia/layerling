import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import { openWallMainBody } from "@/lib/eggSolid";

const own = <T extends ShapeHandle>(handle: T) => handle;

function fakeCad(solids: Array<{ id: number; volume: number }>, directSolid = false) {
  const volumes = new Map(solids.map((s) => [s.id, s.volume]));
  return {
    isSolid: () => directSolid,
    getSubShapes: () => solids.map((s) => s.id as ShapeHandle),
    getVolume: (handle: ShapeHandle) => volumes.get(handle as number) ?? 0,
  };
}

describe("egg open-wall sliver tolerance (gp48-15)", () => {
  it("returns a single solid unchanged without measuring volumes", () => {
    let volumeCalls = 0;
    const cad = {
      isSolid: () => true,
      getSubShapes: () => [],
      getVolume: () => {
        volumeCalls += 1;
        return 100;
      },
    };
    expect(openWallMainBody(cad, own, 7 as ShapeHandle, "lower half")).toBe(7);
    expect(volumeCalls).toBe(0);
  });

  it("drops microscopic numerical slivers and keeps the main half body", () => {
    const cad = fakeCad([
      { id: 10, volume: 0.004 },
      { id: 11, volume: 4200 },
      { id: 12, volume: 0.001 },
    ]);
    expect(openWallMainBody(cad, own, 99 as ShapeHandle, "upper half")).toBe(11);
  });

  it("still throws when a cut splits the half into substantial pieces", () => {
    const cad = fakeCad([
      { id: 20, volume: 2800 },
      { id: 21, volume: 400 },
    ]);
    expect(() => openWallMainBody(cad, own, 99 as ShapeHandle, "lower half")).toThrow(
      "The egg's lower half came out as 2 solids",
    );
  });

  it("throws when zero solids remain", () => {
    const cad = fakeCad([]);
    expect(() => openWallMainBody(cad, own, 99 as ShapeHandle, "upper half")).toThrow(
      "The egg's upper half came out as 0 solids",
    );
  });
});
