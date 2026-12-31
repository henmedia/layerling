import { it } from "vitest";
import { verifyBrickRuinCase } from "./helpers/brickRuinHarness";

/*
 * A turned brick wall broken with ragged roughness 0.3, break 2 (Discussion #3107).
 * Kept in its own file so it runs in parallel with brickRuinRagged.e2e.ts and brickRuinRaggedFine1.e2e.ts.
 */

it(
  "leaves an exact wall and the bricks that stay, turned by 33 degrees, 0.3 rough (break 2)",
  async () => {
    await verifyBrickRuinCase(33, 0.3, 2);
  },
  300_000,
);
