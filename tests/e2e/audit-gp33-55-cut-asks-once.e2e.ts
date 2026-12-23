import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { checkedHoleCut, knownVolume, type CutMerges } from "@/lib/cadFuzzyCut";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Whole-project check 33, package 55: opening a plate with holes in the edge tool asked the kernel for the volume of every
 * body on the way six times and whether it is sound twice, which with 60 holes was a third of the time. Each answer is now
 * kept for the cuts after it. The bodies have to stay what they were, byte for byte: saved fillets name their edges by number.
 */

const { occtDir, kernels } = await vi.hoisted(async () => {
  const path = await import("node:path");
  const url = await import("node:url");
  return { occtDir: path.dirname(url.fileURLToPath(import.meta.resolve("occt-wasm"))), kernels: [] as OcctKernel[] };
});

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDir).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = (async (options: object) => {
    const made = await init({ ...options, wasm: join(occtDir, "occt-wasm.wasm") });
    kernels.push(made);
    return made;
  }) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

async function worker() {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  await self.onmessage!({ data: { type: "warmKernel" } as unknown as CadModifierWorkerRequest });
  return kernels[kernels.length - 1];
}

/** How often the kernel is asked the same about the same body while `run` goes. */
async function askedAgain(cad: OcctKernel, run: () => unknown) {
  const again = { getVolume: 0, isValid: 0 };
  const spies = (["getVolume", "isValid"] as const).map((name) => {
    const seen = new Set<ShapeHandle>();
    const real = cad[name].bind(cad) as (shape: ShapeHandle) => never;
    return vi.spyOn(cad, name).mockImplementation((shape: ShapeHandle) => {
      if (seen.has(shape)) again[name] += 1;
      seen.add(shape);
      return real(shape);
    });
  });
  try {
    await run();
  } finally {
    spies.forEach((spy) => spy.mockRestore());
  }
  return again;
}

const valid = (kernel: OcctKernel, shape: ShapeHandle) => kernel.isValid(shape);
const at = (x: number, y: number, z: number) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];

describe("the hole cuts of a group ask the kernel once about each body", () => {
  it("in the edge tool, for a plate with six holes", async () => {
    const cad = await worker();
    const plate = [
      { primitive: { kind: "box", width: 40, depth: 30, height: 6, transform: at(0, 0, 0) }, hole: false },
      ...[-12, 0, 12].flatMap((x) => [-8, 8].map((z) => ({ primitive: { kind: "cylinder", radius: 2, width: 4, depth: 4, height: 10, transform: at(x, 0, z) }, hole: true }))),
    ] as unknown as CadModifierMeshPart[];
    replies.length = 0;
    const again = await askedAgain(cad, () => self.onmessage!({ data: { type: "prepare", parts: plate, sharpAngle: 25, requestId: 1 } as unknown as CadModifierWorkerRequest }));
    expect(replies.at(-1)?.type).toBe("ready");
    // Before: 35 and 7. What is left is asked by the steps around the cuts.
    expect(again.getVolume).toBeLessThanOrEqual(1);
    expect(again.isValid).toBeLessThanOrEqual(1);
  }, 120_000);

  it.each([[false], [true]])("and cut the same body, byte for byte, as when each cut asks anew (fuzzy cut on a copy: %s)", async (onCopy) => {
    const cad = await worker();
    const lying = (radius: number, length: number, x: number, z: number) => cad.translate(cad.rotate(cad.makeCylinder(radius, length), { point: { x: 0, y: 0, z: 0 }, direction: { x: 1, y: 0, z: 0 } }, Math.PI / 2), x, 40, z);
    // Through, crossing one another, beside the body, the same once more, and one that ends a hair off a face.
    const tools = () => [
      cad.translate(cad.makeCylinder(3, 30), 8, 8, -5),
      lying(2, 60, 8, 10),
      cad.translate(cad.makeBox(6, 6, 6), 50, 5, 5),
      cad.translate(cad.makeCylinder(3, 30), 8, 8, -5),
      cad.translate(cad.makeBox(5, 5, 8.0000003), 28, 18, 12),
      cad.translate(cad.makeSphere(4), 20, 15, 20),
    ];
    const cutAll = (share: boolean) => {
      const shared: CutMerges = {};
      let opens: boolean | undefined;
      return tools().reduce((body, tool) => {
        const merges: CutMerges = share ? shared : { opens };
        const cut = checkedHoleCut(cad, body, tool, valid, merges, onCopy);
        opens = merges.opens;
        return cut;
      }, cad.makeBox(40, 30, 20));
    };
    const alone = cad.toBREP(cutAll(false));
    let together = "";
    const again = await askedAgain(cad, () => { together = cad.toBREP(cutAll(true)); });
    expect(together).toBe(alone);
    expect(again.isValid).toBe(0);
  }, 120_000);

  // The fourth way of cutting repairs the cut, and the repair rewrites faces the cut shares with the body it came from.
  it("and ask anew about every body once a cut was repaired", async () => {
    const cad = await worker();
    const body = cad.makeBox(40, 30, 20);
    const hole = cad.translate(cad.makeBox(6, 6, 30), 10, 10, -5);
    // A body of a cut before, whose faces this one may share.
    const earlier = cad.makeBox(5, 5, 5);
    const merges: CutMerges = { volumes: new Map([[earlier, 125]]), valid: new Map([[earlier, true]]) };
    const asked: ShapeHandle[] = [];
    let repairs = 0;
    // No way cuts until the repair, which finds the body half gone.
    const kernel = new Proxy(cad, {
      get(real, name) {
        if (name === "cut") return (one: ShapeHandle) => real.copy(one);
        if (name === "booleanOp") return (_kind: unknown, [one]: ShapeHandle[]) => ({ result: real.copy(one) });
        if (name === "fixShape") return (one: ShapeHandle) => {
          repairs += 1;
          asked.length = 0;
          return real.copy(one);
        };
        if (name === "getVolume") return (shape: ShapeHandle) => {
          asked.push(shape);
          return real.getVolume(shape) / (repairs ? 2 : 1);
        };
        const value = Reflect.get(real, name, real) as unknown;
        return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(real) : value;
      },
    });
    const untouched = checkedHoleCut(kernel, body, hole, valid, merges);
    expect(repairs).toBe(1);
    expect(merges.volumes?.has(earlier)).toBe(false);
    expect(merges.valid?.has(earlier)).toBe(false);
    expect(knownVolume(kernel, body, merges)).toBeCloseTo(12_000, 6);
    expect(knownVolume(kernel, untouched, merges)).toBeCloseTo(12_000, 6);
    expect(asked).toEqual(expect.arrayContaining([body, untouched]));
  }, 120_000);
});
