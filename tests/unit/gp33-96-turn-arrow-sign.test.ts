// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { bodies, field, fields, openEditor, setupTurnArrowSignTest, type, unmountEditor } from "./helpers/turnArrowSignHarness";

/*
 * The green turn arrow turns about Y, and the panel's "Rotate Y" counts right-handed (#182): minus the inside turn about
 * z. The number typed at the arrow and the angle shown while it is dragged counted the other way: 0.37 typed at the arrow
 * stood as -0.37 in the panel. The real editor with its real view here; only the graphics card is left out.
 * Split across gp33-96-turn-arrow-sign.test.ts, gp33-96-turn-arrow-sign-modes.test.ts and gp33-96-turn-arrow-sign-drag.test.ts.
 */
setupTurnArrowSignTest();

describe("a number typed at a turn arrow is what the panel shows", () => {
  for (const [name, start] of [["a box", {}], ["a mirrored box", { mirrorX: true }], ["a cone mirrored front to back", { kind: "cone", mirrorZ: true }]] as const) {
    it(`${name}: each of the three arrows`, async () => {
      for (const at of ["X", "Y", "Z"] as const) {
        await openEditor([start as Partial<WorkplaneShape>]);
        expect(await type(at, "0.37"), at).toBe("0");
        expect(fields(), at).toEqual((["X", "Y", "Z"] as const).map((other) => (other === at ? 0.37 : 0)));
        // The box opens on what is there, a second number replaces it, and the same number again changes nothing.
        expect(await type(at, "-50"), at).toBe("0.37");
        expect(field(at), at).toBe(-50);
        const before = bodies()[0];
        expect(await type(at, null), at).toBe("-50");
        expect(bodies()[0], at).toBe(before);
        await unmountEditor();
      }
    });
  }

  it.each([[{ rotationZ: 315 }, "Y", "45"], [{ rotationZ: 180 }, "Y", "180"], [{ rotationZ: 359.63 }, "Y", "0.37"], [{ rotationX: 315 }, "X", "-45"], [{ rotation: 200 }, "Z", "-160"]] as const)("the box starts with the panel's number and leaves it: %j", async (start, at, shown) => {
    await openEditor([start]);
    const before = bodies()[0];
    expect(field(at)).toBe(Number(shown));
    expect(await type(at, null)).toBe(shown);
    expect(bodies()[0]).toBe(before);
    expect(field(at)).toBe(Number(shown));
  });
});
