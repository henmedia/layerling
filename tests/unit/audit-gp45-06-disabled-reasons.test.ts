import { describe, expect, it } from "vitest";
import { missingForTool, type SelectionFacts } from "@/components/workplane/SecondaryToolbar";
import { MESSAGES_EN } from "@/lib/messages.en";

const nothing: SelectionFacts = { count: 0, locked: false, hasGroup: false, isMesh: false, loftable: false };

describe("GP45-06: disabled toolbar tool reasons stay truthful", () => {
  it("does not blame lock or shape-lock on read-only check tools when no visible bodies exist", () => {
    const lockedHidden: SelectionFacts = { ...nothing, count: 1, locked: true };
    const shapeLockedHidden: SelectionFacts = { ...nothing, count: 1, bodyLocked: true };
    for (const id of ["clearance-check", "print-check", "layer-check"]) {
      expect(missingForTool({ id, enabled: false, needs: "visibleBodies" }, false, lockedHidden), `${id} locked`).toBe(MESSAGES_EN["editor.needs.visibleBodies"]);
      expect(missingForTool({ id, enabled: false, needs: "visibleBodies" }, false, shapeLockedHidden), `${id} bodyLocked`).toBe(MESSAGES_EN["editor.needs.visibleBodies"]);
    }
  });

  it("does not blame shape-lock on tools that accept shape-locked bodies", () => {
    const oneShapeLocked: SelectionFacts = { ...nothing, count: 1, bodyLocked: true };
    const twoShapeLocked: SelectionFacts = { ...nothing, count: 2, bodyLocked: true };
    expect(missingForTool({ id: "lid", enabled: false, needs: "solid" }, false, oneShapeLocked)).toBe(MESSAGES_EN["editor.needs.solid"]);
    expect(missingForTool({ id: "mold", enabled: false, needs: "solid" }, false, oneShapeLocked)).toBe(MESSAGES_EN["editor.needs.solid"]);
    expect(missingForTool({ id: "group", enabled: false, needs: "twoBodies" }, false, twoShapeLocked)).toBe(MESSAGES_EN["editor.needs.twoBodies"]);
    expect(missingForTool({ id: "bundle", enabled: false, needs: "twoBodies" }, false, twoShapeLocked)).toBe(MESSAGES_EN["editor.needs.twoBodies"]);
    // Tools that ARE blocked by shape-lock still name it.
    expect(missingForTool({ id: "fillet", enabled: false, needs: "oneBody" }, false, oneShapeLocked)).toBe(MESSAGES_EN["status.shapeLockRefused"]);
    expect(missingForTool({ id: "delete", enabled: false, needs: "selection" }, false, oneShapeLocked)).toBe(MESSAGES_EN["status.shapeLockRefused"]);
    expect(missingForTool({ id: "mirror", enabled: false, needs: "selection" }, false, oneShapeLocked)).toBe(MESSAGES_EN["status.shapeLockRefused"]);
  });
});
