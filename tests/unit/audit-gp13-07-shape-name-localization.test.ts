import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { openSolidAmongClosed } from "@/lib/editorBooleans";
import { describeHistoryStep } from "@/lib/historyStepDescription";
import { historyStepText, historyStepTextIn } from "@/lib/historyStepText";
import { setLanguage } from "@/lib/i18n";
import { scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import type { WorkplaneShape } from "@/types/layerling";

function shape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "shape-1",
    name: "Box",
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function openMeshBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const c = [
    [-5, 0, -5], [5, 0, -5], [5, 10, -5], [-5, 10, -5],
    [-5, 0, 5], [5, 0, 5], [5, 10, 5], [-5, 10, 5],
  ];
  const faces = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4],
    [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6],
  ];
  const positions = faces.flatMap((face) => face.flatMap((index) => c[index]));
  return {
    ...shape(overrides),
    kind: "mesh",
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    importedMesh: { positions, baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: faces.length, sourceFormat: "stl" },
  };
}

const entry = (shapes: WorkplaneShape[]) => editorHistoryEntry(shapes, [], []);
const step = (before: WorkplaneShape[], after: WorkplaneShape[]) => describeHistoryStep(entry(before), entry(after));

afterEach(() => {
  setLanguage("en", false);
});

describe("Audit gp13-07: history step sentences localize editor-assigned shape names", () => {
  it("localizes Group, Cylinder, Torus, Bundle, and numbered generated names in German, English, and French", async () => {
    const a = shape({ id: "a", name: "Box", kind: "box" });
    const b = shape({ id: "b", name: "Cylinder", kind: "cylinder" });
    const group = shape({ id: "g", name: "Group", kind: "group" as WorkplaneShape["kind"], groupedShapes: [a, b] });
    const bundle = shape({ id: "bn", name: "Bundle", kind: "group" as WorkplaneShape["kind"], groupOperation: "bundle", groupedShapes: [a, b] });
    const torus = shape({ id: "t", name: "Torus", kind: "torus" });
    const lug = shape({ id: "lug", name: "Lug 1", kind: "box" });

    const groupedStep = step([a, b], [group]);
    const deletedCylinder = step([a, b], [a]);
    const deletedTorus = step([a, torus], [a]);
    const deletedBundle = step([bundle], []);
    const deletedLug = step([lug], []);
    const renamedStep = step([a], [shape({ id: "a", name: "Deckel", kind: "box" })]);

    // German interface
    await setLanguage("de", false);
    expect(historyStepText(groupedStep, 2)).toBe("2 Objekte zu Gruppe gruppiert");
    expect(historyStepText(deletedCylinder, 2)).toBe("Zylinder gelöscht");
    expect(historyStepText(deletedTorus, 2)).toBe("Torus gelöscht");
    expect(historyStepText(deletedBundle, 2)).toBe("Bündel gelöscht");
    expect(historyStepText(deletedLug, 2)).toBe("Lasche 1 gelöscht");
    expect(historyStepText(renamedStep, 2)).toBe("Quader in Deckel umbenannt");

    // AI / MCP bridge in English stays English even while the interface is German
    expect(historyStepTextIn("en", groupedStep)).toBe("Grouped 2 objects into Group");
    expect(historyStepTextIn("en", deletedCylinder)).toBe("Deleted Cylinder");
    expect(historyStepTextIn("en", deletedBundle)).toBe("Deleted Bundle");
    expect(historyStepTextIn("en", deletedLug)).toBe("Deleted Lug 1");
    expect(historyStepTextIn("en", renamedStep)).toBe("Renamed Box to Deckel");

    // Switching language to French updates the EXACT SAME cached steps
    await setLanguage("fr", false);
    expect(historyStepText(groupedStep, 2)).toBe("2 objets regroupés en Groupe");
    expect(historyStepText(deletedCylinder, 2)).toBe("Suppression de Cylindre");
    expect(historyStepText(deletedTorus, 2)).toBe("Suppression de Anneau");
    expect(historyStepText(deletedBundle, 2)).toBe("Suppression de Lot");
    expect(historyStepText(deletedLug, 2)).toBe("Suppression de Patte 1");
    expect(historyStepText(renamedStep, 2)).toBe("Boîte renommé en Deckel");
    expect(historyStepTextIn("de", deletedTorus)).toBe("Torus gelöscht");
    expect(historyStepTextIn("fr", deletedTorus)).toBe("Suppression de Anneau");

    // Switching back to English updates them back
    await setLanguage("en", false);
    expect(historyStepText(groupedStep, 2)).toBe("Grouped 2 objects into Group");
    expect(historyStepText(deletedTorus, 2)).toBe("Deleted Torus");
  });

  it("keeps user-typed custom names untouched in every language", async () => {
    const custom = shape({ id: "c1", name: "My Housing", kind: "box" });
    // A Box manually renamed "Cylinder" is a custom name for a box, not a cylinder default.
    const boxNamedCylinder = shape({ id: "c2", name: "Cylinder", kind: "box" });
    const deletedCustom = step([custom], []);
    const deletedBoxNamedCylinder = step([boxNamedCylinder], []);

    await setLanguage("de", false);
    expect(historyStepText(deletedCustom, 2)).toBe("My Housing gelöscht");
    expect(historyStepText(deletedBoxNamedCylinder, 2)).toBe("Cylinder gelöscht");

    await setLanguage("fr", false);
    expect(historyStepText(deletedCustom, 2)).toBe("Suppression de My Housing");
    expect(historyStepText(deletedBoxNamedCylinder, 2)).toBe("Suppression de Cylinder");
  });
});

