import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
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

/*
 * STEP asks for letters beyond ASCII to be written as \X2\00E4\X0\, but some CAD programs write them as single bytes of
 * the Windows code page. Such a file was read as UTF-8, and the part "Gehäuse" came in as "Geh\uFFFDuse".
 */
let importedShapesFromStepAssembly: typeof import("@/lib/stepAssemblyImport").importedShapesFromStepAssembly;
let text = "";

beforeAll(async () => {
  ({ importedShapesFromStepAssembly } = await import("@/lib/stepAssemblyImport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  const kernel = occtKernel()!;
  const doc = kernel.createXCAFDocument();
  const root = doc.addShape(kernel.makeBox(20, 10, 5), { name: "NAMEONE", color: [1, 0, 0] });
  doc.setName(doc.addChild(root, kernel.translate(kernel.makeBox(2, 2, 8), 30, 0, 0)), "NAMETWO");
  text = doc.exportSTEP();
  doc.close();
}, 60000);

const named = (one: string, two: string) => text.replaceAll("NAMEONE", one).replaceAll("NAMETWO", two);
const singleBytes = (value: string) => Uint8Array.from(value, (letter) => letter.charCodeAt(0));
const parts = async (bytes: Uint8Array) => (await importedShapesFromStepAssembly("a.step", bytes.slice().buffer as ArrayBuffer))!.shapes.map((shape) => [shape.name, shape.color]);

describe("part names of a STEP file (audit gp34-78)", () => {
  it("written as bytes of the Windows code page are read as they were meant, the colours with them", async () => {
    // 0x96 is a dash in that code page and nothing in ISO 8859-1.
    expect(await parts(singleBytes(named("Geh\u00e4use", "T\u00fcr \u0096 links")))).toEqual([["Gehäuse", "#ff0000"], ["Tür – links", "#0098c7"]]);
  });

  it("also where two signs side by side look like one letter of UTF-8", async () => {
    expect(await parts(singleBytes(named("Geh\u00e4use", "\u00d8\u00b10.1")))).toEqual([["Gehäuse", "#ff0000"], ["Ø±0.1", "#0098c7"]]);
    expect((await parts(singleBytes(named("Geh\u00e4use", "Ma\u00df\u0096links"))))[1][0]).toBe("Maß–links");
  });

  it("stay UTF-8 with its mark at the beginning, and with the sign for an unreadable letter in them", async () => {
    const marked = new TextEncoder().encode(`\uFEFF${named("Pin~", "Lid")}`);
    for (let at = 0; at < marked.length; at += 1) if (marked[at] === 0x7e) marked[at] = 0xc3;
    expect((await parts(marked))[1]).toEqual(["Lid", "#0098c7"]);
    expect((await parts(new TextEncoder().encode(named("Part \uFFFD 1", "Lid"))))[0]).toEqual(["Part \uFFFD 1", "#ff0000"]);
    // A Hebrew name with its last letter cut in half.
    const hebrew = new TextEncoder().encode(named("\u05de\u05db\u05e1\u05d4~", "Lid"));
    for (let at = 0; at < hebrew.length; at += 1) if (hebrew[at] === 0x7e) hebrew[at] = 0xd7;
    expect((await parts(hebrew))[0][0]).toBe("\u05de\u05db\u05e1\u05d4\uFFFD");
  });

  it("in UTF-8 or escaped stay as they were, also beside a letter cut in half", async () => {
    const utf8 = new TextEncoder();
    expect(await parts(utf8.encode(named("Gehäuse", "箱")))).toEqual([["Gehäuse", "#ff0000"], ["箱", "#0098c7"]]);
    expect(await parts(utf8.encode(named("Geh\\X2\\00E4\\X0\\use", "Geh\\X\\E4use 2")))).toEqual([["Gehäuse", "#ff0000"], ["Gehäuse 2", "#0098c7"]]);
    const cut = utf8.encode(named("Gehäuse", "Pin~"));
    for (let at = 0; at < cut.length; at += 1) if (cut[at] === 0x7e) cut[at] = 0xc3;
    expect((await parts(cut))[0]).toEqual(["Gehäuse", "#ff0000"]);
  });
});
