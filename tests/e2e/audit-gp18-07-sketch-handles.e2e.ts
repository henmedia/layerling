import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { buildRevolvedSketchSolid } from "@/lib/cadSketchRevolve";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import type { SketchProfile } from "@/types/layerling";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

function makeRect(prefix: string, x0: number, z0: number, x1: number, z1: number) {
  return {
    points: [
      { id: `${prefix}0`, x: x0, z: z0 },
      { id: `${prefix}1`, x: x1, z: z0 },
      { id: `${prefix}2`, x: x1, z: z1 },
      { id: `${prefix}3`, x: x0, z: z1 },
    ],
    segments: [
      { id: `${prefix}s0`, startId: `${prefix}0`, endId: `${prefix}1`, kind: "line" as const },
      { id: `${prefix}s1`, startId: `${prefix}1`, endId: `${prefix}2`, kind: "line" as const },
      { id: `${prefix}s2`, startId: `${prefix}2`, endId: `${prefix}3`, kind: "line" as const },
      { id: `${prefix}s3`, startId: `${prefix}3`, endId: `${prefix}0`, kind: "line" as const },
    ],
  };
}

function makeRoundedLoop(prefix: string, cx: number, cz: number, rx: number, rz: number) {
  const k = 0.5522847498;
  return {
    points: [
      { id: `${prefix}0`, x: cx, z: cz - rz, handleIn: { x: cx - rx * k, z: cz - rz }, handleOut: { x: cx + rx * k, z: cz - rz } },
      { id: `${prefix}1`, x: cx + rx, z: cz, handleIn: { x: cx + rx, z: cz - rz * k }, handleOut: { x: cx + rx, z: cz + rz * k } },
      { id: `${prefix}2`, x: cx, z: cz + rz, handleIn: { x: cx + rx * k, z: cz + rz }, handleOut: { x: cx - rx * k, z: cz + rz } },
      { id: `${prefix}3`, x: cx - rx, z: cz, handleIn: { x: cx - rx, z: cz + rz * k }, handleOut: { x: cx - rx, z: cz - rz * k } },
    ],
    segments: [
      { id: `${prefix}s0`, startId: `${prefix}0`, endId: `${prefix}1`, kind: "curve" as const },
      { id: `${prefix}s1`, startId: `${prefix}1`, endId: `${prefix}2`, kind: "curve" as const },
      { id: `${prefix}s2`, startId: `${prefix}2`, endId: `${prefix}3`, kind: "curve" as const },
      { id: `${prefix}s3`, startId: `${prefix}3`, endId: `${prefix}0`, kind: "curve" as const },
    ],
  };
}

function measureLiveHandles(raw: OcctKernel, run: (cad: OcctKernel) => ShapeHandle) {
  const released = new Set<number>();
  const proxy = new Proxy(raw, {
    get(target, prop, receiver) {
      if (prop === "release") {
        return (h: ShapeHandle) => {
          released.add(h as unknown as number);
          return target.release(h);
        };
      }
      const val = Reflect.get(target, prop, receiver);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
  const before = raw.checkpoint();
  const solid = run(proxy);
  const after = raw.checkpoint();
  const live = (after - before) - released.size;
  return { solid, live, allocated: after - before };
}

describe("Audit gp18-07: sketch revolve and sweep release intermediate OCCT handles", () => {
  it("leaves only the returned solid handle live across revolve and sweep paths", async () => {
    const raw = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });

    const rOuter = makeRect("o", -20, 0, -5, 25);
    const rHole = makeRect("h", -16, 6, -9, 19);
    const rPastAxis = makeRect("p", -15, 0, 5, 20);
    const rCircle = makeRoundedLoop("c", -12, 10, 6, 6);
    const rTwoA = makeRect("a", -22, 0, -14, 10);
    const rTwoB = makeRect("b", -10, 12, -3, 22);

    const revolveCases: Array<{ name: string; sketch: SketchProfile; start: number; sweep: number }> = [
      { name: "rect-rot", sketch: { points: rOuter.points, segments: rOuter.segments }, start: 35, sweep: 180 },
      { name: "with-hole", sketch: { points: [...rOuter.points, ...rHole.points], segments: [...rOuter.segments, ...rHole.segments] }, start: 0, sweep: 360 },
      { name: "past-axis", sketch: { points: rPastAxis.points, segments: rPastAxis.segments }, start: 0, sweep: 270 },
      { name: "circle-arc", sketch: { points: rCircle.points, segments: rCircle.segments }, start: 10, sweep: 240 },
      { name: "multi-region", sketch: { points: [...rTwoA.points, ...rTwoB.points], segments: [...rTwoA.segments, ...rTwoB.segments] }, start: 15, sweep: 200 },
    ];

    for (const c of revolveCases) {
      raw.releaseAll();
      const { solid, live, allocated } = measureLiveHandles(raw, (cad) => buildRevolvedSketchSolid(cad, c.sketch, c.start, c.sweep));
      expect(allocated, c.name).toBeGreaterThan(1);
      expect(live, c.name).toBe(1);
      expect(raw.isValid(solid), c.name).toBe(true);
      expect(raw.getVolume(solid), c.name).toBeGreaterThan(0);
    }

    const sRect = makeRect("sr", -4, -4, 4, 4);
    const sHole = makeRect("sh", -2, -2, 2, 2);
    const sCircle = makeRoundedLoop("sc", 0, 0, 4, 4);
    const lPath = {
      points: [{ id: "p0", x: 0, z: 0 }, { id: "p1", x: 30, z: 0 }, { id: "p2", x: 30, z: 30 }],
      segments: [
        { id: "ps0", startId: "p0", endId: "p1", kind: "line" as const, construction: true },
        { id: "ps1", startId: "p1", endId: "p2", kind: "line" as const, construction: true },
      ],
    };
    const curvedPath = {
      points: [
        { id: "p0", x: 0, z: 0, handleOut: { x: 20, z: 0 } },
        { id: "p1", x: 40, z: 25, handleIn: { x: 40, z: 5 } },
      ],
      segments: [{ id: "ps0", startId: "p0", endId: "p1", kind: "curve" as const, construction: true }],
    };

    const sweepCases: Array<{ name: string; sketch: SketchProfile }> = [
      { name: "L-mitre", sketch: { points: [...sRect.points, ...lPath.points], segments: [...sRect.segments, ...lPath.segments] } },
      { name: "L-endSize-hole", sketch: { points: [...sRect.points, ...sHole.points, ...lPath.points], segments: [...sRect.segments, ...sHole.segments, ...lPath.segments], sweepEndSize: 60 } },
      { name: "curved-circle", sketch: { points: [...sCircle.points, ...curvedPath.points], segments: [...sCircle.segments, ...curvedPath.segments] } },
      { name: "curved-endSize", sketch: { points: [...sRect.points, ...curvedPath.points], segments: [...sRect.segments, ...curvedPath.segments], sweepEndSize: 140, sweepAnchor: "left" } },
    ];

    for (const c of sweepCases) {
      raw.releaseAll();
      const { solid, live, allocated } = measureLiveHandles(raw, (cad) => buildSweptSketchSolid(cad, c.sketch));
      expect(allocated, c.name).toBeGreaterThan(1);
      expect(live, c.name).toBe(1);
      expect(raw.isValid(solid), c.name).toBe(true);
      expect(raw.getVolume(solid), c.name).toBeGreaterThan(0);
    }

    raw.releaseAll();
  });
});
