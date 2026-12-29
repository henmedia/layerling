import { it } from "vitest";
import { verifyBrickRuinCase } from "./helpers/brickRuinHarness";

/*
 * A turned brick wall broken with ragged roughness (Discussion #3107).
 * Kept in its own file so it runs in parallel with brickRuin.e2e.ts.
 */

// These three came out of the kernel up to 30 % too light when all holes were cut at once.
it.each([[33, 1, 1], [33, 0.3, 1], [33, 0.3, 2]])(
  "leaves an exact wall and the bricks that stay, turned by %i degrees, %f rough (break %i)",
  async (rotation, rough, seed) => {
    await verifyBrickRuinCase(rotation, rough, seed);
  },
  120_000,
);
