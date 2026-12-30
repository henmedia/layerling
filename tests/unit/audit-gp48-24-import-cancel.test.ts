// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { importModelFiles } from "@/lib/modelImport";
import type { WorkplaneShape } from "@/types/layerling";

const makeDxf = (entities: string) =>
  `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities}0\nENDSEC\n0\nEOF\n`;

const rect = (x0: number, y0: number, w: number, h: number) =>
  `0\nLWPOLYLINE\n8\n0\n90\n4\n70\n1\n10\n${x0}\n20\n${y0}\n10\n${x0 + w}\n20\n${y0}\n10\n${x0 + w}\n20\n${y0 + h}\n10\n${x0}\n20\n${y0 + h}\n`;

describe("importModelFiles stops multi-part async work immediately on cancellation", () => {
  it("stops building remaining DXF solids and holes once cancelled", async () => {
    const solids = Array.from({ length: 6 }, (_, i) => rect(i * 40, 0, 30, 30)).join("");
    const holes = Array.from({ length: 6 }, (_, i) => rect(i * 40 + 5, 5, 8, 8)).join("");
    const file = new File([makeDxf(solids + holes)], "parts.dxf");
    let cancelled = false;
    let calls = 0;

    const result = await importModelFiles([file], {
      cancelled: () => cancelled,
      sketchFromProfile: async (_profile, height) => {
        calls += 1;
        if (calls === 1) cancelled = true;
        return {
          id: `s-${calls}`,
          name: "s",
          kind: "sketch",
          color: "#000000",
          x: 0,
          z: 0,
          elevation: 0,
          size: 30,
          width: 30,
          depth: 30,
          height,
          rotation: 0,
        } as WorkplaneShape;
      },
    });

    expect(result).toBeNull();
    expect(calls).toBe(1);
  });

  it("stops converting remaining colours of a multi-colour SVG once cancelled", async () => {
    const colors = ["#e11d48", "#2563eb", "#16a34a", "#d97706", "#7c3aed"];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 40">${
      colors.map((color, i) => `<rect x="${i * 35}" y="0" width="25" height="25" fill="${color}"/>`).join("")
    }</svg>`;
    const file = new File([svg], "colors.svg", { type: "image/svg+xml" });
    let cancelled = false;
    let calls = 0;

    const result = await importModelFiles([file], {
      cancelled: () => cancelled,
      svgAsSketch: async (mesh) => {
        calls += 1;
        if (calls === 1) cancelled = true;
        return mesh;
      },
    });

    expect(result).toBeNull();
    expect(calls).toBe(1);
  });

  it("still imports all parts normally when not cancelled", async () => {
    const solids = Array.from({ length: 3 }, (_, i) => rect(i * 40, 0, 20, 20)).join("");
    const file = new File([makeDxf(solids)], "ok.dxf");
    let calls = 0;

    const result = await importModelFiles([file], {
      cancelled: () => false,
      sketchFromProfile: async (_profile, height) => {
        calls += 1;
        return {
          id: `ok-${calls}`,
          name: "ok",
          kind: "sketch",
          color: "#000000",
          x: 0,
          z: 0,
          elevation: 0,
          size: 20,
          width: 20,
          depth: 20,
          height,
          rotation: 0,
        } as WorkplaneShape;
      },
    });

    expect(result).not.toBeNull();
    expect(calls).toBe(3);
    expect(result!.shapes).toHaveLength(3);
  });
});
