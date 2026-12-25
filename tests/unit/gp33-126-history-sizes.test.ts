import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { historyFreedBytes, historyStepSizes, historyTotalBytes, largestHistorySteps } from "@/lib/historyStepSizes";
import type { PaintStroke } from "@/lib/paint";
import type { WorkplaneShape } from "@/types/layerling";

/* Audit gp33-126 (Antigravity D4.2): what the project package keeps once counts once in the size of the history. */

const box = (patch: Record<string, unknown>) => ({ id: "a", name: "a", kind: "box", color: "#123456", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...patch }) as unknown as WorkplaneShape;
const picture = (seed: number) => ({ width: 512, height: 512, data: Buffer.from(new Uint8Array(512 * 512).fill(seed)).toString("base64") });
const texture = (own: unknown) => ({ pattern: "image", image: "own", imageOwn: own, depth: 0.6 });
const stroke = (from: number) => ({ mode: "faces", color: "#ff0000", size: [20, 10, 20], faces: Array.from({ length: 70_000 }, (_, index) => [index * 4 + from, 1]).flat(), faceCount: 280_000 }) as PaintStroke;
const moves = (patch: Record<string, unknown>, states = 10) => Array.from({ length: states }, (_, x) => editorHistoryEntry([box({ ...patch, x })], []));

describe("the size of the history", () => {
  const own = picture(3);
  it.each([
    ["one's own height picture of a texture and its layers", { surfaceTexture: texture(own), surfaceTextureLayers: [texture(own), texture(own)] }, own.data.length * 2],
    ["one's own height picture of a vase", { kind: "vase", vase: { patternImage: own } }, own.data.length * 2],
    ["the paint of a body", { paint: [stroke(0)] }, JSON.stringify(stroke(0)).length * 2],
  ])("counts %s once, and no step that only moved the body is among the largest", (_name, patch, once) => {
    const entries = moves({ groupedShapes: [box({ id: "p", ...patch })], ...patch });
    const sizes = historyStepSizes(entries);
    expect(sizes.total).toBeGreaterThan(once);
    expect(sizes.total).toBeLessThan(once + 200_000);
    expect(historyTotalBytes(entries)).toBe(sizes.total);
    expect(Math.max(...sizes.own)).toBeLessThan(20_000);
    expect(largestHistorySteps(sizes, 9)).toEqual([]);
    // All of them together free it.
    expect(historyFreedBytes(entries, entries.map((_, index) => index))).toBe(sizes.total);
  });

  it("a picture or paint only one step has is what that step takes", () => {
    const entries = [...moves({ surfaceTexture: texture(own) }, 3), ...moves({ surfaceTexture: texture(picture(4)) }, 1), ...moves({ paint: [stroke(1)] }, 1), ...moves({}, 1)];
    const { own: sizes } = historyStepSizes(entries);
    expect(sizes[1]).toBeLessThan(20_000);
    expect(sizes[3]).toBeGreaterThan(own.data.length * 2);
    expect(sizes[4]).toBeGreaterThan(1024 * 1024);
    expect(largestHistorySteps(historyStepSizes(entries), 5)).toEqual([4]);
  });
});
