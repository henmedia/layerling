import { describe, expect, it } from "vitest";
import { brickMeasures, brickSettings } from "@/lib/brick";
import { brickFitChanges, brickFitMessage, brickFitOf, withBrickFit, withKeptBrickFit } from "@/lib/brickFit";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const brick = (id: string, over: Partial<WorkplaneShape>): WorkplaneShape => ({
  ...makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "brick")!, { x: 0, z: 0 }),
  id,
  brickWidth: 1,
  brickLength: 4,
  ...over,
});
const pin = (shape: Partial<WorkplaneShape>) => brickMeasures(brickSettings(shape as WorkplaneShape)).pin;

describe("audit gp57-21: plain 1-wide brick keeps pins following brickPlay on Use for all bricks", () => {
  it("does not turn on a separate pin fit on plain 1-wide bricks, defaults, or status text, while still overriding bricks with brickPlayUnder", () => {
    const source = brick("a", { brickPlay: 0.1 });
    const otherPlain = brick("b", { brickPlay: 0 });
    const otherOwnPins = brick("c", { brickPlay: 0, brickPlayPins: 0.25 });
    const otherWithUnder = brick("d", { brickPlay: 0, brickPlayUnder: 0.3 });
    const fit = brickFitOf(brickSettings(source));

    expect(fit).toEqual({ play: 0.1, pins: null, wall: null });
    expect(brickFitMessage(fit)).not.toContain("·");

    const changes = new Map(brickFitChanges([source, otherPlain, otherOwnPins, otherWithUnder], fit).map(({ id, patch }) => [id, patch]));
    // The source 1x4 brick already has brickPlay 0.1 and no separate pin fit, so it must not be patched with brickPlayPins.
    expect(changes.has("a")).toBe(false);
    // Plain 1x4 brick gets brickPlay 0.1 and keeps brickPlayPins unset so "Own fit underneath" stays off.
    expect(changes.get("b")?.brickPlay).toBe(0.1);
    expect(changes.get("b")?.brickPlayPins).toBeUndefined();
    // 1x4 brick with its own pin fit (no brickPlayUnder) goes back to following brickPlay.
    expect(changes.get("c")?.brickPlay).toBe(0.1);
    expect(changes.get("c")?.brickPlayPins).toBeUndefined();
    // 1x4 brick with brickPlayUnder 0.3 keeps brickPlayUnder for tubes while its pins match source.
    expect(pin({ ...otherWithUnder, ...changes.get("d") })).toBeCloseTo(pin(source), 6);
    expect({ ...otherWithUnder, ...changes.get("d") }.brickPlayUnder).toBe(0.3);

    // Defaults without brickPlayUnder must not store brickPlayPins.
    const cleanDefaults = withBrickFit({}, fit);
    expect(cleanDefaults.brick?.brickPlayPins).toBeUndefined();
    // Defaults WITH brickPlayUnder keep brickPlayUnder and pin new 1-wide bricks to source's fit.
    const underDefaults = withBrickFit({ brick: { brickPlayUnder: 0.3 } }, fit);
    expect(underDefaults.brick?.brickPlayUnder).toBe(0.3);
    expect(pin(withKeptBrickFit("brick", { brickWidth: 1, brickLength: 4 }, underDefaults)!)).toBeCloseTo(pin(source), 6);
  });
});
