// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  importedShapeFromSvgWithReport,
  invalidSvgMeshReason,
} from "@/lib/svgImport";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("Audit gp33-17: symmetric self-crossing SVG outlines (bow tie)", () => {
  it("imports a symmetric bow tie outline as a watertight solid just like an asymmetric one", () => {
    const symmetricBowTie = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0 L40 40 L40 0 L0 40 Z" fill="#000"/></svg>`;
    const asymmetricBowTie = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0 L40 42 L40 0 L0 40 Z" fill="#000"/></svg>`;

    const asym = importedShapeFromSvgWithReport("asym.svg", asymmetricBowTie);
    expect(asym.skippedShapes).toBe(0);
    expect(invalidSvgMeshReason(asym.shape)).toBeNull();

    const sym = importedShapeFromSvgWithReport("sym.svg", symmetricBowTie);
    expect(sym.skippedShapes).toBe(0);
    expect(invalidSvgMeshReason(sym.shape)).toBeNull();
    // Two 20x40/2 = 400 mm² triangles, extruded 4 mm thick -> ~3200 mm³ (minus tiny corner rounding at the crossing).
    expect(sym.shape.width).toBeCloseTo(40, 0);
    expect(sym.shape.depth).toBeCloseTo(40, 0);
    expect(sym.shape.importedMesh!.triangleCount).toBeGreaterThan(20);
  });

  it("imports a symmetric bow tie as a hole inside an outer rectangle and as a closed stroke", () => {
    const bowTieHole = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0 H100 V100 H0 Z M20 20 L80 80 L80 20 L20 80 Z" fill="#000"/></svg>`;
    const withHole = importedShapeFromSvgWithReport("plate-bowtie-hole.svg", bowTieHole);
    expect(withHole.skippedShapes).toBe(0);
    expect(invalidSvgMeshReason(withHole.shape)).toBeNull();
    // 100x100 = 10000 minus 60x60/2 = 1800 -> ~8200 mm² x 4 mm = ~32800 mm³ (solid plate would be 40000 mm³).
    const pos = withHole.shape.importedMesh!.positions;
    let vol = 0;
    for (let i = 0; i < pos.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = [
        pos[i], pos[i + 1], pos[i + 2], pos[i + 3], pos[i + 4], pos[i + 5], pos[i + 6], pos[i + 7], pos[i + 8],
      ];
      vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    }
    expect(Math.abs(vol)).toBeGreaterThan(31_000);
    expect(Math.abs(vol)).toBeLessThan(34_000);

    const strokedBowTie = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0 L40 40 L40 0 L0 40 Z" fill="none" stroke="#000" stroke-width="1"/></svg>`;
    const stroked = importedShapeFromSvgWithReport("stroked-bowtie.svg", strokedBowTie);
    expect(stroked.skippedShapes).toBe(0);
    expect(invalidSvgMeshReason(stroked.shape)).toBeNull();
  });

  it("imports a symmetric curved figure-8 outline (including origin-centered exact-zero signed area)", () => {
    const symFigure8 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M20 50 C20 10 80 90 80 50 C80 10 20 90 20 50 Z" fill="#000"/></svg>`;
    const centeredFig8 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"><path d="M-30 0 C-30 -40 30 40 30 0 C30 -40 -30 40 -30 0 Z" fill="#000"/></svg>`;
    for (const svg of [symFigure8, centeredFig8]) {
      const result = importedShapeFromSvgWithReport("fig8.svg", svg);
      expect(result.skippedShapes).toBe(0);
      expect(invalidSvgMeshReason(result.shape)).toBeNull();
    }
  });

  it("still refuses collinear and zero-area folded-back paths", () => {
    const collinear = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0 L20 0 L40 0 Z" fill="#000"/></svg>`;
    const foldedL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0 L20 0 L20 20 L20 0 Z" fill="#000"/></svg>`;
    expect(() => importedShapeFromSvgWithReport("collinear.svg", collinear)).toThrow(/no readable filled paths/i);
    expect(() => importedShapeFromSvgWithReport("folded.svg", foldedL)).toThrow(/no readable filled paths/i);
  });
});
