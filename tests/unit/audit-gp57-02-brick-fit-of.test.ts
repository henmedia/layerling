import { describe, expect, it } from "vitest";
import { brickSettings } from "@/lib/brick";
import { brickFitMessage, brickFitOf, withBrickFit } from "@/lib/brickFit";

describe("audit gp57-02: brickFitOf hands on only the fits this brick has", () => {
  it("omits pins on a tubes-only brick so it does not wipe saved pin fits", () => {
    const fit = brickFitOf(brickSettings({ brickLength: 4, brickWidth: 2, brickPlay: 0, brickPlayUnder: 0.15, brickPlayPins: 0.25 }));
    expect(fit).toEqual({ play: 0, under: 0.15, bore: null, wall: null });
    expect(fit).not.toHaveProperty("pins");
    const defaults = withBrickFit({ brick: { brickPlayPins: 0.2 } }, fit);
    expect(defaults.brick?.brickPlayPins).toBe(0.2);
  });

  it("omits under on a pins-only brick and preserves legacy brickPlayUnder as the pin fit", () => {
    const fit = brickFitOf(brickSettings({ brickLength: 4, brickWidth: 1, brickPlay: 0, brickPlayPins: 0.25 }));
    expect(fit).toEqual({ play: 0, pins: 0.25, wall: null });
    expect(fit).not.toHaveProperty("under");
    const defaults = withBrickFit({ brick: { brickPlayUnder: 0.15 } }, fit);
    expect(defaults.brick?.brickPlayUnder).toBe(0.15);

    const legacy = brickFitOf(brickSettings({ brickLength: 4, brickWidth: 1, brickPlay: 0, brickPlayUnder: 0.15 }));
    expect(legacy).toEqual({ play: 0, pins: 0.15, wall: null });
  });

  it("hands on only pins and wall from a 1x4 undersideHole and formats its status cleanly", () => {
    const fit = brickFitOf(brickSettings({ brickType: "undersideHole", brickLength: 4, brickWidth: 1, brickPlay: 0.1 }));
    expect(fit).toEqual({ pins: 0.1, wall: null });
    expect(brickFitMessage(fit)).toBe("Fit underneath for all bricks: 0.1 mm");
  });
});
