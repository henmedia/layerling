// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { bodies, drag, field, openEditor, setupTurnArrowSignTest, unmountEditor } from "./helpers/turnArrowSignHarness";

/*
 * Turn arrow drag and wheel-step checks (#182).
 * Split from gp33-96-turn-arrow-sign.test.ts so CI runs them in parallel.
 */
setupTurnArrowSignTest();

describe("the angle shown at a turn arrow while it is dragged", () => {
  it.each([[60, 40], [-70, -30], [300, 160]] as const)("is what the panel shows, with the mouse wheel's steps, for a pull of %i, %i", async (x, y) => {
    for (const at of ["X", "Y", "Z"] as const) {
      await openEditor([{}]);
      const { pressed, pulled, wheeled } = await drag(at, [x, y], 3);
      expect(pressed, at).toBe(0);
      expect(pulled, at).not.toBe(0);
      expect(wheeled, `${at}: a notch up adds`).toBeCloseTo(pulled + 0.3, 6);
      expect(field(at), at).toBeCloseTo(wheeled > 180 ? wheeled - 360 : wheeled <= -180 ? wheeled + 360 : wheeled, 6);
      await unmountEditor();
    }
  });

  it("starts at zero when the arrow of a turned body is pressed (Discussion #2961)", async () => {
    await openEditor([{ rotationZ: 330 }]);
    const { pressed } = await drag("Y", [80, 40]);
    expect(pressed).toBe(0);
  });

  it("turns the body the same way as ever: the arrow follows the pointer", async () => {
    // Read on 1.213.0: only the number changed its sign, not the turn.
    await openEditor([{}]);
    await drag("Y", [60, 40]);
    expect(bodies()[0].rotationZ).toBe(315);
  });
});
