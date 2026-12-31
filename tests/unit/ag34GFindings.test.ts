import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { resizeShapeAlongFrameNormal } from "@/components/workplane/viewportResize";
import { contoursFromCommands, normalizeGlyphContours } from "@/lib/customFonts";
import type { WorkplaneShape } from "@/lib/workplaneShapes";

/* Antigravity round 34, fork G: points 21 (double click), 22, 24, 26, 32, 33. */

const root = join(__dirname, "..", "..", "apps", "web", "src");
const source = (path: string) => readFileSync(join(root, path), "utf8");

describe("double click in the 3D view (21, 22)", () => {
  const hook = source("components/workplane/useViewportDoubleClick.ts");
  const viewport = source("components/WorkplaneViewport.tsx");
  it("keeps the sketch of a body of locked shape shut", () => {
    expect(hook).toContain("if (!bodyLocked(shape)) onEditSketch?.();");
  });
  it("leaves a double click on a body to an open tool", () => {
    expect(hook).toContain("if (toolBlocksDoubleClick?.()) return;");
    expect(viewport).toMatch(/const toolBlocksDoubleClick = \(\) => Boolean\(\s*paintPickRef\.current \|\| surfaceRegionDrawingRef\.current \|\| modifierActiveRef\.current/);
    expect(viewport).toContain("pivotPickModeRef, toolBlocksDoubleClick, drawnWorkplane");
  });
});

describe("Escape in the printer's play and the history view (26)", () => {
  it("drops the typed play without closing the settings or keeping it on blur", () => {
    const play = source("components/workplane/SettingsLengthInput.tsx");
    expect(source("components/workplane/PrinterPlaySetting.tsx")).toContain("<SettingsLengthInput");
    expect(play).toContain("markEscapeHandled(event.nativeEvent);");
    expect(play).toContain("cancelledRef.current = true;");
    expect(play).toMatch(/if \(cancelledRef\.current\) \{\s*cancelledRef\.current = false;[^}]*return;/);
  });
  it("cancels an open delete question before closing the view", () => {
    const view = source("components/workplane/HistoryViewOverlay.tsx");
    expect(view).toMatch(/if \(confirmingSteps\) setConfirmingSteps\(null\);\s*else if \(confirmingDelete\) setConfirmingDelete\(false\);\s*else onClose\(\);/);
  });
});

describe("stretching a turned, mirrored mesh along the frame (24)", () => {
  // A lopsided body of two triangles, so a lost mirror shows.
  const positions = [0, 0, 0, 10, 0, 0, 0, 6, 0, 0, 0, 0, 0, 6, 0, 0, 0, 4];
  const mesh = (patch: Partial<WorkplaneShape>): WorkplaneShape => ({
    id: "mesh", name: "Mesh", kind: "mesh", x: 3, z: -2, elevation: 5, width: 10, depth: 4, height: 6, size: 10,
    rotation: 20, rotationX: 35, color: "#888888", hole: false,
    importedMesh: { positions, baseWidth: 10, baseDepth: 4, baseHeight: 6, triangleCount: 2, sourceFormat: "json" },
    ...patch,
  } as WorkplaneShape);
  const box = { id: "box", name: "Box", kind: "box", x: 40, z: 0, elevation: 0, width: 10, depth: 10, height: 10, size: 10, rotation: 0, color: "#888888", hole: false } as WorkplaneShape;
  // As the view draws it: turn, mirror, then the mesh about its middle height.
  const worldOf = (shape: WorkplaneShape) => {
    const matrix = new THREE.Matrix4()
      .makeTranslation(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z)
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
        THREE.MathUtils.degToRad(shape.rotationX ?? 0), THREE.MathUtils.degToRad(shape.rotation ?? 0), THREE.MathUtils.degToRad(shape.rotationZ ?? 0), "XYZ")))
      .multiply(new THREE.Matrix4().makeScale(shape.mirrorX ? -1 : 1, shape.mirrorY ? -1 : 1, shape.mirrorZ ? -1 : 1))
      .multiply(new THREE.Matrix4().makeTranslation(0, -shape.height / 2, 0));
    const out: number[] = [];
    const mesh = shape.importedMesh!;
    for (let index = 0; index < mesh.positions.length; index += 3) {
      const point = new THREE.Vector3(
        mesh.positions[index] * shape.width / mesh.baseWidth,
        mesh.positions[index + 1] * shape.height / mesh.baseHeight,
        mesh.positions[index + 2] * shape.depth / mesh.baseDepth,
      ).applyMatrix4(matrix);
      out.push(point.x, point.y, point.z);
    }
    // A mirror turns the triangles inside out: as a solid they face the other way.
    if (matrix.determinant() < 0) {
      for (let start = 0; start < out.length; start += 9) {
        for (let axis = 0; axis < 3; axis += 1) [out[start + 3 + axis], out[start + 6 + axis]] = [out[start + 6 + axis], out[start + 3 + axis]];
      }
    }
    return out;
  };
  for (const mirror of [{ mirrorX: true }, { mirrorX: true, mirrorZ: true }, { mirrorY: true }]) {
    it(`keeps the body where it was at the same height (${Object.keys(mirror).join(", ")})`, () => {
      const shape = mesh(mirror);
      const frame = selectionFrameForShapes([shape, box], [shape.id, box.id])!;
      const patch = resizeShapeAlongFrameNormal(shape, frame, frame.height, false);
      expect(patch.kind).toBe("mesh");
      expect(patch.mirrorX).toBeUndefined();
      const after = worldOf({ ...shape, ...patch } as WorkplaneShape);
      const before = worldOf(shape);
      expect(after).toHaveLength(before.length);
      after.forEach((value, index) => expect(value).toBeCloseTo(before[index]!, 6));
    });
  }
  it("leaves no parts behind on a group it bakes", () => {
    const group = mesh({ groupedShapes: [box], groupOperation: "bundle", groupedBaseWidth: 10, groupedBaseDepth: 4, groupedBaseHeight: 6 });
    const frame = selectionFrameForShapes([group, box], [group.id, box.id])!;
    const patch = resizeShapeAlongFrameNormal(group, frame, frame.height * 1.5, false);
    expect(patch.kind).toBe("mesh");
    expect("groupedShapes" in patch && patch.groupedShapes === undefined).toBe(true);
    expect(patch.groupOperation).toBeUndefined();
    expect(patch.groupedBaseWidth).toBeUndefined();
  });
});

