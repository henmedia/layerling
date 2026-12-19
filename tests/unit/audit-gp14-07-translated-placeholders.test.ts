import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { problemText as attachmentProblemUiText } from "@/components/workplane/AttachmentsPanel";
import { fitColorPieces } from "@/lib/colorSplitShapes";
import { splitFitNotice, splitNotClosedMessage, splitShapeIfCrossed } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { flexiErrorMessage } from "@/lib/flexiJoints";
import { setLanguage, t, type Language } from "@/lib/i18n";
import { lidErrorMessage } from "@/lib/lidTool";
import { moldErrorMessage } from "@/lib/moldTool";
import { displayShapeName } from "@/lib/shapeCatalog";
import { localizedError } from "@/lib/userErrors";
import type { WorkplaneShape } from "@/types/layerling";

const LOCALES: Language[] = ["de", "fr", "ja", "ar"];

function makeShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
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

function degenerateMeshShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  // Single zero-area collinear triangle spanning x = -5..5: crosses x = 0, produces no closed Manifold solid,
  // and hits splitShapeHalves's notClosed branch without open boundary loops.
  return {
    ...makeShape(overrides),
    kind: "mesh",
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    importedMesh: {
      positions: [-5, 0, 0, 5, 0, 0, 0, 0, 0],
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: 1,
      sourceFormat: "stl",
    },
  };
}

function openNonManifoldMeshShape(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  // Two closed tetrahedra sharing a single edge with a duplicate face (non-manifold, 0 open hole loops),
  // spanning x = -5..5 so it crosses x = 0 and hits split.error.notClosed rather than openHolesError.
  const v0 = [-5, 0, -5], v1 = [5, 0, -5], v2 = [0, 0, 5], v3 = [0, 10, 0];
  const faces = [
    [v0, v2, v1], [v0, v1, v3], [v1, v2, v3], [v2, v0, v3],
    // Duplicate face makes every edge of it non-manifold (3 incident faces) without open boundary loops.
    [v0, v1, v3],
  ];
  const positions = faces.flatMap((face) => face.flat());
  return {
    ...makeShape(overrides),
    kind: "mesh",
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    importedMesh: {
      positions,
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: faces.length,
      sourceFormat: "stl",
    },
  };
}

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

afterEach(async () => {
  await setLanguage("en", false);
});

describe("Audit gp14-07: no internal English values inside translated messages (DE, FR, JA, AR)", () => {
  it("localizes the .txt kind in attachment content errors instead of leaking English 'text'", async () => {
    for (const lang of LOCALES) {
      await setLanguage(lang, false);
      const message = attachmentProblemUiText("content", "notes.txt");
      expect(message).toContain(t("shape.text"));
      expect(message).not.toMatch(/\btext\b/);
      // Format acronyms stay as-is
      expect(attachmentProblemUiText("content", "photo.png")).toContain("PNG");
    }
    await setLanguage("en", false);
    expect(attachmentProblemUiText("content", "notes.txt")).toBe('"notes.txt" is not a real text file.');
  });

  it("does not leak internal Manifold status or 'empty' in split not-closed errors", async () => {
    for (const lang of LOCALES) {
      await setLanguage(lang, false);
      for (const status of [undefined, "NotManifold", "InvalidConstruction", "NonFiniteVertex"]) {
        const message = splitNotClosedMessage(status);
        expect(message).not.toMatch(/\bempty\b|NotManifold|InvalidConstruction|NonFiniteVertex/i);
        expect(message).toBe(t("boltSplit.error.notClosed"));
      }
      expect(splitNotClosedMessage("ResultTooLarge")).toBe(t("error.outOfMemory"));
    }
  });

  it("localizes known kernel and surface error details in flexi, lid, mold, and userErrors", async () => {
    for (const lang of LOCALES) {
      await setLanguage(lang, false);
      const meshOpen = t("error.meshOpen");
      const outOfMemory = t("error.outOfMemory");
      const noMeshData = t("error.noMeshData");

      expect(flexiErrorMessage({ code: "kernel", message: "Not manifold" })).toContain(meshOpen);
      expect(flexiErrorMessage({ code: "kernel", message: "Out of memory" })).toContain(outOfMemory);
      expect(lidErrorMessage({ code: "kernel", message: "Not manifold" })).toContain(meshOpen);
      expect(lidErrorMessage({ code: "kernel", message: "The lid cannot be built as an exact body" })).toBe(t("lid.error.kernelUnknown"));
      expect(moldErrorMessage("kernel", "Out of memory")).toContain(outOfMemory);
      expect(localizedError("NotManifold")).toBe(meshOpen);
      expect(localizedError("The body has no usable triangles")).toBe(noMeshData);

      // Real Manifold split on a non-manifold mesh must localize "Not manifold" inside split.error.kernel
      const splitOutcome = await splitShapeIfCrossed(openNonManifoldMeshShape({ id: "nm-1", name: "Broken" }), {
        position: 0,
        normal: [1, 0, 0],
      });
      expect("error" in splitOutcome).toBe(true);
      if ("error" in splitOutcome) {
        expect(splitOutcome.error).toContain(meshOpen);
        expect(splitOutcome.error).not.toMatch(/:\s*Not manifold\b/);
      }
    }
  });

  it("localizes editor-assigned shape names in splitFitNotice and fitColorPieces while keeping custom names", async () => {
    const oversizedBox = makeShape({
      id: "big-box",
      name: "Box",
      kind: "box",
      width: 300,
      depth: 300,
      height: 20,
      size: 300,
    });
    const customPart = makeShape({
      id: "custom-1",
      name: "MyPlate",
      kind: "box",
      width: 300,
      depth: 300,
      height: 20,
      size: 300,
    });
    const smallBed = { width: 100, depth: 100, height: 100, round: false };
    const noCut = async () => ({ status: "done" as const, replacements: new Map(), splitCount: 0, closedHoles: 0 });

    for (const lang of LOCALES) {
      await setLanguage(lang, false);
      const localizedBox = displayShapeName(oversizedBox);
      expect(localizedBox).not.toBe("Box");

      const notice = splitFitNotice([oversizedBox, customPart], smallBed, "Cut", { kind: "none" });
      expect(notice).toContain(localizedBox);
      expect(notice).toContain("MyPlate");
      expect(notice).not.toMatch(/\bBox\b/);

      const colorFit = await fitColorPieces([oversizedBox, customPart], smallBed, 200, { kind: "none" }, noCut);
      expect(colorFit.status).toBe("done");
      if (colorFit.status === "done") {
        expect(colorFit.unfit).toEqual([localizedBox, "MyPlate"]);
      }
    }
  });
});
