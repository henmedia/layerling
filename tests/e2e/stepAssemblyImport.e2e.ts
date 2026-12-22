import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A STEP file with several solids comes in as one body each, under its own name and in its place (#830), read through the
 * kernel's XCAF document; one solid, or a file it cannot take apart, stays one body. Against the real kernel.
 */
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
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
let importedShapesFromStepAssembly: typeof import("@/lib/stepAssemblyImport").importedShapesFromStepAssembly;
let importedShapeFromStep: typeof import("@/lib/stepImport").importedShapeFromStep;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapesFromStepAssembly } = await import("@/lib/stepAssemblyImport"));
  ({ importedShapeFromStep } = await import("@/lib/stepImport"));
  await (await import("@/lib/brepKernel")).loadBrepWithOcct();
});

const shape = (overrides: Partial<WorkplaneShape>) => ({ id: Math.random().toString(36).slice(2), name: "Shape", kind: "box", color: "#0098c7", x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...overrides }) as WorkplaneShape;

describe("a STEP file with several solids", () => {
  it("comes in as a body each, with the names of the file and their places to one another", async () => {
    const { blob } = await exportShapesToStep([
      shape({ kind: "box", name: "Left post", color: "#d12a2a", x: -30, width: 10, depth: 6, height: 4 }),
      shape({ kind: "cylinder", name: "Round rod", color: "#2a8f3c", x: 0, width: 8, depth: 8, height: 12 }),
      shape({ kind: "box", name: "Right post", x: 30, z: 12, elevation: 5, width: 10, depth: 6, height: 4 }),
    ]);
    const result = await importedShapesFromStepAssembly("stand.step", await blob.arrayBuffer());
    expect(result).not.toBeNull();
    const parts = result!.shapes;
    expect(parts.map((part) => part.name).sort()).toEqual(["Left post", "Right post", "Round rod"]);
    const byName = Object.fromEntries(parts.map((part) => [part.name, part]));
    expect(byName["Left post"].width).toBeCloseTo(10, 3);
    expect(byName["Left post"].height).toBeCloseTo(4, 3);
    // Each in its own colour, through the file and back unchanged.
    expect(byName["Left post"].color).toBe("#d12a2a");
    expect(byName["Round rod"].color).toBe("#2a8f3c");
    // Their places: 30 mm either side of the middle one, the right post 12 mm back and 5 mm up.
    expect(byName["Round rod"].x - byName["Left post"].x).toBeCloseTo(30, 2);
    expect(byName["Right post"].x - byName["Round rod"].x).toBeCloseTo(30, 2);
    expect(byName["Right post"].z - byName["Round rod"].z).toBeCloseTo(12, 2);
    expect(byName["Right post"].elevation! - byName["Left post"].elevation!).toBeCloseTo(5, 2);
    // Each part carries its mesh and its exact body, so a STEP export hands it back exactly.
    for (const part of parts) {
      expect(part.importedMesh?.sourceFormat).toBe("json");
      expect(part.importedMesh?.brepStep).toContain("MANIFOLD_SOLID_BREP");
    }
  }, 60000);

  it("makes a part of each body when one entry of the file holds several", async () => {
    const { occtKernel } = await import("@/lib/brepKernel");
    const kernel = occtKernel()!;
    const screws = kernel.makeCompound([0, 20, 40].map((x) => kernel.translate(kernel.makeBox(4, 4, 10), x, 0, 0)));
    const result = await importedShapesFromStepAssembly("screws.step", new TextEncoder().encode(kernel.exportStep(screws)).buffer);
    expect(result).not.toBeNull();
    expect(result!.shapes).toHaveLength(3);
    const xs = result!.shapes.map((part) => part.x).sort((a, b) => a - b);
    expect(xs[1] - xs[0]).toBeCloseTo(20, 2);
    expect(xs[2] - xs[1]).toBeCloseTo(20, 2);
  }, 60000);

  it("brings the file's assemblies along as bundles, one inside the other", async () => {
    const { occtKernel } = await import("@/lib/brepKernel");
    const { bundledStepAssembly } = await import("@/lib/stepAssemblyBundles");
    const kernel = occtKernel()!;
    // Stand > [Base plate, Legs > [Front leg, Back leg], Wheels > [Left wheel, Axle > [Axle rod, Axle nut]]]
    // A part turns into an assembly on its first child, its own body moving into a first component; the names go onto
    // the components, the placed instances, which is where the file's tree carries them.
    const doc = kernel.createXCAFDocument();
    const stand = doc.addShape(kernel.makeBox(80, 40, 4), { name: "Stand" });
    const subAssembly = (parent: Parameters<typeof doc.addChild>[0], name: string, first: string, shape: Parameters<typeof doc.addChild>[1]) => {
      const component = doc.addChild(parent, shape);
      doc.setName(component, name);
      const prototype = doc.getReferredLabel(component)!;
      return { prototype, first };
    };
    const nameFirst = (parent: Parameters<typeof doc.addChild>[0], name: string) => doc.setName(doc.getChildren(parent)[0], name);
    const legs = subAssembly(stand, "Legs", "Front leg", kernel.translate(kernel.makeBox(4, 4, 20), 0, 0, 4));
    nameFirst(stand, "Base plate");
    doc.setName(doc.addChild(legs.prototype, kernel.translate(kernel.makeBox(4, 4, 20), 70, 0, 4)), "Back leg");
    nameFirst(legs.prototype, legs.first);
    const wheels = subAssembly(stand, "Wheels", "Left wheel", kernel.translate(kernel.makeCylinder(6, 3), 20, -10, 0));
    const axle = subAssembly(wheels.prototype, "Axle", "Axle rod", kernel.translate(kernel.makeBox(2, 50, 2), 30, -5, 0));
    nameFirst(wheels.prototype, wheels.first);
    doc.setName(doc.addChild(axle.prototype, kernel.translate(kernel.makeBox(3, 3, 3), 30, 46, 0)), "Axle nut");
    nameFirst(axle.prototype, axle.first);
    const text = doc.exportSTEP();
    doc.close();

    const result = await importedShapesFromStepAssembly("stand.step", new TextEncoder().encode(text).buffer);
    expect(result).not.toBeNull();
    expect(result!.shapes).toHaveLength(6);
    const outline = (shape: WorkplaneShape): unknown =>
      shape.groupOperation === "bundle" ? { [shape.name]: shape.groupedShapes!.map(outline) } : shape.name;
    const bundled = bundledStepAssembly(result!.shapes, result!.tree);
    // The stand holds the whole file and is left out; an assembly keeps its parts in the file's order.
    expect(bundled.map(outline)).toEqual([
      "Base plate",
      { Legs: ["Front leg", "Back leg"] },
      { Wheels: ["Left wheel", { Axle: ["Axle rod", "Axle nut"] }] },
    ]);
    // A bundle stands where its parts stood: the legs from one end of the plate to the other.
    const legBundle = bundled.find((shape) => shape.name === "Legs")!;
    expect(legBundle.width).toBeCloseTo(74, 2);
    expect(legBundle.height).toBeCloseTo(20, 2);
  }, 60000);

  it("gives the parts of a group shown in one colour that colour, and keeps their own with Multicolor (#1305)", async () => {
    const left = shape({ kind: "box", name: "Left", color: "#d12a2a", x: -10, width: 10, depth: 6, height: 4 });
    const right = shape({ kind: "box", name: "Right", color: "#2a8f3c", x: 10, width: 10, depth: 6, height: 4 });
    const group = (multicolor: boolean) => shape({ kind: "mesh", name: "Group", color: "#3355aa", width: 30, depth: 6, height: 4, multicolor, groupedShapes: [left, right] });
    const colours = async (source: WorkplaneShape) => {
      const { blob } = await exportShapesToStep([source]);
      const result = await importedShapesFromStepAssembly("group.step", await blob.arrayBuffer());
      return Object.fromEntries(result!.shapes.map((part) => [part.name, part.color]));
    };
    expect(await colours(group(false))).toEqual({ Left: "#3355aa", Right: "#3355aa" });
    expect(await colours(group(true))).toEqual({ Left: "#d12a2a", Right: "#2a8f3c" });
  }, 60000);

  it("joins the bodies of one colour in a part when there are too many for one part each (#2959)", async () => {
    const { occtKernel } = await import("@/lib/brepKernel");
    const { MAX_STEP_ASSEMBLY_PARTS, STEP_UNCOLORED, importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    const kernel = occtKernel()!;
    const count = MAX_STEP_ASSEMBLY_PARTS + 5;
    // One entry of the file with all of them, as a chip and its pins.
    const pins = kernel.makeCompound(Array.from({ length: count }, (_, index) => kernel.translate(kernel.makeBox(0.5, 0.5, 3), index % 90, Math.floor(index / 90) * 3, 0)));
    let text = kernel.exportStep(pins);
    // Three of the pins get a colour in the file, as a program that colours its bodies writes it.
    const bodies = [...text.matchAll(/#(\d+)\s*=\s*MANIFOLD_SOLID_BREP/g)].map((match) => match[1]);
    expect(bodies).toHaveLength(count);
    const style = bodies.slice(-3).map((body, index) => `#${900001 + index}=STYLED_ITEM('',(#900010),#${body});`).join("\n");
    text = text.replace(/ENDSEC;(?=\s*END-ISO)/, `${style}
#900010=PRESENTATION_STYLE_ASSIGNMENT((#900011));
#900011=SURFACE_STYLE_USAGE(.BOTH.,#900012);
#900012=SURFACE_SIDE_STYLE('',(#900013));
#900013=SURFACE_STYLE_FILL_AREA(#900014);
#900014=FILL_AREA_STYLE('',(#900015));
#900015=FILL_AREA_STYLE_COLOUR('',#900016);
#900016=COLOUR_RGB('',1.,0.,0.);
ENDSEC;`);
    const result = await importedStepFileWithXcaf("board.step", new TextEncoder().encode(text).buffer);
    expect(result?.joinedFrom).toBe(count);
    expect(result!.shapes.map((part) => part.color)).toEqual([STEP_UNCOLORED, "#ff0000"]);
    const [grey, red] = result!.shapes;
    const solids = (part: WorkplaneShape) => part.importedMesh!.brepStep!.match(/MANIFOLD_SOLID_BREP/g)!.length;
    expect([solids(grey), solids(red)]).toEqual([count - 3, 3]);
    // The last three pins, in the last row, stay in their places to the others.
    expect(grey.width).toBeCloseTo(89.5, 3);
    expect(red.width).toBeCloseTo(2.5, 3);
    expect(red.x - grey.x).toBeCloseTo((count - 3) % 90 + 1.25 - 44.75, 3);
    expect(red.elevation).toBeCloseTo(grey.elevation!, 3);

    // Written out and read back, the joined parts keep their colours and all their bodies.
    const { blob } = await exportShapesToStep([{ ...grey, name: "Pins" }, { ...red, name: "Red pins" }]);
    const back = await importedStepFileWithXcaf("back.step", await blob.arrayBuffer());
    const colours = back!.shapes.reduce<Record<string, number>>((all, part) => ({ ...all, [part.color]: (all[part.color] ?? 0) + solids(part) }), {});
    expect(colours).toEqual({ [STEP_UNCOLORED]: count - 3, "#ff0000": 3 });
  }, 60000);

  it("gives a body coloured face by face the colour of most of its surface (#2959)", async () => {
    const { occtKernel } = await import("@/lib/brepKernel");
    const { importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    const kernel = occtKernel()!;
    // 20 x 20 x 1: the two big faces are 800 of 880 mm2. Blue goes on `blue` of them, red on the four narrow ones.
    const plain = kernel.exportStep(kernel.makeBox(20, 20, 1));
    const faces = [...plain.matchAll(/#(\d+)\s*=\s*ADVANCED_FACE/g)].map((match) => match[1]);
    const big = new Set(kernel.getSubShapes(kernel.makeBox(20, 20, 1), "face").flatMap((face, index) => (kernel.getSurfaceArea(face) > 100 ? [index] : [])));
    expect(big.size).toBe(2);
    const read = async (withBlue: boolean) => {
      const chain = (from: number, rgb: string) => `#${from}=PRESENTATION_STYLE_ASSIGNMENT((#${from + 1}));
#${from + 1}=SURFACE_STYLE_USAGE(.BOTH.,#${from + 2});
#${from + 2}=SURFACE_SIDE_STYLE('',(#${from + 3}));
#${from + 3}=SURFACE_STYLE_FILL_AREA(#${from + 4});
#${from + 4}=FILL_AREA_STYLE('',(#${from + 5}));
#${from + 5}=FILL_AREA_STYLE_COLOUR('',#${from + 6});
#${from + 6}=COLOUR_RGB('',${rgb});`;
      const styled = faces.flatMap((face, index) => (big.has(index) ? (withBlue ? [`#${900100 + index}=STYLED_ITEM('',(#900020),#${face});`] : []) : [`#${900100 + index}=STYLED_ITEM('',(#900010),#${face});`]));
      const text = plain.replace(/ENDSEC;(?=\s*END-ISO)/, `${styled.join("\n")}\n${chain(900010, "1.,0.,0.")}\n${chain(900020, "0.,0.,1.")}\nENDSEC;`);
      return (await importedStepFileWithXcaf("plate.step", new TextEncoder().encode(text).buffer))!;
    };
    const both = await read(true);
    expect(both.colored).toBe(true);
    expect(both.shapes[0].color).toBe("#0000ff");
    // Only the narrow faces red: most of the body has no colour, and it keeps the one of the import window.
    expect((await read(false)).colored).toBe(false);
  }, 60000);

  it("gives each shell of a surface model the colour of its own faces (#2959)", async () => {
    const { occtKernel } = await import("@/lib/brepKernel");
    const { importedStepFileWithXcaf } = await import("@/lib/stepAssemblyImport");
    const kernel = occtKernel()!;
    const shells = [0, 30].map((x) => kernel.getSubShapes(kernel.translate(kernel.makeBox(10, 10, 5), x, 0, 0), "shell")[0]);
    let text = kernel.exportStep(kernel.makeCompound(shells));
    // One surface model of two shells, as some programs write a part, instead of one model each.
    const models = [...text.matchAll(/#(\d+)\s*=\s*SHELL_BASED_SURFACE_MODEL\s*\(\s*'[^']*'\s*,\s*\(\s*(#\d+)\s*\)\s*\)\s*;/g)];
    expect(models).toHaveLength(2);
    text = text.replace(models[0][0], `#${models[0][1]}=SHELL_BASED_SURFACE_MODEL('',(${models[0][2]},${models[1][2]}));`).replace(models[1][0], "");
    text = text.replace(new RegExp(`,\\s*#${models[1][1]}(?!\\d)`), "").replace(new RegExp(`#${models[1][1]}(?!\\d)\\s*,`), "");
    const faces = [...text.matchAll(/#(\d+)\s*=\s*ADVANCED_FACE/g)].map((match) => match[1]);
    expect(faces).toHaveLength(12);
    const styles = faces.map((face, index) => `#${900100 + index}=STYLED_ITEM('',(#${index < 6 ? 900001 : 900002}),#${face});`).join("\n");
    text = text.replace(/ENDSEC;(?=\s*END-ISO)/, `${styles}\n#900001=COLOUR_RGB('',1.,0.,0.);\n#900002=COLOUR_RGB('',0.,0.,1.);\nENDSEC;`);
    const result = await importedStepFileWithXcaf("shells.step", new TextEncoder().encode(text).buffer);
    expect(result!.shapes.map((part) => part.color)).toEqual(["#ff0000", "#0000ff"]);
  }, 60000);

  it("keeps a name that is a number, whether the body or only its instance has it (#2959)", async () => {
    const { blob } = await exportShapesToStep([
      shape({ kind: "box", name: "12", x: -30, width: 10, depth: 6, height: 4 }),
      shape({ kind: "cylinder", name: "7", x: 0, width: 8, depth: 8, height: 12 }),
    ]);
    const back = await importedShapesFromStepAssembly("numbers.step", await blob.arrayBuffer());
    expect(back!.shapes.map((part) => part.name).sort()).toEqual(["12", "7"]);

    const { occtKernel } = await import("@/lib/brepKernel");
    const kernel = occtKernel()!;
    const doc = kernel.createXCAFDocument();
    const stand = doc.addShape(kernel.makeBox(80, 40, 4), { name: "Stand" });
    doc.setName(doc.addChild(stand, kernel.translate(kernel.makeBox(4, 4, 20), 0, 0, 4)), "12");
    doc.setName(doc.getChildren(stand)[0], "Plate");
    const text = doc.exportSTEP();
    doc.close();
    const placed = await importedShapesFromStepAssembly("placed.step", new TextEncoder().encode(text).buffer);
    expect(placed!.shapes.map((part) => part.name)).toEqual(["Plate", "12"]);
  }, 60000);

  it("stays one body when it holds one solid", async () => {
    const { blob } = await exportShapesToStep([shape({ kind: "box", name: "Only", width: 10, depth: 6, height: 4 })]);
    expect(await importedShapesFromStepAssembly("one.step", await blob.arrayBuffer())).toBeNull();
    expect((await importedShapeFromStep("one.step", await blob.arrayBuffer())).name).toBe("one");
  }, 60000);
});

describe("a STEP file read the geometry worker's way", () => {
  it("brings the same parts across, packed and unpacked, as reading it on the page", async () => {
    const { importedShapesFromStepFile } = await import("@/lib/stepFileImport");
    const { packValue, unpackValue } = await import("@/lib/geometryTransfer");
    const { resultMeshes } = await import("@/lib/geometryWorkerTypes");
    const { blob } = await exportShapesToStep([
      shape({ kind: "box", name: "Left post", x: -30, width: 10, depth: 6, height: 4 }),
      shape({ kind: "cylinder", name: "Round rod", x: 0, width: 8, depth: 8, height: 12 }),
    ]);
    const buffer = await blob.arrayBuffer();
    const sentArgs = packValue({ fileName: "stand.step", buffer });
    const args = unpackValue(sentArgs.value, sentArgs.buffers) as { fileName: string; buffer: ArrayBuffer };
    const inWorker = await importedShapesFromStepFile(args.fileName, args.buffer);
    expect(resultMeshes("step", inWorker)).toHaveLength(2);
    const answer = packValue(inWorker);
    const arrived = unpackValue(answer.value, answer.buffers) as Awaited<ReturnType<typeof importedShapesFromStepFile>>;
    const onPage = await importedShapesFromStepFile("stand.step", buffer);
    expect(arrived.assembly).toBe(true);
    // Ids are new each time, and the kernel numbers each STEP it writes ("translator 8.0 5") and stamps the time.
    const stepText = (text?: string) => text?.replace(/translator [\d.]+ \d+/g, "translator").replace(/'\d{4}-\d\d-\d\dT[\d:]+'/g, "'time'");
    const strip = (result: typeof onPage) => result.shapes.map(({ id: _id, ...rest }) => ({ ...rest, importedMesh: { ...rest.importedMesh!, brepStep: stepText(rest.importedMesh!.brepStep) } }));
    expect(strip(arrived)).toEqual(strip(onPage));

    // And back out: the parts written the worker's way (packed in, the text out) give the same file.
    const sentShapes = packValue({ shapes: onPage.shapes });
    const { shapes: workerShapes } = unpackValue(sentShapes.value, sentShapes.buffers) as { shapes: typeof arrived.shapes };
    const written = await exportShapesToStep(workerShapes);
    const direct = await exportShapesToStep(onPage.shapes);
    expect(written.exportedCount).toBe(2);
    // The kernel lists the colour entries of one file in a different order from one call to the next, so the two files
    // are compared by what they bring back in: the same parts, names, colours and sizes.
    const back = async (result: typeof written) => (await importedShapesFromStepFile("back.step", await result.blob.arrayBuffer())).shapes
      .map((part) => ({ name: part.name, color: part.color, size: [part.width, part.height, part.depth].map((value) => Math.round(value * 1e4) / 1e4) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    expect(await back(written)).toEqual(await back(direct));
    await expect(exportShapesToStep([shape({ kind: "box", name: "Gap", hole: true, width: 4, depth: 4, height: 4 })])).rejects.toMatchObject({ name: "StepExportEmptyError" });

    const one = await exportShapesToStep([shape({ kind: "box", name: "Only", width: 10, depth: 6, height: 4 })]);
    const single = await importedShapesFromStepFile("one.step", await one.blob.arrayBuffer());
    expect(single.assembly).toBe(false);
    expect(single.shapes.map((part) => part.name)).toEqual(["one"]);
  }, 60000);
});
