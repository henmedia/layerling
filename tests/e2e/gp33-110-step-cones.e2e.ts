import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { brepWithConeRimsTurned } from "@/lib/cadConeRims";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * gp33-110: the round rims of a cone from a STEP file could not be chamfered, at any size or angle. The kernel refuses a
 * chamfer between a flat face and a cone where the rim is one whole circle that runs against the cone's own direction. A
 * cone in a STEP file always widens along its axis, so one that narrows comes back turned round while its circles stay;
 * and other programs write a circle whichever way round they like. A refused chamfer is tried on the same body with such
 * circles turned round.
 */

// A function, not only a constant: the mocks below are hoisted above it and may run while an import is still loading.
function occtDirectory() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDirectory()).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDirectory(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}
async function prepare(parts: CadModifierMeshPart[], exact = false) {
  const ready = await ask({ type: "prepare", parts, sharpAngle: 25, ...(exact ? { exact: true } : {}) });
  if (ready.type !== "ready") throw new Error("not ready");
  return ready;
}
async function treated(kind: "fillet" | "chamfer" | "chamfillet", edgeIds: number[], amount: number, chamferAngle = 45, more: { outward?: boolean } = {}) {
  const preview = await ask({ type: "preview", kind, edgeIds, amount, quality: "standard", chamferAngle, ...more });
  if (preview.type !== "preview") throw new Error("no preview");
  return preview;
}


let cad: OcctKernel;
const O = { x: 0, y: 0, z: 0 };
const solidOf = (shape: ShapeHandle) => (cad.isSolid(shape) ? shape : cad.getSubShapes(shape, "solid")[0]);

