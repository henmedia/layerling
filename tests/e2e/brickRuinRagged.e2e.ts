import { it } from "vitest";
import { verifyBrickRuinCase } from "./helpers/brickRuinHarness";

/*
 * A turned brick wall broken with ragged roughness 1.0 (Discussion #3107).
 * Split by case so all three ragged cases run in parallel with brickRuin.e2e.ts.
 */

it(
  "leaves an exact wall and the bricks that stay, turned by 33 degrees, 1 rough (break 1)",
  async () => {
    await verifyBrickRuinCase(33, 1, 1);
  },
  300_000,
);
