import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { shellSolid } from "@/lib/cadShell";
import { shellDividersSolid } from "@/lib/cadShellGrid";
import { shellStackSolid } from "@/lib/cadShellStack";
import { shellStackRoom } from "@/lib/shellStackLimits";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { lidForShapes, LID_DEFAULTS } from "@/lib/lidTool";
import { setLanguage } from "@/lib/i18n";

describe("Audit gp5-41: dividers and scoops in stackable rounded box with hollow foot", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
    const manifold = await manifoldModule();
    manifold.setup();
    rememberManifoldRuntime(manifold);
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    await setLanguage("en", false);
  });

  it("builds valid dividers and multi-side scoops in a stackable rounded box with a hollow foot, and takes a lid with click bumps on dividers", async () => {
    const rbox = {
      id: "rbox-stack",
      name: "Rounded Box",
      kind: "roundedBox",
      x: 0,
      z: 0,
      elevation: 0,
      size: 80,
      width: 80,
      depth: 60,
      height: 35,
      rotation: 0,
      color: "#3388cc",
      cornerFillet: 4,
      topBottomFillet: 0,
    } as WorkplaneShape;
    const orig = profileExtrusionSolid(cad, cadModifierProfileForShape(rbox) as CadModifierProfilePart);
    const shelled = shellSolid(cad, orig, 2, "top", "round");
    const stacked = shellStackSolid(cad, shelled, 4, 2, orig, { hollow: true });
    try {
      const divided = shellDividersSolid(
        cad,
        orig,
        stacked,
        {
          x: 2,
          z: 2,
          thickness: 2,
          scoops: [
            { x: 15, z: 15, side: "front" },
            { x: 15, z: 15, side: "left" },
          ],
        },
        2,
        null,
        shellStackRoom(4),
      );
      try {
        expect(cad.isValid(divided)).toBe(true);
        expect(cad.getVolume(divided)).toBeGreaterThan(cad.getVolume(stacked));
        // Nothing pokes out of the recessed hollow foot (inward by 2.25 mm at y = 2).
        expect(cad.containsPoint(divided, { x: -39.5, y: 2, z: -10 })).toBe(false);
        expect(cad.containsPoint(divided, { x: -13.33, y: 2, z: -29.5 })).toBe(false);
        // The tessellated body is closed and takes a plug lid with click bumps on dividers.
        const tess = cad.tessellate(divided, 0.08, 0.25);
        const positions: number[] = [];
        for (let i = 0; i < tess.indices.length; i += 1) {
          const idx = tess.indices[i] * 3;
          positions.push(tess.positions[idx], tess.positions[idx + 1], tess.positions[idx + 2]);
        }
        const shape = splitShapeFromWorldPositions(rbox, positions, "rbox-divided", "Rounded Box")!;
        const lid = await lidForShapes([shape], { ...LID_DEFAULTS, type: "plug", clickBumps: true, clickBumpsOn: "dividers" });
        expect("error" in lid ? lid.error : null).toBeNull();
      } finally {
        cad.release(divided);
      }
    } finally {
      cad.release(stacked);
      cad.release(shelled);
      cad.release(orig);
    }
  });
});
