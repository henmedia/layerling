// The tests of headShellCrown3175Variants.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { itOfPart } from "../unit/partOfTests";
import { HEAD_CROWN_CASES, initHeadCrownKernel, verifyHeadShells } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175: Hollowing an oval head keeps the crown smooth (247x285, default, straight neck).
 * Split into parts (partOfTests.ts) so each variant runs in parallel with headShellCrown3175.e2e.ts.
 */
const it = itOfPart([1, 2, 3]);

describe("Issue #3175: hollowing an oval head keeps the crown smooth (variants)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it.each(HEAD_CROWN_CASES.slice(1))(
    "hollows without folding the crown ($label)",
    (entry) => verifyHeadShells(cad, entry),
    300_000,
  );
});
