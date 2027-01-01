import { readFileSync } from "node:fs";
import path, { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { JIGSAW_DEFAULTS, jigsawOutline, jigsawShapes } from "@/lib/jigsawPuzzle";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("node_modules/manifold-3d") + sep).href);
  await getManifoldRuntime();
});

const box = (id: string, width: number, depth: number, height: number, elevation = 0, hole = false): WorkplaneShape => ({
  id,
  name: id,
  kind: "box",
  color: "#cc8844",
  x: 0,
  z: 0,
  elevation,
  width,
  depth,
  height,
  size: Math.max(width, depth),
  rotation: 0,
  hole,
});

describe("audit gp52-03: jigsaw puzzle warns on a closed hollow plate without refusing", () => {
  it("flags a closed hollow plate in jigsawOutline and jigsawShapes while still cutting the pieces", async () => {
    const outer = box("outer", 100, 80, 10, 0, false);
    const cavity = box("cavity", 80, 60, 4, 3, true);

    const seen = await jigsawOutline([outer, cavity]);
    expect(seen.outline).not.toBeNull();
    expect(seen.outline!.hollow).toBe(true);

    const made = await jigsawShapes([outer, cavity], { ...JIGSAW_DEFAULTS, columns: 3, rows: 3 }, seen.outline);
    expect(made.pieces).not.toBeNull();
    expect(made.pieces!.length).toBe(9);
    expect("hollow" in made && made.hollow).toBe(true);
  });

  it("does not flag a solid plate, a plate with a through-hole, or an open-top hollow tray", async () => {
    const solid = box("solid", 100, 80, 10, 0, false);
    const throughHole = box("through", 20, 20, 14, -2, true);
    const openCavity = box("open", 90, 70, 10, 2, true);

    const solidSeen = await jigsawOutline([solid]);
    expect(solidSeen.outline?.hollow).toBeUndefined();

    const holeSeen = await jigsawOutline([solid, throughHole]);
    expect(holeSeen.outline?.hollow).toBeUndefined();

    const openSeen = await jigsawOutline([solid, openCavity]);
    expect(openSeen.outline?.hollow).toBeUndefined();
  });

  it("wires the hollow warning into both JigsawPanel and the jigsaw_puzzle AI bridge response", () => {
    const panel = readFileSync(path.resolve("apps/web/src/components/workplane/JigsawPanel.tsx"), "utf8");
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(panel).toContain('puzzle.hollow ? <span className="shell-openings-summary" role="alert">{t("jigsaw.hollowWarning")}</span>');
    expect(editor).toContain('result.hollow ? { warning: translate("en", "jigsaw.hollowWarning") }');
  });
});
