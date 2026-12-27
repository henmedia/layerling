import { afterEach, describe, expect, it, vi } from "vitest";
import { stepColors } from "@/lib/stepColors";

afterEach(() => {
  vi.doUnmock("@/lib/brepKernel");
  vi.resetModules();
});

describe("Audit gp39-11: STEP singular placements, face-release faults, and context-scoped styles", () => {
  it.each([
    ["singular zero row", [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]],
    ["singular collinear rows", [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0]],
    ["non-finite NaN entry", [NaN, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]],
  ] as const)("returns null without passing %s to located/tessellate and releases all handles", async (_label, badMatrix) => {
    const release = vi.fn();
    const located = vi.fn();
    const tessellate = vi.fn();
    const close = vi.fn();
    const doc = {
      getRoots: () => [1],
      getLabelInfo: (tag: number) => ({
        name: tag === 1 ? "Root" : tag === 2 ? "BadPart" : "Proto",
        isComponent: tag === 2,
        hasColor: false,
        color: [0, 0, 0] as [number, number, number],
        shapeHandle: tag === 3 ? 101 : null,
      }),
      getReferredLabel: (tag: number) => (tag === 2 ? 3 : null),
      getLocation: () => [...badMatrix],
      getChildren: (tag: number) => (tag === 1 ? [2] : []),
      close,
    };
    const kernel = {
      importXCAFFromSTEP: () => doc,
      getSubShapes: () => [102],
      located,
      transform: located,
      tessellate,
      getBoundingBox: vi.fn(),
      release,
    };
    vi.doMock("@/lib/brepKernel", () => ({
      loadBrepWithOcct: async () => undefined,
      occtKernel: () => kernel,
      dropOcctKernel: vi.fn(),
    }));
    const { importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    const result = await importedStepFileWithXcaf("singular.step", new TextEncoder().encode("ISO-10303-21;").buffer);
    expect(result).toBeNull();
    expect(located).not.toHaveBeenCalled();
    expect(tessellate).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledWith(101);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("drops the kernel when releasing a face handle inside mainFaceColor hits a WASM memory fault", async () => {
    const dropOcctKernel = vi.fn();
    const step = `ISO-10303-21;
DATA;
#1=PRODUCT('Plate','Plate','',(#2));
#3=PRODUCT_DEFINITION_FORMATION('','',#1);
#4=PRODUCT_DEFINITION('design','',#3,#5);
#6=PRODUCT_DEFINITION_SHAPE('','',#4);
#7=SHAPE_DEFINITION_REPRESENTATION(#6,#8);
#8=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#9),#11);
#9=MANIFOLD_SOLID_BREP('',#12);
#12=CLOSED_SHELL('',(#20,#21));
#20=ADVANCED_FACE('',(#90),#91,.T.);
#21=ADVANCED_FACE('',(#90),#91,.T.);
#40=COLOUR_RGB('',1.,0.,0.);
#41=COLOUR_RGB('',0.,0.,1.);
#30=STYLED_ITEM('',(#40),#20);
#31=STYLED_ITEM('',(#41),#21);
ENDSEC;`;
    const doc = {
      getRoots: () => [1],
      getLabelInfo: () => ({ name: "Plate", isComponent: false, hasColor: false, color: [0, 0, 0], shapeHandle: 10 }),
      getReferredLabel: () => null,
      getLocation: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      getChildren: () => [],
      close: vi.fn(),
    };
    const kernel = {
      importXCAFFromSTEP: () => doc,
      getSubShapes: (_shape: number, kind: string) => (kind === "face" ? [201, 202] : [10]),
      getSurfaceArea: (face: number) => (face === 201 ? 100 : 10),
      located: () => 20,
      getBoundingBox: () => ({ xmin: 0, xmax: 10, ymin: 0, ymax: 10, zmin: 0, zmax: 1 }),
      tessellate: () => ({ triangleCount: 0, positions: [], indices: [], normals: [] }),
      release: (handle: number) => {
        if (handle === 201) throw new WebAssembly.RuntimeError("memory access out of bounds");
      },
    };
    vi.doMock("@/lib/brepKernel", () => ({
      loadBrepWithOcct: async () => undefined,
      occtKernel: () => kernel,
      dropOcctKernel,
    }));
    const { importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    await importedStepFileWithXcaf("fault.step", new TextEncoder().encode(step).buffer);
    expect(dropOcctKernel).toHaveBeenCalledTimes(1);
  });

  it("takes a colour bound to a context for the body's own only in a file that places no parts", () => {
    const step = `DATA;
#1=PRODUCT('SubRoot','SubRoot','',(#2));
#3=PRODUCT_DEFINITION_FORMATION('','',#1);
#4=PRODUCT_DEFINITION('design','',#3,#5);
#6=PRODUCT_DEFINITION_SHAPE('','',#4);
#7=SHAPE_DEFINITION_REPRESENTATION(#6,#8);
#8=ADVANCED_BREP_SHAPE_REPRESENTATION('',(#9),#11);
#9=MANIFOLD_SOLID_BREP('',#12);
#40=COLOUR_RGB('',0.,0.,1.);
#35=PRESENTATION_STYLE_BY_CONTEXT((#40),#99);
#30=STYLED_ITEM('color',(#35),#9);
ENDSEC;`;
    const placed = step.replace("ENDSEC;", "#50=NEXT_ASSEMBLY_USAGE_OCCURRENCE('1','Red','',#60,#4,$);\nENDSEC;");
    expect(stepColors(placed).bodies.size).toBe(0);
    expect(stepColors(step).bodies.get("SubRoot")).toEqual(["#0000ff"]);
    // The context is the representation the body stands in, or one the file says is the same shape: the body's own colour.
    expect(stepColors(placed.replace("(#40),#99", "(#40),#8")).bodies.get("SubRoot")).toEqual(["#0000ff"]);
    const related = placed.replace("ENDSEC;", "#99=SHAPE_REPRESENTATION('',(#11),#11);\n#98=SHAPE_REPRESENTATION_RELATIONSHIP('','',#99,#8);\nENDSEC;");
    expect(stepColors(related).bodies.get("SubRoot")).toEqual(["#0000ff"]);
  });
});
