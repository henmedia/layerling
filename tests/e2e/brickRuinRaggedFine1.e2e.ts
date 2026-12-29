import { it } from "vitest";
import { verifyBrickRuinCase } from "./helpers/brickRuinHarness";

/*
 * A turned brick wall broken with ragged roughness 0.3, break 1 (Discussion #3107).
 * Kept in its own file so it runs in parallel with brickRuinRagged.e2e.ts and brickRuinRaggedFine2.e2e.ts.
 */

it(
  "leaves an exact wall and the bricks that stay, turned by 33 degrees, 0.3 rough (break 1)",
  async () => {
    await verifyBrickRuinCase(33, 0.3, 1);
  },
  300_000,
);
