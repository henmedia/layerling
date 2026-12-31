import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { stepSourceForShape } from "@/lib/stepSource";
import { stepSourceForShape as stepExportSourceForShape } from "@/lib/stepExport";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

const readSrc = (rel: string) =>
  readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), "utf8");

function makeShape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: "s1",
    name: "Box",
    kind: "box",
    mode: "solid",
    x: 0,
    y: 0,
    z: 0,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    color: "#f97316",
    hidden: false,
    locked: false,
    ...overrides,
  };
}

describe("Audit gp48-09: first-load bundle boundaries", () => {
  it("keeps stepSourceForShape identical to stepExport re-export across shape kinds", async () => {
    const samples: WorkplaneShape[] = [
      makeShape({ kind: "box" }),
      makeShape({ kind: "cylinder" }),
      makeShape({ kind: "cylinder", width: 30, depth: 15 }),
      makeShape({ kind: "sphere" }),
      makeShape({ kind: "cone" }),
      makeShape({ kind: "torus" }),
      makeShape({ kind: "panelScale" }),
      makeShape({ kind: "egg" }),
      makeShape({ kind: "pipeFitting" }),
      makeShape({ kind: "mesh", importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: 1, fileName: "a.stl" } }),
      makeShape({ kind: "mesh", importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangleCount: 1, fileName: "a.step", brepStep: "ISO-10303-21;" } }),
      makeShape({ kind: "box", cadBrep: "BREP" }),
      makeShape({ kind: "box", extrudeTwist: 30, cadBrep: "BREP" }),
    ];
    for (const shape of samples) {
      expect(stepSourceForShape(shape), shape.kind).toBe(stepExportSourceForShape(shape));
    }
    expect(stepSourceForShape(samples[0])).toBe("primitive");
    // The numbers of a panel scale are letters: without the fonts it is not written exactly, or they would be missing.
    expect(stepSourceForShape(samples[6])).toBe("unsupported");
    await loadTextFonts();
    expect(stepSourceForShape(samples[6])).toBe("enclosure");
    expect(stepExportSourceForShape(samples[6])).toBe("enclosure");
    expect(stepSourceForShape(samples[9])).toBe("unsupported");
    expect(stepSourceForShape(samples[10])).toBe("imported");
  });

  it("keeps OCCT solid builders and STEP export out of ObjectListPanel, editorRenderStability, and stepSource", () => {
    const objectList = readSrc("apps/web/src/components/workplane/ObjectListPanel.tsx");
    const renderStability = readSrc("apps/web/src/lib/editorRenderStability.ts");
    const stepSource = readSrc("apps/web/src/lib/stepSource.ts");

    expect(objectList).not.toMatch(/from\s+["']@\/lib\/stepExport["']/);
    expect(renderStability).not.toMatch(/from\s+["']@\/lib\/stepExport["']/);
    expect(stepSource).not.toMatch(/from\s+["']@\/lib\/(stepExport|brepKernel|enclosureSolid|panelScaleSolid|pipeFittingSolid|cadMeshExact|cadPlanarMesh)["']/);
  });

  it("keeps STEP/OBJ/STL importers and meshSimplify lazy in geometryWorker", () => {
    const workerBridge = readSrc("apps/web/src/lib/geometryWorker.ts");
    const staticImports = [...workerBridge.matchAll(/^import\s+(?!type\b)[^;]+;$/gm)].map((m) => m[0]);
    for (const stmt of staticImports) {
      expect(stmt).not.toMatch(/from\s+["']@\/lib\/(stepExport|stepFileImport|stlImport|objImport|meshSimplify)["']/);
    }
  });

  it("lazy-loads PenHoverTips in AppFooter so toolCards and settingHelpCard stay off the start page", () => {
    const footer = readSrc("apps/web/src/components/AppFooter.tsx");
    expect(footer).not.toMatch(/^import\s+\{[^}]*PenHoverTips[^}]*\}\s+from\s+["']@\/components\/PenHoverTips["']/m);
    expect(footer).toContain('import("@/components/PenHoverTips")');
  });
});
