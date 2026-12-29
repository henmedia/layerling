import { beforeAll, describe, it } from "vitest";
import type { OcctKernel } from "occt-wasm";
import { HEAD_CROWN_CASES, initHeadCrownKernel, verifyHeadShells } from "./helpers/headCrown3175Harness";

/*
 * Issue #3175: Hollowing an oval head keeps the crown smooth (reporter 241x278x303: 3 shell variants).
 * Split with headShellCrown3175Variants.e2e.ts so CI runs them in parallel.
 */

describe("Issue #3175: hollowing an oval head keeps the crown smooth (reporter)", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    cad = await initHeadCrownKernel();
  });

  it.each(HEAD_CROWN_CASES.slice(0, 1))(
    "hollows without folding the crown ($label)",
    (entry) => verifyHeadShells(cad, entry),
    120_000,
  );
});
