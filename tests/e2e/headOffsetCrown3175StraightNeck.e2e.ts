import { beforeAll, describe, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { HEAD_CROWN_CASES, initHeadCrownKernel, verifyHeadOffsets } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175: Offsetting an oval head keeps the crown smooth (straight-neck size).
 * Split with headOffsetCrown3175Defaults.e2e.ts so both run in parallel.
 */

describe("Issue #3175: oval head offset keeps the crown smooth (straight neck)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it.each([HEAD_CROWN_CASES[3]])(
    "offsets cleanly (+3 sharp, +3 round, -3 round, -3 sharp) with sharp neck on sharp ($label)",
    (entry) => verifyHeadOffsets(cad, entry),
    120_000,
  );
});
