import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { cad, head, headBody, HEAD_STYLES } from "./helpers/cadHeadHarness";

/*
 * Hollowing blank head styles 1-4 open at the neck (Discussion #2744).
 * Split with cadHeadHollowMore.e2e.ts so both halves run in parallel.
 */

describe("the blank head as an exact body: hollowing styles (1/2)", () => {
  it.each(HEAD_STYLES.slice(0, 4))("can be hollowed out, open at the neck (%s)", (label, extra) => {
    const { solid } = headBody(head(extra));
    let shelled: ShapeHandle | null = null;
    try { shelled = shellSolid(cad, solid, 3, "bottom"); } catch (error) { throw new Error(`${label}: ${(error as Error).message}`); }
    expect(shelled, label).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle), label).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.5);
  });
});
