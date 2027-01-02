// The tests of cadHeadHollowMore.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 2, 3, 4]);
import type { ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { cad, head, headBody, HEAD_STYLES } from "./helpers/cadHeadHarness";

/*
 * Hollowing blank head styles 5-8 open at the neck (Discussion #2744).
 * Split with cadHeadHollow.e2e.ts so both halves run in parallel.
 */

describe("the blank head as an exact body: hollowing styles (2/2)", () => {
  it.each(HEAD_STYLES.slice(4))("can be hollowed out, open at the neck (%s)", (label, extra) => {
    const { solid } = headBody(head(extra));
    let shelled: ShapeHandle | null = null;
    try { shelled = shellSolid(cad, solid, 3, "bottom"); } catch (error) { throw new Error(`${label}: ${(error as Error).message}`); }
    expect(shelled, label).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle), label).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.5);
  });
});