describe("Audit gp13-07: scale and boolean status helpers localize shape names", () => {
  it("localizes shape names in scaleShapesByPercent and scaleShapesByPercentKeepingZones errors", async () => {
    const box = shape({ id: "b1", name: "Box", kind: "box" });
    const group = shape({ id: "g1", name: "Group", kind: "group" as WorkplaneShape["kind"], groupedShapes: [shape({ id: "p1" }), shape({ id: "p2", x: 5 })] });
    const zone = shape({ id: "z1", name: "Zone", kind: "box", keepShapeZone: true });

    await setLanguage("de", false);
    const tooLargeDe = scaleShapesByPercent([box], 300, "together", () => 25);
    expect(tooLargeDe).toEqual({ ok: false, reason: "tooLarge", name: "Quader" });
    const zoneGroupDe = scaleShapesByPercentKeepingZones([group], 150, "together", () => 1000, [group, zone]);
    expect(zoneGroupDe).toEqual({ ok: false, reason: "zoneGroup", name: "Gruppe" });

    await setLanguage("fr", false);
    const tooLargeFr = scaleShapesByPercent([box], 300, "together", () => 25);
    expect(tooLargeFr).toEqual({ ok: false, reason: "tooLarge", name: "Boîte" });
    const zoneGroupFr = scaleShapesByPercentKeepingZones([group], 150, "together", () => 1000, [group, zone]);
    expect(zoneGroupFr).toEqual({ ok: false, reason: "zoneGroup", name: "Groupe" });

    await setLanguage("en", false);
    const tooLargeEn = scaleShapesByPercent([box], 300, "together", () => 25);
    expect(tooLargeEn).toEqual({ ok: false, reason: "tooLarge", name: "Box" });
  });

  it("localizes generated shape names in openSolidAmongClosed", async () => {
    const closed = shape({ id: "closed", name: "Box", kind: "box" });
    const openGroup = openMeshBox({ id: "open", name: "Group" });
    const hole = shape({ id: "hole", name: "Cylinder", kind: "cylinder", hole: true });

    await setLanguage("de", false);
    expect(openSolidAmongClosed([closed, openGroup], [hole])?.name).toBe("Gruppe");

    await setLanguage("fr", false);
    expect(openSolidAmongClosed([closed, openGroup], [hole])?.name).toBe("Groupe");

    await setLanguage("en", false);
    expect(openSolidAmongClosed([closed, openGroup], [hole])?.name).toBe("Group");
  });
});

describe("Audit gp13-07: HistoryViewOverlay and LayerlingEditor react to language changes", () => {
  it("recomputes HistoryViewOverlay listTexts when language changes", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/workplane/HistoryViewOverlay.tsx"), "utf8");
    const match = source.match(/const listTexts = useMemo\([\s\S]*?\[([^\]]+)\]/);
    expect(match?.[1]).toContain("language");
  });

  it("invalidates undoRedoHints when language changes", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain("undoRedoHints.language === editorLanguage");
  });
});