/** A STEP file of the body as another program writes it: no curves in the faces, and the circles at these heights the other way round. */
function foreignStep(shape: ShapeHandle, turnedAt: number[] = []) {
  const text = cad.exportStep(shape).replace(/\r?\n\s+/g, "");
  const entities = new Map<string, string>();
  for (const match of text.matchAll(/^#(\d+) = (.*);\s*$/gm)) entities.set(`#${match[1]}`, match[2]);
  const refs = (id: string) => entities.get(id)!.match(/#\d+/g) ?? [];
  for (const [id, entity] of [...entities]) {
    if (!entity.startsWith("EDGE_CURVE")) continue;
    const [from, to, curve] = refs(id);
    const inSpace = /^(SURFACE|SEAM)_CURVE/.test(entities.get(curve)!) ? refs(curve)[0] : curve;
    entities.set(id, `EDGE_CURVE('',${from},${to},${inSpace},.T.)`);
    if (!entities.get(inSpace)!.startsWith("CIRCLE")) continue;
    const [frame] = refs(inSpace);
    const [centre, axis, across] = refs(frame);
    const numbers = (point: string) => entities.get(point)!.match(/\(([^()]*)\)\)/)![1].split(",").map(Number);
    if (!turnedAt.includes(Math.round(numbers(centre)[2]))) continue;
    const other = `#9${axis.slice(1)}${frame.slice(1)}`;
    entities.set(other, `DIRECTION('',(${numbers(axis).map((value) => (value === 0 ? "0." : (-value).toFixed(12))).join(",")}))`);
    entities.set(frame, `AXIS2_PLACEMENT_3D('',${centre},${other},${across})`);
    entities.set(id, `EDGE_CURVE('',${to},${from},${inSpace},.T.)`);
    for (const [use, oriented] of [...entities]) {
      if (oriented.startsWith("ORIENTED_EDGE") && refs(use)[0] === id) entities.set(use, oriented.replace(/\.([TF])\.\)$/, (_, way: string) => `.${way === "T" ? "F" : "T"}.)`));
    }
  }
  return `${text.slice(0, text.indexOf("DATA;") + 6)}${[...entities].map(([id, entity]) => `${id} = ${entity};`).join("\n")}\nENDSEC;\nEND-ISO-10303-21;\n`;
}

/** The listed whole circles, each with its radius and height. */
function rims(edges: CadModifierEdge[]) {
  return edges.flatMap((edge) => {
    const at = (share: number) => { const i = Math.floor((edge.points.length / 3 - 1) * share) * 3; return edge.points.slice(i, i + 3); };
    const [a, b] = [at(0), at(0.5)];
    const z = a[2];
    const level = Array.from(edge.points).every((value, i) => i % 3 !== 2 || Math.abs(value - z) < 1e-4);
    const radius = Math.hypot(a[0] - b[0], a[1] - b[1]) / 2;
    return level && radius > 0.01 && Math.hypot(at(1)[0] - a[0], at(1)[1] - a[1]) < 1e-3 ? [{ id: edge.id, z: Math.round(z * 1000) / 1000, radius }] : [];
  });
}

const bodies: Record<string, { make: () => ShapeHandle; heights: number[][] }> = {
  "a cone that narrows": { make: () => cad.makeCone(12, 4, 25), heights: [[], [0], [25], [0, 25]] },
  "a cone that widens": { make: () => cad.makeCone(4, 12, 25), heights: [[], [0], [25], [0, 25]] },
  "a cone with a point": { make: () => cad.makeCone(12, 0, 25), heights: [[], [0]] },
  "a cone lying askew": { make: () => cad.rotate(cad.makeCone(12, 4, 25), { point: O, direction: { x: 0, y: 0, z: 1 } }, 0.7), heights: [[], [25]] },
  "a cone on a plate": { make: () => solidOf(cad.fuse(cad.translate(cad.makeBox(40, 40, 5), -20, -20, -5), cad.makeCone(12, 4, 25))), heights: [[], [0], [25]] },
  "a countersunk hole": { make: () => solidOf(cad.cut(cad.cut(cad.translate(cad.makeBox(40, 40, 10), -20, -20, 0), cad.makeCylinder(3, 10)), cad.translate(cad.makeCone(3, 6, 3), 0, 0, 7))), heights: [[], [0], [7], [10], [7, 10]] },
  "a countersink from below": { make: () => solidOf(cad.cut(cad.cut(cad.translate(cad.makeBox(40, 40, 10), -20, -20, 0), cad.makeCylinder(3, 10)), cad.makeCone(6, 3, 3))), heights: [[], [0], [3], [10]] },
  "a conical hole right through": { make: () => solidOf(cad.cut(cad.translate(cad.makeBox(40, 40, 10), -20, -20, 0), cad.makeCone(4, 8, 10))), heights: [[], [0], [10], [0, 10]] },
};

beforeAll(async () => {
  vi.stubGlobal("WebAssembly", WebAssembly);
  await import("@/workers/cadModifier.worker");
  cad = await OcctKernel.init({ wasm: join(occtDirectory(), "occt-wasm.wasm") });
});

/** Every way the panel offers to chamfer each round rim of a body: by how much the body changes, or that it is refused. */
async function everyRim(part: CadModifierMeshPart) {
  const ready = await prepare([part]);
  const whole = cad.getVolume(part.brep ? cad.fromBREP(part.brep) : cad.importStep(part.step!));
  const changes = new Map<string, number | "refused">();
  for (const { id, z, radius } of rims(ready.edges)) {
    for (const [kind, amount, angle] of [["chamfer", 1, 45], ["chamfer", 0.4, 45], ["chamfer", 0.6, 30], ["chamfer", 0.6, 60], ["chamfillet", 0.8, 45]] as const) {
      const change = await treated(kind, [id], amount, angle).then(({ brep }) => {
        const body = cad.fromBREP(brep);
        expect(cad.isValid(body)).toBe(true);
        return cad.getVolume(body) - whole;
      }, (error: Error) => (/cannot be chamfered|cannot be|size/i.test(error.message) ? "refused" as const : Promise.reject(error)));
      changes.set(`${kind} ${amount} at ${angle}, rim ${radius.toFixed(1)} at ${z}`, change);
    }
  }
  return changes;
}

describe("chamfers on the round rims of cones from STEP files (gp33-110)", () => {
  for (const [name, { make, heights }] of Object.entries(bodies)) for (const turnedAt of heights) {
    it(`${name}, ${turnedAt.length ? `circles at ${turnedAt.join(" and ")} the other way round` : "as written"}: every rim, as on the body itself`, async () => {
      const own = make();
      const wanted = await everyRim({ brep: cad.toBREP(own), hole: false });
      // The body itself takes them all, but for some between the cone and the bore of a countersunk hole.
      expect([...wanted.values()].filter((change) => change !== "refused").length).toBeGreaterThanOrEqual(wanted.size - 2);
      const found = await everyRim({ step: foreignStep(own, turnedAt), hole: false });
      expect([...found.keys()].sort()).toEqual([...wanted.keys()].sort());
      for (const [what, change] of wanted) {
        if (change === "refused") expect(found.get(what), what).toBe("refused");
        else expect(Math.abs(Number(found.get(what)) - Number(change)), what).toBeLessThan(1e-3);
      }
    });
  }

  it("both rims at once, one running each way", async () => {
    const own = cad.makeCone(12, 4, 25);
    for (const turnedAt of [[], [0], [25], [0, 25]]) {
      const ready = await prepare([{ step: foreignStep(own, turnedAt), hole: false }]);
      const { brep } = await treated("chamfer", rims(ready.edges).map(({ id }) => id), 1);
      const both = cad.chamfer(own, cad.getSubShapes(own, "edge").filter((edge) => cad.curveType(edge) === "circle"), 1);
      expect(cad.getVolume(cad.fromBREP(brep))).toBeCloseTo(cad.getVolume(both), 3);
    }
  });

  it("a mirrored cone, two cones in one file, and a rim after the other rim was treated", async () => {
    const mirrored = cad.mirror(cad.importStep(foreignStep(cad.makeCone(12, 4, 25))), O, { x: 1, y: 0, z: 0 });
    const fromFile = (shape: ShapeHandle, turnedAt?: number[]) => solidOf(cad.importStep(foreignStep(shape, turnedAt)));
    const pair = cad.makeCompound([fromFile(cad.makeCone(12, 4, 25)), fromFile(cad.translate(cad.makeCone(6, 9, 10), 40, 0, 0), [0, 10])]);
    for (const [part, count] of [[{ brep: cad.toBREP(mirrored), hole: false }, 2], [{ brep: cad.toBREP(pair), hole: false }, 4]] as [CadModifierMeshPart, number][]) {
      const changes = await everyRim(part);
      expect(changes.size).toBe(count * 5);
      expect([...changes.values()].filter((change) => change === "refused" || Math.abs(change) < 0.1)).toEqual([]);
    }
    const first = await prepare([{ step: foreignStep(cad.makeCone(12, 4, 25)), hole: false }]);
    const { brep } = await treated("fillet", [rims(first.edges).find(({ z }) => z === 0)!.id], 1);
    const second = await prepare([{ brep, hole: false }]);
    const after = await treated("chamfer", [rims(second.edges).find(({ z }) => z === 25)!.id], 1);
    expect(cad.isValid(cad.fromBREP(after.brep!))).toBe(true);
  });

  it("the outward chamfer, and the search for the largest size", async () => {
    const own = cad.makeCone(12, 4, 25);
    const answers = [];
    for (const part of [{ brep: cad.toBREP(own), hole: false }, { step: foreignStep(own), hole: false }]) {
      const ready = await prepare([part]);
      const [top] = rims(ready.edges).filter(({ z }) => z === 25);
      const { brep } = await treated("chamfer", [top.id], 1, 45, { outward: true });
      const largest = await ask({ type: "largest", kind: "chamfer", edgeIds: [top.id], amount: 9, chamferAngle: 45 });
      // The listed body is the held one again: what is asked next comes out as ever.
      const { brep: rounded } = await treated("fillet", [top.id], 1);
      answers.push([Math.round(cad.getVolume(cad.fromBREP(brep)) * 100) / 100, largest.type === "largest" && largest.amount, Math.round(cad.getVolume(cad.fromBREP(rounded)) * 100) / 100]);
    }
    expect(answers[0][1]).toBeGreaterThan(3);
    expect(answers[1]).toEqual(answers[0]);
  });
});

describe("a body's BREP text with its rims turned", () => {
  it("is the same body with the same faces, edges and corners in the same places; one without such a rim stays as it is", () => {
    const step = solidOf(cad.importStep(foreignStep(bodies["a cone on a plate"].make())));
    const before = cad.toBREP(cad.copy(step));
    const turned = cad.fromBREP(brepWithConeRimsTurned(before)!);
    const middles = (shape: ShapeHandle) => cad.getSubShapes(shape, "edge").map((edge) => {
      const { x, y, z } = cad.getLinearCenterOfMass(edge);
      return `${cad.curveType(edge)} ${[x, y, z].map((value) => Math.round(value * 1e5) || 0)}`;
    });
    expect(middles(turned)).toEqual(middles(step));
    expect(cad.getSubShapes(turned, "face").map((face) => cad.surfaceType(face))).toEqual(cad.getSubShapes(step, "face").map((face) => cad.surfaceType(face)));
    expect(brepWithConeRimsTurned(cad.toBREP(turned))).toBeNull();
    for (const make of [() => cad.makeCone(12, 4, 25), () => cad.makeCylinder(5, 10), () => cad.makeSphere(5)]) expect(brepWithConeRimsTurned(cad.toBREP(make()))).toBeNull();
    expect(brepWithConeRimsTurned("no BREP")).toBeNull();
  });

  it("reads past curves and surfaces of every other kind", () => {
    const cone = solidOf(cad.importStep(foreignStep(cad.makeCone(12, 4, 25))));
    const stretch = [1.5, 0, 0, 60, 0, 1, 0, 0, 0, 0, 1, 0];
    const box = cad.makeBox(20, 20, 20);
    const others = [cad.generalTransform(cad.makeSphere(8), stretch), cad.translate(cad.makeTorus(8, 2), 100, 0, 0), cad.translate(cad.fillet(box, cad.getSubShapes(box, "edge"), 3), 0, 60, 0), cad.translate(cad.makeEllipsoid(5, 6, 7), 0, 100, 0)];
    const all = cad.makeCompound([others[0], others[1], cone, others[2], others[3]]);
    const text = brepWithConeRimsTurned(cad.toBREP(all));
    expect(text).not.toBeNull();
    const back = cad.fromBREP(text!);
    expect(cad.isValid(back)).toBe(true);
    expect(cad.getVolume(back)).toBeCloseTo(cad.getVolume(all), 3);
  });
});
