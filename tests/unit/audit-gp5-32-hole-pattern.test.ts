import { beforeAll, describe, expect, it } from "vitest";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_HOLE_PATTERN, holePatternCenters, type HolePatternSettings } from "@/lib/holePattern";
import { holePatternShapes, readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp5-32: holePattern & holePatternShapes", () => {
  beforeAll(async () => {
    const mod = await import(pathToFileURL(join(process.cwd(), "node_modules/manifold-3d/manifold.js")).href);
    const wasm = await mod.default({ locateFile: () => join(process.cwd(), "node_modules/manifold-3d/manifold.wasm") });
    wasm.setup();
    rememberManifoldRuntime(wasm);
  });

  it("H4: perimeterRing accounts for holeAngle so 45-degree turned squares fit on a rectangular face", () => {
    const loop = [
      { u: -50, v: -40 },
      { u: 50, v: -40 },
      { u: 50, v: 40 },
      { u: -50, v: 40 },
    ];
    const settings: HolePatternSettings = {
      ...DEFAULT_HOLE_PATTERN,
      form: "square",
      arrangement: "perimeter",
      size: 10,
      spacing: 16,
      margin: 4,
      holeAngle: 45,
    };
    const result = holePatternCenters({ loops: [loop] }, settings, 6);
    expect(result.centers.length).toBeGreaterThan(0);
  });

  it("H3: cloning a hidden custom shape clears hidden on generated pattern pieces", () => {
    const plate: WorkplaneShape = {
      id: "plate-1",
      kind: "box",
      name: "Plate",
      color: "#cbd5e1",
      x: 0,
      z: 0,
      elevation: 0,
      width: 60,
      depth: 60,
      height: 6,
      size: 60,
      rotation: 0,
    };
    const mesh = meshForShape(plate);
    const positions = new Float32Array(mesh.faces.length * 9);
    for (let i = 0; i < mesh.faces.length; i += 1) {
      const [a, b, c] = mesh.faces[i];
      positions.set(mesh.vertices[a], i * 9);
      positions.set(mesh.vertices[b], i * 9 + 3);
      positions.set(mesh.vertices[c], i * 9 + 6);
    }
    const read = readHolePatternFace(positions, { x: 0, y: 6, z: 0 }, { x: 0, y: 1, z: 0 });
    expect(read.ok).toBe(true);
    if (!read.ok) return;

    const custom: WorkplaneShape = {
      id: "custom-hidden",
      kind: "cylinder",
      name: "Hidden Peg",
      color: "#ef4444",
      x: 0,
      z: 0,
      elevation: 0,
      width: 6,
      depth: 6,
      height: 4,
      size: 6,
      rotation: 0,
      hidden: true,
    };
    const plan = holePatternShapes(
      read.face,
      { ...DEFAULT_HOLE_PATTERN, form: "custom", customId: custom.id, customWidth: 6, customDepth: 6, spacing: 20, margin: 10 },
      "Peg",
      "preview",
      custom,
    );
    expect(plan.holes.length).toBeGreaterThan(0);
    expect(plan.holes.every((piece) => !piece.hidden)).toBe(true);
  });
});
