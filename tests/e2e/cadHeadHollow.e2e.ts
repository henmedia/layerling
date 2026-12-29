import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { cad, head, headBody, HEAD_STYLES } from "./helpers/cadHeadHarness";

/*
 * Hollowing every blank head style open at the neck (Discussion #2744).
 * Kept in its own file so it runs in parallel with cadHead.e2e.ts.
 */

describe("the blank head as an exact body: hollowing every style", () => {
  it.each(HEAD_STYLES)("can be hollowed out, open at the neck (%s)", (label, extra) => {
    const { solid } = headBody(head(extra));
    let shelled: ShapeHandle | null = null;
    try { shelled = shellSolid(cad, solid, 3, "bottom"); } catch (error) { throw new Error(`${label}: ${(error as Error).message}`); }
    expect(shelled, label).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle), label).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.5);
  });
});
