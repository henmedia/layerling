import { beforeAll, describe, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { HEAD_CROWN_CASES, initHeadCrownKernel, verifyHeadOffsets } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175: Offsetting an oval head keeps the crown smooth (default and straight-neck sizes).
 * Kept in its own file so it runs in parallel with headOffsetCrown3175.e2e.ts.
 */

describe("Issue #3175: oval head offset keeps the crown smooth (default and straight neck)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it.each(HEAD_CROWN_CASES.slice(2))(
    "offsets cleanly (+3 sharp, +3 round, -3 round, -3 sharp) with sharp neck on sharp ($label)",
    (entry) => verifyHeadOffsets(cad, entry),
    120_000,
  );
});
