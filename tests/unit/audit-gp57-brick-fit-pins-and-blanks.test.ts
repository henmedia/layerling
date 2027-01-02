import { describe, expect, it } from "vitest";
import { brickMeasures, brickSettings } from "@/lib/brick";
import { brickFitChanges, brickFitOf, withBrickFit, withKeptBrickFit } from "@/lib/brickFit";
import { mcpShapeParams } from "@/lib/layerlingMcpProtocol";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const brick = (id: string, over: Partial<WorkplaneShape>): WorkplaneShape => ({
  ...makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "brick")!, { x: 0, z: 0 }), id, brickWidth: 1, brickLength: 4, ...over,
});
const pin = (shape: Partial<WorkplaneShape>) => brickMeasures(brickSettings(shape as WorkplaneShape)).pin;

describe("the fit of a brick with pins alone, used for all bricks", () => {
  const source = brick("a", { brickPlay: 0.1 });
  const fit = brickFitOf(brickSettings(source));

  it("reaches the pins of a brick with a fit of its own underneath", () => {
    const other = brick("b", { brickPlay: 0, brickPlayUnder: 0.3 });
    const [change] = brickFitChanges([source, other], fit).filter(({ id }) => id === "b");
    expect(pin({ ...other, ...change.patch })).toBeCloseTo(pin(source), 6);
    // The fit of its tubes, should it be made wider again, stays.
    expect({ ...other, ...change.patch }.brickPlayUnder).toBe(0.3);
  });

  it("reaches new bricks as well", () => {
    const made = withKeptBrickFit("brick", { brickWidth: 1, brickLength: 4 }, withBrickFit({ brick: { brickPlayUnder: 0.3 } }, fit));
    expect(pin(made!)).toBeCloseTo(pin(source), 6);
  });
});

it("takes an empty text for a switch as left out", () => {
  for (const [action, field] of [["show_overhangs", "enabled"], ["set_section_view", "flipped"], ["saved_view", "frame"], ["add_note", "forAi"], ["add_note", "at"], ["update_note", "forAi"]]) {
    expect(mcpShapeParams(action, { [field]: " ", keep: 1 })).toEqual({ keep: 1 });
  }
});
