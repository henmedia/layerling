import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { displayShapeName, shapeKindLabel } from "@/lib/shapeCatalog";

describe("audit gp2-04: shape kind and unnamed shape labels", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("translates unnamed roundRoof, halfSphere and ring shapes instead of leaking raw camelCase kinds", async () => {
    await setLanguage("en", false);
    expect(displayShapeName({ kind: "roundRoof", name: "" })).toBe("Round Roof");
    expect(displayShapeName({ kind: "halfSphere", name: "" })).toBe("Half Sphere");
    expect(displayShapeName({ kind: "ring", name: "" })).toBe(t("shape.tube"));
    expect(displayShapeName({ kind: "ring", name: "", washer: true })).toBe(t("shape.washer"));

    await setLanguage("de", false);
    expect(displayShapeName({ kind: "roundRoof", name: "" })).toBe(t("shape.roundRoof"));
    expect(displayShapeName({ kind: "halfSphere", name: "" })).toBe(t("shape.halfSphere"));
    expect(displayShapeName({ kind: "ring", name: "" })).toBe(t("shape.tube"));
    expect(displayShapeName({ kind: "ring", name: "", washer: true })).toBe(t("shape.washer"));
  });

  it("resolves shapeKindLabel without leaking raw shape.ring or mislabelling washers and roofs", async () => {
    await setLanguage("de", false);
    expect(shapeKindLabel({ kind: "ring" })).toBe(t("shape.tube"));
    expect(shapeKindLabel({ kind: "ring" })).not.toBe("shape.ring");
    expect(shapeKindLabel({ kind: "tube", washer: true })).toBe(t("shape.washer"));
    expect(shapeKindLabel({ kind: "ring", washer: true })).toBe(t("shape.washer"));
    expect(shapeKindLabel({ kind: "polygon", polygonRoof: true })).toBe(t("shape.roof"));
    expect(shapeKindLabel({ kind: "archPart" })).toBe(t("shape.archPart"));
    expect(shapeKindLabel({ kind: "hirth" })).toBe(t("shape.hirth"));
  });
});
