import { describe, expect, it } from "vitest";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { mcpProfileBarTypeChange } from "@/lib/mcpShapeSettings";
import { MAX_PROFILE_BAR_CLEARANCE, PROFILE_BAR_TYPES, type ProfileBarType } from "@/lib/profileBar";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const asset = toolbarShapeAssets.find((entry) => entry.id === "profileBar")!;
const SLOT_TYPES = new Set<ProfileBarType>(["slotted", "omega", "c"]);

function makeBar(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, undefined, fields),
    id: "bar-1",
    ...fields,
  } as WorkplaneShape);
}

describe("Audit gp38-01: profile bar MCP updates and summaries drop non-applicable fields", () => {
  it("never leaves profileBarDouble, profileBarBore, or profileBarSlot on types that lack them via mcpProfileBarTypeChange", () => {
    for (const type of PROFILE_BAR_TYPES) {
      const sameType = makeBar({ profileBarType: type });
      const samePatch: Partial<WorkplaneShape> = {
        profileBarDouble: true,
        profileBarBore: 5,
        profileBarSlot: 6,
      };
      const sameResult = { ...sameType, ...samePatch, ...mcpProfileBarTypeChange(sameType, samePatch) };

      if (type === "slotted") {
        expect(sameResult.profileBarDouble, `same-type ${type} double`).toBe(true);
        expect(sameResult.profileBarBore, `same-type ${type} bore`).toBe(5);
      } else {
        expect(sameResult.profileBarDouble, `same-type ${type} double`).toBeUndefined();
        expect(sameResult.profileBarBore, `same-type ${type} bore`).toBeUndefined();
      }
      if (SLOT_TYPES.has(type)) {
        expect(sameResult.profileBarSlot, `same-type ${type} slot`).toBe(6);
      } else {
        expect(sameResult.profileBarSlot, `same-type ${type} slot`).toBeUndefined();
      }

      // Switching from a 2-cell slotted bar to any other type also drops non-applicable fields even if sent in the patch.
      const doubleSlotted = makeBar({ profileBarType: "slotted", profileBarDouble: true, width: 20, height: 40 });
      const switchPatch: Partial<WorkplaneShape> = {
        profileBarType: type,
        profileBarDouble: true,
        profileBarBore: 5,
        profileBarSlot: 7,
      };
      const switched = { ...doubleSlotted, ...switchPatch, ...mcpProfileBarTypeChange(doubleSlotted, switchPatch) };

      if (type === "slotted") {
        expect(switched.profileBarDouble, `switch ${type} double`).toBe(true);
        expect(switched.profileBarBore, `switch ${type} bore`).toBe(5);
      } else {
        expect(switched.profileBarDouble, `switch ${type} double`).toBeUndefined();
        expect(switched.profileBarBore, `switch ${type} bore`).toBeUndefined();
        const saved = shapeDefaultsFromShape(canonicalizeShape(switched));
        expect(saved?.profileBarDouble, `defaults ${type} double`).toBeUndefined();
        expect(saved?.profileBarBore, `defaults ${type} bore`).toBeUndefined();
      }
      if (SLOT_TYPES.has(type)) {
        expect(switched.profileBarSlot, `switch ${type} slot`).toBe(7);
      } else {
        expect(switched.profileBarSlot, `switch ${type} slot`).toBeUndefined();
      }
    }
  });

  it("ignores baked non-parametric profile bars while still updating rotated parametricSource bars", () => {
    const baked = {
      ...makeBar({ profileBarType: "i" }),
      importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], triangleCount: 1 },
    } as WorkplaneShape;
    expect(mcpProfileBarTypeChange(baked, { profileBarType: "c" })).toEqual({});

    const rotatedParametric = {
      ...baked,
      parametricSource: { kind: "profileBar", width: 20, depth: 60, height: 20, size: 60, rotation: 0, rotationX: 90, rotationZ: 0 },
    } as WorkplaneShape;
    expect(mcpProfileBarTypeChange(rotatedParametric, { profileBarType: "c" })).toMatchObject({ profileBarType: "c", profileBarSlot: 6 });
  });

  it("omits non-applicable profileBarDouble and clamps stored profileBarClearance in mcpShapeSummary", () => {
    for (const type of PROFILE_BAR_TYPES) {
      const dirty = {
        ...makeBar({ profileBarType: type }),
        profileBarDouble: true,
        profileBarBore: 5,
        profileBarSlot: 8,
        profileBarClearance: 5,
      } as WorkplaneShape;
      const summary = mcpShapeSummary(dirty).settings as Record<string, unknown>;
      expect(summary.profileBarClearance, `${type} clearance`).toBe(MAX_PROFILE_BAR_CLEARANCE);
      if (type === "slotted") {
        expect(summary.profileBarDouble).toBe(true);
        expect(summary.profileBarBore).toBeDefined();
      } else {
        expect(summary, `${type} double`).not.toHaveProperty("profileBarDouble");
        expect(summary, `${type} bore`).not.toHaveProperty("profileBarBore");
      }
      if (SLOT_TYPES.has(type)) {
        expect(summary, `${type} slot`).toHaveProperty("profileBarSlot");
      } else {
        expect(summary, `${type} slot`).not.toHaveProperty("profileBarSlot");
      }
    }

    // Single-cell slotted bar with explicit false does not advertise profileBarDouble: false.
    const singleFalse = { ...makeBar({ profileBarType: "slotted" }), profileBarDouble: false } as WorkplaneShape;
    expect(mcpShapeSummary(singleFalse).settings).not.toHaveProperty("profileBarDouble");
  });
});
