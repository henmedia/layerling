// The tests of headOffsetCrown3175.part1.e2e.ts to part2.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 2]);
import type { OcctKernel } from "occt-wasm";
import { HEAD_CROWN_CASES, initHeadCrownKernel, verifyHeadOffsets } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175: Offsetting an oval head keeps the crown smooth (reporter sizes).
 * Split across headOffsetCrown3175*.e2e.ts so CI runs the slow OCCT offset cases in parallel.
 */

describe("Issue #3175: oval head offset keeps the crown smooth (reporter sizes)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it.each(HEAD_CROWN_CASES.slice(0, 2))(
    "offsets cleanly (+3 sharp, +3 round, -3 round, -3 sharp) with sharp neck on sharp ($label)",
    (entry) => verifyHeadOffsets(cad, entry),
    300_000,
  );
});
