// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { openMcpEditor, prepareBrowser } from "./helpers/mcpRealEditor";

vi.mock("@/components/WorkplaneViewport", async (original) => ({ ...(await original<object>()), WorkplaneViewport: () => null }));
vi.setConfig({ testTimeout: 60000 });

let editor: Awaited<ReturnType<typeof openMcpEditor>> | null = null;
beforeAll(async () => { prepareBrowser(); await import("@/components/LayerlingEditor"); }, 240000);
afterEach(async () => { await editor?.close(); editor = null; });

it("names a capsule's end ratio that was brought to the limit, when it is made and when it is changed", async () => {
  editor = await openMcpEditor([]);
  const made = await editor.run("create_shape", { kind: "slot", width: 40, depth: 20, height: 5, slotEndRatio: 0.01 });
  expect(made).toMatchObject({ ok: true, data: { note: "Not every number could be used as given: slotEndRatio 0.01 became 0.1." } });
  const id = made.data!.object!.id;
  expect((await editor.run("update_object", { id, slotEndRatio: 3 })).data!.note).toBe("Not every number could be used as given: slotEndRatio 3 became 1.");
  expect((await editor.run("update_object", { id, slotEndRatio: 0.5 })).data).not.toHaveProperty("note");
});
