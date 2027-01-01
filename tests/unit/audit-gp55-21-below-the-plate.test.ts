import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { printCheckLineIds, printCheckRows } from "@/components/workplane/PrintCheckPanel";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { checkLayers } from "@/lib/layerCheck";
import { checkPrint, printCheckWarnings } from "@/lib/printCheck";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await setLanguage("en", false);
});

const box = (id: string, patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 10, depth: 10, size: 10, height: 10, locked: false, hidden: false, ...patch,
} as WorkplaneShape);
const check = (...shapes: WorkplaneShape[]) => checkPrint(shapes, { nozzle: 0.4, overhangAngle: 45 });
const line = async (...shapes: WorkplaneShape[]) => printCheckRows(await check(...shapes), { units: "mm", scale: 1 } as never)[1];

describe("Audit gp55-21: a part that lies wholly below the plate", () => {
  it("is warned about, in the words of the print analysis", async () => {
    const result = await check(box("sunk", { elevation: -15 }));
    expect(result.pieces[0]).toMatchObject({ onPlate: false, floating: true, belowPlate: true, footprintMm2: null, smallContact: false });
    expect(printCheckWarnings(result)).toBe(1);
    expect(printCheckLineIds(result, "floating")).toEqual(["sunk"]);
    const row = await line(box("sunk", { elevation: -15 }));
    expect(row).toMatchObject({ state: "warning", title: "Part is in the print bed" });
    expect(row.detail).toBe("\"sunk\": 15.00 mm deep");
    expect(row.meaning).toContain("Lay the part on the workplane");
    expect(row.meaning).not.toContain("air");
  });

  it("counts with its top right at the plate too, also touching a part that stands", async () => {
    expect((await check(box("flush", { elevation: -10 }))).pieces[0].belowPlate).toBe(true);
    // 0.02 mm away from a part that stands: near enough to rest on it, but still not printed.
    const beside = await check(box("stands"), box("flush", { elevation: -10, x: 10.02 }));
    expect(beside.pieces.filter((piece) => piece.floating).map((piece) => piece.name)).toEqual(["flush"]);
  });

  it("is named beside a part in the air, each in its own words", async () => {
    const row = await line(box("stands"), box("sunk", { elevation: -15, x: 30 }), box("high", { elevation: 5, x: 60 }));
    expect(row.title).toBe("Floating parts");
    expect(row.detail).toContain("\"sunk\": Part is in the print bed, 15.00 mm deep");
    expect(row.detail).toContain("\"high\" 5.00 mm above the plate");
    expect(row.meaning).toContain("printed in the air");
    expect(row.meaning).toContain("Lay the part on the workplane");
  });

  it("leaves a part that reaches through the plate, and one on it, as they were", async () => {
    for (const elevation of [0, -4, -9.9, 0.05]) {
      const result = await check(box("part", { elevation }));
      expect(result.pieces[0]).toMatchObject({ onPlate: true, floating: false });
      expect(result.pieces[0].belowPlate).toBeUndefined();
      expect(printCheckWarnings(result)).toBe(0);
    }
  });

  it("is named by the layer check, not the part that stands above it, and has no cut at the plate", async () => {
    const inBed = async (...shapes: WorkplaneShape[]) => (await checkLayers(shapes)).findings.filter(({ kind }) => kind === "inBed")
      .map(({ partIds, partName, value, areaMm2 }) => [partIds.join(), partName, Math.round((value ?? 0) * 100) / 100, Math.round(areaMm2)]);
    expect(await inBed(box("stands"), box("sunk", { elevation: -15 }))).toEqual([["sunk", "sunk", 15, 0]]);
    // Its top right at the plate, a hair beside the one that stands.
    expect(await inBed(box("stands"), box("flush", { elevation: -10, x: 10.02 }))).toEqual([["flush", "flush", 10, 0]]);
    // One that reaches through the plate keeps its name and its cut.
    expect(await inBed(box("through", { elevation: -4 }), box("sunk", { elevation: -15 }))).toEqual([["sunk", "sunk", 15, 0], ["through", "through", 4, 100]]);
  });
});
