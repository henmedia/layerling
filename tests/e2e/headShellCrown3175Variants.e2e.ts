import { beforeAll, describe, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { HEAD_CROWN_CASES, initHeadCrownKernel, verifyHeadShells } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175: Hollowing an oval head keeps the crown smooth (247x285, default, straight neck).
 * Kept in its own file so it runs in parallel with headShellCrown3175.e2e.ts.
 */

describe("Issue #3175: hollowing an oval head keeps the crown smooth (variants)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it.each(HEAD_CROWN_CASES.slice(1))(
    "hollows without folding the crown ($label)",
    (entry) => verifyHeadShells(cad, entry),
    120_000,
  );
});
