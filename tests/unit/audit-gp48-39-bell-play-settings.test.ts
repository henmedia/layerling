import { describe, expect, it } from "vitest";
import { specialFieldsForShape } from "@/components/workplane/WorkspaceSettingsModal";
import { printerPlayShapeStart, withPrinterPlay } from "@/lib/printerPlay";
import { makeShapeFromAsset, shapeAssetDefaultDimensions, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SHELF_CONNECTOR_CLEARANCE } from "@/lib/shelfConnector";

describe("gp48-39: bellEnd printerPlay in shape defaults and new shapes", () => {
  it("applies printer play to bellClearance for tube, ring and bentTube in specialFieldsForShape", () => {
    for (const kind of ["tube", "ring", "bentTube"] as const) {
      const dims = shapeAssetDefaultDimensions(kind);
      const withPlay = specialFieldsForShape(kind, dims, {}, 0.15).find((f) => f.key === "bellClearance");
      const withoutPlay = specialFieldsForShape(kind, dims, {}, null).find((f) => f.key === "bellClearance");
      expect(withPlay?.type === "number" ? withPlay.defaultValue : undefined).toBe(0.15);
      expect(withoutPlay?.type === "number" ? withoutPlay.defaultValue : undefined).toBe(0.2);
      expect(printerPlayShapeStart(kind, 0.15)).toEqual({ bellClearance: 0.15 });
      expect(printerPlayShapeStart(kind, null)).toEqual({});
    }
  });

  it("applies printer play when creating a bell-end tube/bentTube from saved defaults, while leaving plain tubes without bellClearance", () => {
    const tubeAsset = toolbarShapeAssets.find((a) => a.kind === "tube")!;
    const bentAsset = toolbarShapeAssets.find((a) => a.kind === "bentTube")!;

    const plainTube = makeShapeFromAsset(tubeAsset, undefined, withPrinterPlay("tube", undefined, 0.15));
    expect(plainTube.bellEnd).toBeUndefined();
    expect(plainTube.bellClearance).toBeUndefined();

    const bellTube = makeShapeFromAsset(tubeAsset, undefined, withPrinterPlay("tube", { bellEnd: "end" }, 0.15));
    expect(bellTube.bellEnd).toBe("end");
    expect(bellTube.bellClearance).toBe(0.15);

    const explicitTube = makeShapeFromAsset(tubeAsset, undefined, withPrinterPlay("tube", { bellEnd: "end", bellClearance: 0.35 }, 0.15));
    expect(explicitTube.bellClearance).toBe(0.35);

    const plainBent = makeShapeFromAsset(bentAsset, undefined, withPrinterPlay("bentTube", undefined, 0.15));
    expect(plainBent.bellEnd).toBeUndefined();
    expect(plainBent.bellClearance).toBeUndefined();

    const bellBent = makeShapeFromAsset(bentAsset, undefined, withPrinterPlay("bentTube", { bellEnd: "start" }, 0.15));
    expect(bellBent.bellEnd).toBe("start");
    expect(bellBent.bellClearance).toBe(0.15);
  });

  it("keeps shelfConnectorClearance on its own default (bought shelf board, not printed pin-in-hole)", () => {
    const dims = shapeAssetDefaultDimensions("shelfConnector");
    const field = specialFieldsForShape("shelfConnector", dims, {}, 0.15).find((f) => f.key === "shelfConnectorClearance");
    expect(field?.type === "number" ? field.defaultValue : undefined).toBe(DEFAULT_SHELF_CONNECTOR_CLEARANCE);
    expect(printerPlayShapeStart("shelfConnector", 0.15)).toEqual({});
  });
});
