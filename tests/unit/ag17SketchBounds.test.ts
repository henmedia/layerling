import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { alignSketchSelection, sketchPointsBounds } from "@/lib/sketchAlign";
import { dispatchLayerlingMcpCommand, LAYERLING_MCP_COMMAND_TIMEOUT_LIMIT_MS, registerLayerlingMcpEditor } from "@/lib/layerlingMcpStore";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

const KAPPA = 0.5522847498307936;

/** A circle of four Bézier arcs, its points at the given angle (45 degrees puts them on the diagonals). */
function circle(id: string, cx: number, cz: number, r: number, turn = 0): { points: SketchPoint[]; segments: SketchSegment[] } {
  const points: SketchPoint[] = [0, 1, 2, 3].map((index) => {
    const angle = turn + (index * Math.PI) / 2;
    const x = cx + r * Math.cos(angle);
    const z = cz + r * Math.sin(angle);
    const tx = -Math.sin(angle) * r * KAPPA;
    const tz = Math.cos(angle) * r * KAPPA;
    return { id: `${id}${index}`, x, z, mode: "smooth", handleIn: { x: x - tx, z: z - tz }, handleOut: { x: x + tx, z: z + tz } };
  });
  const segments = points.map((point, index) => ({ id: `${id}s${index}`, kind: "bezier" as const, startId: point.id, endId: points[(index + 1) % 4].id }));
  return { points, segments };
}

/** The furthest a curve reaches to the right, sampled finely. */
function sampledMaxX(profile: SketchProfile, pointIds: readonly string[]) {
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  let max = -Infinity;
  for (const segment of profile.segments) {
    const a = byId.get(segment.startId)!;
    const b = byId.get(segment.endId)!;
    if (!pointIds.includes(a.id) || !pointIds.includes(b.id)) continue;
    for (let step = 0; step <= 1000; step += 1) {
      const t = step / 1000;
      const u = 1 - t;
      const x = u ** 3 * a.x + 3 * u ** 2 * t * a.handleOut!.x + 3 * u * t ** 2 * b.handleIn!.x + t ** 3 * b.x;
      max = Math.max(max, x);
    }
  }
  return max;
}

// Runde 17, point 10a: the box of a sketch selection was the box of its points; a curve bowing out past them was
// left out, so Align lined up the points instead of the outlines, and the frame round a two-point lens had no width.
describe("the box of sketch points with their curves (Runde 17)", () => {
  it("reaches as far as a curve bows out, exactly", () => {
    const turned = circle("c", 0, 0, 10, Math.PI / 4);
    const box = sketchPointsBounds(turned.points, turned.segments);
    // A circle drawn with four arcs bows out to r * 1.0002 or so; the box is the drawn curve's.
    expect(box.maxX).toBeGreaterThan(9.99);
    expect(box.maxX).toBeLessThan(10.01);
    expect(box.maxX).toBeCloseTo(sampledMaxX({ points: turned.points, segments: turned.segments }, turned.points.map((p) => p.id)), 5);
    // Points alone: 7.07.
    expect(sketchPointsBounds(turned.points).maxX).toBeCloseTo(10 * Math.SQRT1_2, 9);
  });

  it("gives a two-point lens its width", () => {
    const points: SketchPoint[] = [
      { id: "a", x: 0, z: 0, handleOut: { x: 13.333, z: 0 }, handleIn: { x: -13.333, z: 0 } },
      { id: "b", x: 0, z: 20, handleIn: { x: 13.333, z: 20 }, handleOut: { x: -13.333, z: 20 } },
    ];
    const segments: SketchSegment[] = [
      { id: "s0", kind: "bezier", startId: "a", endId: "b" },
      { id: "s1", kind: "bezier", startId: "b", endId: "a" },
    ];
    const box = sketchPointsBounds(points, segments);
    expect(box.maxX - box.minX).toBeCloseTo(20, 2);
  });

  it("is the points' box for straight sides and for curves with a handle missing", () => {
    const points: SketchPoint[] = [{ id: "a", x: 0, z: 0, handleOut: { x: 50, z: 50 } }, { id: "b", x: 40, z: 0 }, { id: "c", x: 40, z: 20 }];
    const segments: SketchSegment[] = [
      { id: "s0", kind: "bezier", startId: "a", endId: "b" },
      { id: "s1", startId: "b", endId: "c" } as SketchSegment,
    ];
    expect(sketchPointsBounds(points, segments)).toEqual({ minX: 0, maxX: 40, minZ: 0, maxZ: 20 });
  });

  it("lines a turned circle up on a locked square by its curve, not its points", () => {
    const turned = circle("c", 0, 50, 10, Math.PI / 4);
    const squarePoints: SketchPoint[] = [
      { id: "q0", x: 30, z: 0, locked: true }, { id: "q1", x: 40, z: 0, locked: true },
      { id: "q2", x: 40, z: 10, locked: true }, { id: "q3", x: 30, z: 10, locked: true },
    ];
    const squareSegments: SketchSegment[] = squarePoints.map((point, index) => ({ id: `qs${index}`, kind: "line", startId: point.id, endId: squarePoints[(index + 1) % 4].id }));
    const profile: SketchProfile = { points: [...turned.points, ...squarePoints], segments: [...turned.segments, ...squareSegments] };
    const moved = alignSketchSelection(profile, profile.points.map((point) => point.id), "right")!;
    const movedById = new Map(moved.map((point) => [point.id, point]));
    const aligned: SketchProfile = { ...profile, points: profile.points.map((point) => movedById.get(point.id) ?? point) };
    const circleIds = turned.points.map((point) => point.id);
    // Before, the circle's points stood on x = 40 and its curve 2.93 mm past the square.
    expect(sampledMaxX(aligned, circleIds)).toBeCloseTo(40, 3);
  });
});

// Runde 17, point 10b: make_exact waits up to 260 s on the MCP server, but the store gave up after 60 s.
describe("MCP command timeout (Runde 17)", () => {
  const editor = {
    editorId: "editor-ag17", editorNumber: 17017, projectId: "p", projectName: "t", url: "http://localhost:3000/?editor=1",
    focused: true, shapeCount: 0, selectedCount: 0, notice: "", lastError: null,
  };
  beforeEach(() => {
    vi.useFakeTimers();
    delete (globalThis as { __layerlingMcpStore?: unknown }).__layerlingMcpStore;
    registerLayerlingMcpEditor(editor);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits as long as a long command asks, up to thirteen minutes", async () => {
    let settled = false;
    void dispatchLayerlingMcpCommand({ editorId: editor.editorId, action: "make_exact", timeoutMs: 260_000 }).then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(65_000);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(200_000);
    expect(settled).toBe(true);
    expect(LAYERLING_MCP_COMMAND_TIMEOUT_LIMIT_MS).toBe(780_000);
  });

  it("keeps 15 s for a command that asks for nothing", async () => {
    let settled = false;
    void dispatchLayerlingMcpCommand({ editorId: editor.editorId, action: "list_objects" }).then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(14_000);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(settled).toBe(true);
  });
});
