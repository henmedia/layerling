import { describe, expect, it } from "vitest";
import { hollowedAlreadyRefusal } from "@/lib/hollowRoom";
import { CANNOT_HOLLOW_MESSAGE } from "@/lib/shellLimits";
import { localizedError } from "@/lib/userErrors";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { wheelCompanion } from "@/lib/modelWheelEdit";
import { groupedShape } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";
import type { WheelFields, WheelKind } from "@/lib/modelWheel";

function makeWheel(kind: WheelKind, fields: WheelFields = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  return makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields);
}

describe("audit gp53-01: immediate hollow refusal for tyres, rims and wheel groups", () => {
  it("refuses plain tyres, rims, dense mesh-only tyres and grouped tyre+rim pairs before OCCT or mesh hollow", () => {
    const carTyre = makeWheel("tyre", { wheelPreset: "car" });
    const carTyreNoText = makeWheel("tyre", { wheelPreset: "car", tyreText: "" });
    const truckTyre = makeWheel("tyre", { wheelPreset: "truck" });
    const tractorTyre = makeWheel("tyre", { wheelPreset: "tractor" });
    const buggyHollowTyre = makeWheel("tyre", { wheelPreset: "buggy", tyreHollow: true });
    const denseTyre = makeWheel("tyre", { wheelPreset: "car", tyreTreadCount: 80, tyreTreadRows: 5 });
    const carRim = makeWheel("rim", { wheelPreset: "car" });
    const compRim = { ...wheelCompanion(carTyre)!, id: "comp-rim", name: "Car Rim" } as WorkplaneShape;
    const wheelPair = groupedShape([carTyre, compRim], "Wheel Pair");

    for (const shape of [carTyre, carTyreNoText, truckTyre, tractorTyre, buggyHollowTyre, denseTyre, carRim, wheelPair]) {
      expect(hollowedAlreadyRefusal(shape, 1.5, undefined)).toBe(CANNOT_HOLLOW_MESSAGE);
    }

    // The refusal message maps to a translated sentence.
    expect(localizedError(CANNOT_HOLLOW_MESSAGE)).not.toBe(CANNOT_HOLLOW_MESSAGE);
    expect(localizedError(CANNOT_HOLLOW_MESSAGE).length).toBeGreaterThan(20);
  });

  it("does not falsely refuse plain boxes or a box grouped with a tyre", () => {
    const box = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!, { x: 0, z: 0, elevation: 0 });
    const carTyre = makeWheel("tyre", { wheelPreset: "car" });
    const mixed = groupedShape([box, carTyre], "Box with Tyre");

    expect(hollowedAlreadyRefusal(box, 1.5, undefined)).toBeNull();
    expect(hollowedAlreadyRefusal(mixed, 1.5, undefined)).toBeNull();
  });
});
