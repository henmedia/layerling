// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { openMcpEditor, prepareBrowser } from "./helpers/mcpRealEditor";

vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: () => null }));
// The kernel's worker does not run here: two halves as it would give them.
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<object>()),
  splitShapesByPlaneOffThread: async (shapes: WorkplaneShape[]) => ({ status: "done", splitCount: 1, closedHoles: 0, replacements: new Map(shapes.map((shape) => [shape.id, [{ ...shape, id: "left" }, { ...shape, id: "right", x: 90 }]])), connectors: { placed: 2, faces: 1, tooSmall: 0, tooThin: 0 } }),
}));
vi.setConfig({ testTimeout: 90000 });

let editor: Awaited<ReturnType<typeof openMcpEditor>> | null = null;
beforeAll(async () => { prepareBrowser(); await import("@/components/LayerlingEditor"); }, 240000);
afterEach(async () => { await editor?.close(); editor = null; });
const box = { id: "box", kind: "box", name: "box", x: 0, z: 0, elevation: 0, width: 60, depth: 60, height: 40, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape;
const corners = [["a", 0, 0], ["b", 20, 0], ["c", 20, 20], ["d", 0, 20]] as const;
const sketch = {
  ...box, id: "sketch", x: 200, width: 20, depth: 20, height: 3,
  sketchProfile: { points: corners.map(([id, x, z]) => ({ id, x, z })), segments: corners.map(([id], index) => ({ id: `s${id}`, type: "line", startId: id, endId: corners[(index + 1) % 4]![0] })) },
} as unknown as WorkplaneShape;

it("perforate_face and split_objects name what they brought to the limit, and layer_icon refuses a count that is none", async () => {
  editor = await openMcpEditor([box, sketch]);
  const split = await editor.run("split_objects", { ids: ["box"], axis: "x", connectors: "dowels", connectorClearance: 50 });
  expect(split.error).toBeUndefined();
  expect(split.data!.note).toMatch(/connectorClearance 50 became [\d.]+/);
  await editor.run("delete_objects", { ids: (split.data!.objects as { id: string }[]).map((piece) => piece.id) });
  const made = await editor.run("create_shape", { kind: "box", width: 60, depth: 60, height: 5 });
  const holes = await editor.run("perforate_face", { targetId: made.data!.object!.id, size: 8, spacing: 4 });
  expect(holes.error).toBeUndefined();
  expect(holes.data!.note).toMatch(/spacing 4 became [\d.]+/);
  expect((await editor.run("layer_icon", { id: "sketch", count: "some" })).error).toContain("count must be a finite number");
});

it("split_objects does not name a number of connectors where points say how many", async () => {
  editor = await openMcpEditor([box]);
  const spots = [{ x: 0, z: 10, elevation: 20 }];
  const split = await editor.run("split_objects", { ids: ["box"], axis: "x", connectors: "dowels", connectorCount: 9999, connectorSpots: spots });
  expect(split.error).toBeUndefined();
  expect(split.data!.note).toBeUndefined();
});

it("perforate_face does not name a spacing or a head that its holes do not have", async () => {
  editor = await openMcpEditor([{ ...box, height: 5 }]);
  const holes = await editor.run("perforate_face", { targetId: "box", arrangement: "corners", size: 8, spacing: 4, headSize: 3 });
  expect(holes.error).toBeUndefined();
  expect(holes.data!.note).toBeUndefined();
});
