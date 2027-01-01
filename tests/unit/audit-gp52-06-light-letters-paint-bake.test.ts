import { describe, expect, it } from "vitest";
import { withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import { LIGHT_LETTERS_DEFAULTS } from "@/lib/lightLetters";
import { lightLettersOf } from "@/lib/editorLightLetters";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp52-06: withGroupColorsAsPaint clears lightLetters when stripping groupedShapes", () => {
  it("drops lightLetters from a baked mesh produced from a light letters bundle", () => {
    const partA = canonicalizeShape({
      id: "housing-h",
      name: "Housing H",
      kind: "box",
      color: "#2f3640",
      x: -10,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 25,
      rotation: 0,
    });
    const partB = canonicalizeShape({
      id: "cover-h",
      name: "Cover H",
      kind: "box",
      color: "#ffecb8",
      x: 15,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 5,
      rotation: 0,
    });
    const bundle: WorkplaneShape = canonicalizeShape({
      id: "sign-1",
      name: "Light letters",
      kind: "mesh",
      color: "#2f3640",
      x: 0,
      z: 0,
      elevation: 0,
      size: 50,
      width: 50,
      depth: 20,
      height: 25,
      rotation: 0,
      groupOperation: "bundle",
      groupedShapes: [partA, partB],
      lightLetters: { settings: { ...LIGHT_LETTERS_DEFAULTS, text: "H" } },
    });
    // Simulates shapeFromCadMesh(bundle, ...) spreading bundle fields onto the baked result.
    const bakedFromCad: WorkplaneShape = canonicalizeShape({
      ...bundle,
      kind: "mesh",
      cadBrep: "stub-brep",
    });

    const result = withGroupColorsAsPaint(bundle, bakedFromCad);
    expect(result.groupedShapes).toBeUndefined();
    expect(result.groupOperation).toBeUndefined();
    expect(result.lightLetters).toBeUndefined();
    expect(lightLettersOf(result)).toBeNull();
  });

  it("also drops lightLetters when a multicolor group carrying lightLetters falls back to withoutParts", () => {
    const partA = canonicalizeShape({
      id: "a",
      name: "A",
      kind: "box",
      color: "#2f3640",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 10,
      rotation: 0,
    });
    const partB = canonicalizeShape({
      id: "b",
      name: "B",
      kind: "box",
      color: "#ffecb8",
      x: 0,
      z: 0,
      elevation: 10,
      size: 20,
      width: 20,
      depth: 20,
      height: 5,
      rotation: 0,
    });
    const group: WorkplaneShape = canonicalizeShape({
      id: "sign-2",
      name: "Light letters",
      kind: "mesh",
      color: "#2f3640",
      x: 0,
      z: 0,
      elevation: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 15,
      rotation: 0,
      groupOperation: "group",
      multicolor: true,
      groupedShapes: [partA, partB],
      lightLetters: { settings: { ...LIGHT_LETTERS_DEFAULTS, text: "H" } },
    });
    const bakedFromCad: WorkplaneShape = canonicalizeShape({
      ...group,
      kind: "mesh",
      cadBrep: "stub-brep",
    });

    const result = withGroupColorsAsPaint(group, bakedFromCad, { outward: true });
    expect(result.groupedShapes).toBeUndefined();
    expect(result.lightLetters).toBeUndefined();
  });
});
