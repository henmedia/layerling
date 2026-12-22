import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => {
      ready = null;
      raw = null;
    },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let importedStepFileWithXcaf: typeof import("@/lib/stepAssemblyImport").importedStepFileWithXcaf;
let occtKernel: typeof import("@/lib/brepKernel").occtKernel;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport"));
  ({ occtKernel } = await import("@/lib/brepKernel"));
  await (await import("@/lib/brepKernel")).loadBrepWithOcct();
});

const shape = (overrides: Partial<WorkplaneShape>) =>
  ({ id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides }) as WorkplaneShape;

const STYLE_RED = `#900010=PRESENTATION_STYLE_ASSIGNMENT((#900011));
#900011=SURFACE_STYLE_USAGE(.BOTH.,#900012);
#900012=SURFACE_SIDE_STYLE('',(#900013));
#900013=SURFACE_STYLE_FILL_AREA(#900014);
#900014=FILL_AREA_STYLE('',(#900015));
#900015=FILL_AREA_STYLE_COLOUR('',#900016);
#900016=COLOUR_RGB('',1.,0.,0.);`;

const STYLE_BLUE = `#900020=PRESENTATION_STYLE_ASSIGNMENT((#900021));
#900021=SURFACE_STYLE_USAGE(.BOTH.,#900022);
#900022=SURFACE_SIDE_STYLE('',(#900023));
#900023=SURFACE_STYLE_FILL_AREA(#900024);
#900024=FILL_AREA_STYLE('',(#900025));
#900025=FILL_AREA_STYLE_COLOUR('',#900026);
#900026=COLOUR_RGB('',0.,0.,1.);`;

describe("Audit gp32-05: STEP colours, joined single-colour bodies, and multi-shell re-export", () => {
  it("keeps joinedFrom and uses assembly tessellation when >400 single-colour bodies collapse to one part", async () => {
    const kernel = occtKernel()!;
    const count = 401;
    const cyls = kernel.makeCompound(
      Array.from({ length: count }, (_, i) => kernel.translate(kernel.makeCylinder(1.5, 4), (i % 25) * 5, Math.floor(i / 25) * 5, 0)),
    );
    let text = kernel.exportStep(cyls);
    const bodies = [...text.matchAll(/#(\d+)\s*=\s*MANIFOLD_SOLID_BREP/g)].map((m) => m[1]);
    expect(bodies).toHaveLength(count);
    const style = bodies.map((body, idx) => `#${900100 + idx}=STYLED_ITEM('',(#900010),#${body});`).join("\n");
    text = text.replace(/ENDSEC;(?=\s*END-ISO)/, `${style}\n${STYLE_RED}\nENDSEC;`);

    const result = await importedStepFileWithXcaf("cyl401_red.step", new TextEncoder().encode(text).buffer);
    expect(result).not.toBeNull();
    expect(result!.assembly).toBe(false);
    expect(result!.joinedFrom).toBe(count);
    expect(result!.colored).toBe(true);
    expect(result!.shapes).toHaveLength(1);
    expect(result!.shapes[0].color).toBe("#ff0000");
    // Assembly tessellation (~40,100 triangles) rather than plainReadDeflection (~200,500 triangles).
    const triangles = (result!.shapes[0].importedMesh?.positions?.length ?? 0) / 9;
    expect(triangles).toBeGreaterThan(0);
    expect(triangles).toBeLessThan(80_000);

    // A normal single cylinder still uses fine plainReadDeflection and has no joinedFrom.
    const singleText = kernel.exportStep(kernel.makeCylinder(1.5, 4));
    const single = await importedStepFileWithXcaf("cyl1.step", new TextEncoder().encode(singleText).buffer);
    expect(single).not.toBeNull();
    expect(single!.joinedFrom).toBeUndefined();
    expect((single!.shapes[0].importedMesh?.positions?.length ?? 0) / 9).toBeGreaterThan(200);
  }, 60000);

  it("keeps colours when re-exporting multi-shell joined STEP surface models", async () => {
    const kernel = occtKernel()!;
    const count = 402;
    const shells = Array.from({ length: count }, (_, i) =>
      kernel.getSubShapes(kernel.translate(kernel.makeBox(1, 1, 2), (i % 30) * 3, Math.floor(i / 30) * 3, 0), "shell")[0],
    );
    let text = kernel.exportStep(kernel.makeCompound(shells));
    const models = [...text.matchAll(/#(\d+)\s*=\s*SHELL_BASED_SURFACE_MODEL/g)].map((m) => m[1]);
    expect(models).toHaveLength(count);
    const style = models
      .map((model, idx) => `#${900100 + idx}=STYLED_ITEM('',(#${idx < 200 ? 900010 : 900020}),#${model});`)
      .join("\n");
    text = text.replace(/ENDSEC;(?=\s*END-ISO)/, `${style}\n${STYLE_RED}\n${STYLE_BLUE}\nENDSEC;`);

    const imported = await importedStepFileWithXcaf("shells402.step", new TextEncoder().encode(text).buffer);
    expect(imported).not.toBeNull();
    expect(imported!.joinedFrom).toBe(count);
    expect(imported!.shapes.map((part) => part.color)).toEqual(["#ff0000", "#0000ff"]);

    const { blob } = await exportShapesToStep(imported!.shapes);
    const exportedText = await blob.text();
    expect(exportedText).toMatch(/STYLED_ITEM/i);
    expect(exportedText).toMatch(/COLOUR_RGB|DRAUGHTING_PRE_DEFINED_COLOUR/i);

    const reimported = await importedStepFileWithXcaf("shells402_back.step", await blob.arrayBuffer());
    expect(reimported).not.toBeNull();
    expect(reimported!.shapes.map((part) => part.color).sort()).toEqual(["#0000ff", "#ff0000"]);
  }, 60000);

  it("round-trips names with commas, quotes, comments, and umlauts", async () => {
    const names = ["Teil, mit Komma", "Bob's \"Part\" (1)", "Öffnung Übung äöüß", "A /* comment */ B"];
    const colors = ["#d12a2a", "#2a8f3c", "#2a55d1", "#d1a12a"];
    const shapes = names.map((name, i) => shape({ name, color: colors[i], x: i * 25 }));
    const { blob } = await exportShapesToStep(shapes);
    const first = await importedStepFileWithXcaf("special.step", await blob.arrayBuffer());
    expect(first!.shapes.map((s) => s.name)).toEqual(names);
    expect(first!.shapes.map((s) => s.color)).toEqual(colors);

    const { blob: secondBlob } = await exportShapesToStep(first!.shapes);
    const second = await importedStepFileWithXcaf("special2.step", await secondBlob.arrayBuffer());
    expect(second!.shapes.map((s) => s.name)).toEqual(names);
    expect(second!.shapes.map((s) => s.color)).toEqual(colors);
  }, 60000);
});
