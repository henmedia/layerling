// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { openMcpEditor, prepareBrowser } from "./helpers/mcpRealEditor";

vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: () => null }));
vi.setConfig({ testTimeout: 90000 });

let editor: Awaited<ReturnType<typeof openMcpEditor>> | null = null;
beforeAll(async () => { prepareBrowser(); await import("@/components/LayerlingEditor"); }, 240000);
afterEach(async () => { await editor?.close(); editor = null; });
const box = (id: string, x: number, locked: boolean) => ({ id, kind: "box", name: id, x, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844", locked }) as unknown as WorkplaneShape;

it.each([
  ["cut_out", { hostId: "host", partId: "part" }], ["punch", { targetId: "host", punchId: "part" }], ["delete_faces", { id: "host", faceIds: [1] }],
])("%s leaves a locked body as it is and says so", async (action, params) => {
  editor = await openMcpEditor([box("host", 0, true), box("part", 10, false)]);
  const before = JSON.stringify((await editor.run("list_objects", {})).data);
  const answer = await editor.run(action, params);
  expect(answer.error).toMatch(/unlock/i);
  expect(JSON.stringify((await editor.run("list_objects", {})).data)).toBe(before);
});