describe("own fonts: a dot turned against its letter (32)", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });
  it("keeps the curves of a letter whose parts stand apart and turn different ways", () => {
    // A stem with a curved top, clockwise (y up), and a dot below it turning the other way.
    const clockwiseStem = [{ type: "M", x: 0, y: 100 }, { type: "Q", x1: 5, y1: 110, x: 10, y: 100 }, { type: "L", x: 10, y: 20 }, { type: "L", x: 0, y: 20 }, { type: "Z" }];
    const dot = [{ type: "M", x: 0, y: 0 }, { type: "L", x: 10, y: 0 }, { type: "L", x: 10, y: 10 }, { type: "L", x: 0, y: 10 }, { type: "Z" }];
    const contours = contoursFromCommands([...clockwiseStem, ...dot] as never);
    const out = normalizeGlyphContours(contours, runtime);
    expect(out).toHaveLength(2);
    expect(out.some((contour) => contour.segments.some((segment) => segment.type === "Q"))).toBe(true);
  });
  it("still merges contours that overlap", () => {
    const a = [{ type: "M", x: 0, y: 0 }, { type: "L", x: 0, y: 10 }, { type: "L", x: 10, y: 10 }, { type: "L", x: 10, y: 0 }, { type: "Z" }];
    const b = [{ type: "M", x: 5, y: 5 }, { type: "L", x: 5, y: 15 }, { type: "L", x: 15, y: 15 }, { type: "L", x: 15, y: 5 }, { type: "Z" }];
    const out = normalizeGlyphContours(contoursFromCommands([...a, ...b] as never), runtime);
    expect(out).toHaveLength(1);
  });
});

describe("icon tag layer widened with sharp corners (33)", () => {
  it("places each layer by the middle of what it really reaches", () => {
    const tags = source("lib/editorTextTags.ts");
    expect(tags).toContain("const earOffset = iconLayerMiddleOffset(runtime, area, layer, hole);");
    expect(tags).toMatch(/if \(!runtime \|\| !\(layer\.grow > 0\) \|\| join === "round"\) return roundOffset\(\);/);
  });
  it("writes the QR code's sizes in the app's language", () => {
    const qr = source("components/workplane/QrCodePanel.tsx");
    expect(qr).toContain("toLocaleString(numberLocale(), { maximumFractionDigits: 2 })");
    expect(qr).not.toContain('formatMm(moduleSize).replace(",", ".")');
  });
});
