import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { hollowedAlreadyRefusal } from "@/lib/hollowRoom";
import { setLanguage, t } from "@/lib/i18n";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshHollowRoute } from "@/lib/meshHollow";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { HALVES_HOLLOW_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/shellLimits";
import { localizedError } from "@/lib/userErrors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const catalog = (kind: string, over: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!), hole: false, ...over } as WorkplaneShape);

describe("Hollow on an egg in halves (gp33-94)", () => {
  // The kernel took 25 to 120 s to refuse these.
  it("says at once that the halves are hollow already where the wall finds no room in theirs", () => {
    for (const eggParts of ["screw", "slip", "click", "broken"] as const) {
      for (const openings of ["none", "top", "bottom"] as const) {
        expect(hollowedAlreadyRefusal(catalog("egg", { eggParts }), 2, openings), `${eggParts} ${openings}`).toBe(HALVES_HOLLOW_MESSAGE);
      }
    }
    expect(hollowedAlreadyRefusal(catalog("egg", { eggParts: "slip", rotationX: 90, x: 40 }), 2, "none")).toBe(HALVES_HOLLOW_MESSAGE);
  });

  it("still tries every wall that has room, and every egg in one piece", () => {
    // The kernel makes this one, exactly.
    expect(hollowedAlreadyRefusal(catalog("egg", { eggParts: "slip" }), 0.2, "none")).toBeNull();
    expect(hollowedAlreadyRefusal(catalog("egg", { eggParts: "slip" }), 0.6, "none")).toBeNull();
    expect(hollowedAlreadyRefusal(catalog("egg", { eggParts: "slip", eggWall: 6, eggWidth: 90, eggHeight: 120 }), 2, "none")).toBeNull();
    for (const eggParts of ["whole", "crack"] as const) expect(hollowedAlreadyRefusal(catalog("egg", { eggParts }), 2, "none")).toBeNull();
    expect(hollowedAlreadyRefusal(catalog("tube"), 40, "none")).toBeNull();
  });

  it("says of a transition with a wall what the kernel said after half a minute", () => {
    const walled = (loftWall: number) => catalog("loft", { loftWall });
    for (const openings of ["none", "top"] as const) expect(hollowedAlreadyRefusal(walled(2), 2, openings), openings).toBe(TOO_THICK_MESSAGE);
    expect(hollowedAlreadyRefusal(walled(2), 1.5, "none")).toBe(TOO_THICK_MESSAGE);
    expect(hollowedAlreadyRefusal(walled(2), 0.95, "none")).toBeNull();
    expect(hollowedAlreadyRefusal(walled(0), 2, "none")).toBeNull();
  });

  it("goes to the mesh at once with a cracked egg, which the kernel refused at every wall, and only with that", () => {
    expect(meshHollowRoute(catalog("egg", { eggParts: "crack" }))).toBe("mesh");
    for (const eggParts of ["whole", "slip", "broken"] as const) expect(meshHollowRoute(catalog("egg", { eggParts })), eggParts).toBe("kernel");
  });

  it("names the field of the wall in the person's language", async () => {
    await setLanguage("de", false);
    try {
      const said = cadModifierUserErrorMessage(HALVES_HOLLOW_MESSAGE);
      expect(said).toContain(`„${t("prop.bentTubeWall")}“`);
      expect(localizedError(HALVES_HOLLOW_MESSAGE)).toBe(said);
    } finally {
      await setLanguage("en", false);
    }
  });
});
