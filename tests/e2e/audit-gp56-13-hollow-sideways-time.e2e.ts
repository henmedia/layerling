import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { shellSolid } from "@/lib/cadShell";
import { buildSketchLoftSolid } from "@/lib/cadSketchLoft";
import { CANNOT_HOLLOW_MESSAGE, HOLLOW_TIME_UP_MESSAGE } from "@/lib/shellLimits";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";
import { initOffsetSidewaysKernel } from "./helpers/offsetSidewaysHarness";
import { loadSmoothLoft3296 } from "./helpers/smoothLoft3296Harness";

/**
 * Audit gp56-13: the cavity shrunk sideways (#3296) takes up to 40 s. It was begun however late it was, past the 60 s
 * after which the worker is stopped, and also for a stretched rounded box, which it cannot hollow.
 */
describe("audit gp56-13: the time the sideways way of Hollow may take", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await initOffsetSidewaysKernel();
  });
  afterEach(() => vi.restoreAllMocks());

  /** What Hollow says when the kernel's first thick solid took `firstTakes` ms by the clock. */
  const messageAfter = (body: ShapeHandle, wall: number, firstTakes: number) => {
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    let first = true;
    const clocked = new Proxy(cad, {
      get(target, key) {
        const value = Reflect.get(target, key, target);
        if (typeof value !== "function") return value;
        return (...args: unknown[]) => {
          if (key === "shell" && first) {
            first = false;
            now += firstTakes;
          }
          return value.apply(target, args);
        };
      },
    });
    try {
      cad.release(shellSolid(clocked, body, wall, ["top"], "round"));
      return "hollowed";
    } catch (error) {
      return (error as Error).message;
    }
  };

  it("does not begin it on a smooth loft when too little time is left, and leaves the body to the mesh", () => {
    // Not "took too long": after that answer the editor does not hollow the mesh of an exact body.
    expect(messageAfter(loadSmoothLoft3296(cad), 3, 25_000)).toBe(CANNOT_HOLLOW_MESSAGE);
  }, 180_000);

  it("leaves a stretched rounded box to the other ways, and says that the time was up", () => {
    const box = cad.makeBox(40, 30, 50);
    const rounded = cad.fillet(box, cad.getSubShapes(box, "edge"), 3);
    const stretched = cad.generalTransform(rounded, [1.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.8, 0]);
    expect(messageAfter(stretched, 2, 13_000)).toBe(HOLLOW_TIME_UP_MESSAGE);
  }, 180_000);

  it("still hollows a smooth loft whose walls are in two rings, past a sketch close to its end", () => {
    const k = 0.5522847498;
    const circle = (radius: number): SketchProfile => {
      const at: Array<[number, number]> = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      return {
        points: at.map(([x, z], index): SketchPoint => ({
          id: `c${index}`, x: x * radius, z: z * radius, mode: "smooth",
          handleIn: { x: (x + z * k) * radius, z: (z - x * k) * radius },
          handleOut: { x: (x - z * k) * radius, z: (z + x * k) * radius },
        })),
        segments: at.map((_, index): SketchSegment => ({ id: `s${index}`, kind: "bezier", startId: `c${index}`, endId: `c${(index + 1) % 4}` })),
      };
    };
    const section = (profile: SketchProfile, y: number) => ({ profile, place: { centerX: 0, centerZ: 0, x: 0, z: 0, y, rotation: 0, mirrorX: false, mirrorZ: false } });
    const body = buildSketchLoftSolid(cad, [section(circle(15), 0), section(circle(8), 0.1), section(circle(20), 100)], true);
    const hollow = shellSolid(cad, body, 2, ["top"], "round");
    expect(cad.isValid(hollow)).toBe(true);
    const share = cad.getVolume(hollow) / cad.getVolume(body);
    expect(share).toBeGreaterThan(0.29);
    expect(share).toBeLessThan(0.34);
  }, 180_000);
});
