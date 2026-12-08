import { afterEach, describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { MOLD_DEFAULTS, analyseKeptMoldMaster, analyseMoldForShapes, forgetMoldMaster, normalizeMoldOptions } from "@/lib/moldTool";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The master the geometry worker keeps for the mold panel's live check (Discussion #2232), on the real kernel: built
 * once under its key, checked again without the shapes, and let go. A check of the kept master says what a check of the
 * shapes says.
 */

// Manifold loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

const cube = (id: string, patch: Partial<WorkplaneShape> = {}) => (
  { id, name: id, kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, rotation: 0, width: 30, depth: 20, size: 30, height: 12, locked: false, hidden: false, ...patch } as WorkplaneShape
);

describe("the master kept for the mold panel", () => {
  afterEach(() => forgetMoldMaster());

  it("is built once under its key and checked again without the shapes", async () => {
    const targets = [cube("a"), cube("b", { x: 10, elevation: 6, width: 8, depth: 8, height: 14 })];
    const options = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "twoPart" });
    const plain = await analyseMoldForShapes(targets, options);
    expect("error" in plain).toBe(false);
    expect(await analyseKeptMoldMaster(1, targets, options)).toEqual(plain);
    expect(await analyseKeptMoldMaster(1, undefined, options)).toEqual(plain);
    const wider = { ...options, wall: 10, ears: true };
    expect(await analyseKeptMoldMaster(1, undefined, wider)).toEqual(await analyseMoldForShapes(targets, wider));
  });

  it("says that it is missing under another key, and after it was let go", async () => {
    const options = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "box" });
    expect(await analyseKeptMoldMaster(1, undefined, options)).toEqual({ missing: true });
    const first = await analyseKeptMoldMaster(1, [cube("a")], options);
    expect(await analyseKeptMoldMaster(2, undefined, options)).toEqual({ missing: true });
    // Another master under a new key takes the place of the one before.
    const second = await analyseKeptMoldMaster(2, [cube("a", { width: 50 })], options);
    expect(second).not.toEqual(first);
    expect(await analyseKeptMoldMaster(1, undefined, options)).toEqual({ missing: true });
    expect(await analyseKeptMoldMaster(2, undefined, options)).toEqual(second);
    forgetMoldMaster();
    expect(await analyseKeptMoldMaster(2, undefined, options)).toEqual({ missing: true });
  });

  it("keeps nothing of shapes that give no master", async () => {
    const options = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind: "twoPart" });
    const none = await analyseKeptMoldMaster(3, [cube("hole", { hole: true })], options);
    expect(none).toMatchObject({ analysis: null });
    expect("error" in none).toBe(true);
    expect(await analyseKeptMoldMaster(3, undefined, options)).toEqual({ missing: true });
  });
});
