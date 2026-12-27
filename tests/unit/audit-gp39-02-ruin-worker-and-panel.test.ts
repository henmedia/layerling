import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMessage } from "@/lib/buildStamp";
import { normalizeRuinSettings } from "@/lib/brickRuin";
import { ruinTargetsStillValid } from "@/lib/editorBrickRuin";
import { packValue } from "@/lib/geometryTransfer";
import { LOOSE_BRICK_NAME } from "@/lib/surfaceTextureLooseBricks";
import type { WorkplaneShape } from "@/types/layerling";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: { preventDefault: () => void }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  posted: { requestId: number; task: string }[] = [];
  terminated = false;

  constructor() {
    FakeWorker.instances.push(this);
    queueMicrotask(() => {
      if (!this.terminated) this.onmessage?.({ data: buildMessage() });
    });
  }

  postMessage(message: { requestId: number; task: string }) {
    this.posted.push(message);
  }

  reply(requestId: number, value: unknown) {
    const packed = packValue(value);
    this.onmessage?.({ data: { requestId, ok: true, payload: packed.value, buffers: packed.buffers } });
  }

  terminate() {
    this.terminated = true;
  }
}

const flush = async () => {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
};

afterEach(() => {
  FakeWorker.instances = [];
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("audit gp39-02: overlapping brickRuin worker runs and Ruin panel guards", () => {
  it("aborts and replaces an in-flight brickRuin worker run when superseded so runs never pile up", async () => {
    vi.stubGlobal("window", { location: { href: "http://localhost/" } });
    vi.stubGlobal("Worker", FakeWorker);
    const { ruinedBricksOffThread } = await import("@/lib/geometryWorker");

    const body = new Float64Array(9);
    const shape = new Float64Array(9);
    const c1 = new AbortController();
    const c2 = new AbortController();
    let firstSettled = false;

    const p1 = ruinedBricksOffThread(body, [], shape, normalizeRuinSettings({ seed: 1 }), c1.signal).then(() => {
      firstSettled = true;
    });
    await flush();
    expect(FakeWorker.instances).toHaveLength(1);
    const w1 = FakeWorker.instances[0];
    expect(w1.posted).toHaveLength(1);
    expect(w1.posted[0].task).toBe("brickRuin");

    // Start second run while first is still running, then abort the first: stopAtWork replaces w1 immediately.
    const p2 = ruinedBricksOffThread(body, [], shape, normalizeRuinSettings({ seed: 2 }), c2.signal);
    await flush();
    c1.abort();
    await flush();

    expect(w1.terminated).toBe(true);
    expect(FakeWorker.instances).toHaveLength(2);
    const w2 = FakeWorker.instances[1];
    expect(w2.posted).toHaveLength(1);

    const expected = { gone: [0, 1], cuts: [], body: null, problem: null };
    w2.reply(w2.posted[0].requestId, expected);
    await expect(p2).resolves.toEqual(expected);
    await flush();
    expect(firstSettled).toBe(false);
    void p1;
  });

  it("closes Ruin targets when Undo or an edit breaks the house/cover pair", () => {
    const part = (id: string, name: string, extra: Partial<WorkplaneShape> = {}) =>
      ({ id, name, kind: "box", hole: false, x: 0, z: 0, width: 10, depth: 10, size: 10, height: 10, elevation: 0, ...extra }) as WorkplaneShape;
    const house = part("house", "House", { groupOperation: "bundle", groupedShapes: [part("w", "Wall"), part("b", LOOSE_BRICK_NAME)] });
    const cover = part("cover", "Cover");

    expect(ruinTargetsStillValid([house, cover], "cover", "house")).toBe(true);
    // Undo reverted house to a plain box under the same id
    expect(ruinTargetsStillValid([part("house", "House"), cover], "cover", "house")).toBe(false);
    // House toggled to hole while selected alone
    expect(ruinTargetsStillValid([{ ...house, hole: true }, cover], "cover", "house")).toBe(false);
    // Cover turned into a bundle or non-solid
    expect(ruinTargetsStillValid([house, { ...cover, groupOperation: "bundle", groupedShapes: [part("c1", "A")] }], "cover", "house")).toBe(false);
    expect(ruinTargetsStillValid([house, { ...cover, kind: "ruler" }], "cover", "house")).toBe(false);
  });

  it("wires AbortController, live house reference check and ruinTargetsStillValid in LayerlingEditor", () => {
    const src = readFileSync(resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const effectStart = src.indexOf("const ruinFoundRef = useRef");
    const effectEnd = src.indexOf("const applyRuin = useCallback", effectStart);
    const effectBlock = src.slice(effectStart, effectEnd);
    expect(effectBlock).toContain("new AbortController()");
    expect(effectBlock).toContain("ruinResult(opened, shape, settings, controller.signal)");
    expect(effectBlock).toContain("controller.abort()");
    expect(effectBlock).toContain("ruinFoundRef.current = null");

    const vpStart = src.indexOf(": punchTool?.ruin && ruinShown?.shape");
    expect(vpStart).toBeGreaterThan(-1);
    expect(src.slice(vpStart, vpStart + 320)).toContain("shape === ruinShown.house");

    const closeStart = src.indexOf("!punchSelectionStillMatches(selectedIds");
    expect(closeStart).toBeGreaterThan(-1);
    const closeEnd = src.indexOf("\n", closeStart);
    expect(src.slice(closeStart, closeEnd)).toContain("ruinTargetsStillValid(shapes, current.punchId, current.targetId)");
  });
});
