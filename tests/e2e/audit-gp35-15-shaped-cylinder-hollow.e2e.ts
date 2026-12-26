import { afterEach, describe, expect, it, vi } from "vitest";
import type { OcctKernel } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { ShellOpenings, WorkplaneShape } from "@/types/layerling";

const { kernels } = await vi.hoisted(async () => ({ kernels: [] as OcctKernel[] }));

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dir).href,
  };
});

vi.mock("occt-wasm", async (importOriginal) => {
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = (async (options: object) => {
    const made = await init({ ...options, wasm: join(dir, "occt-wasm.wasm") });
    kernels.push(made);
    return made;
  }) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const workerSelf: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = workerSelf;

await import("@/workers/cadModifier.worker");

let requestId = 0;
async function ask<T extends Omit<CadModifierWorkerRequest, "requestId">>(request: T) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await workerSelf.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply from cadModifier worker");
  return { id, reply };
}

function shapedPartOf(shape: WorkplaneShape): CadModifierMeshPart[] {
  const enclosure = cadModifierEnclosureForShape(shape);
  if (!enclosure) throw new Error(`Expected shapedCylinder enclosure for ${shape.id}`);
  return [{ hole: Boolean(shape.hole), enclosure }];
}

function makeShaped(id: string, patch: Partial<WorkplaneShape>): WorkplaneShape {
  return canonicalizeShape({
    id,
    name: id,
    kind: "shapedCylinder",
    color: "#4a90d9",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: 36,
    depth: 24,
    height: 20,
    size: 36,
    ...patch,
  });
}

function countOpenEdges(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  const map = new Map<string, number>();
  const vertCount = Math.floor(positions.length / 3);
  const vid = new Int32Array(vertCount);
  let count = 0;
  for (let i = 0; i < vertCount; i += 1) {
    const key = `${Math.round(positions[i * 3] * 1e4)},${Math.round(positions[i * 3 + 1] * 1e4)},${Math.round(positions[i * 3 + 2] * 1e4)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = count++;
      map.set(key, id);
    }
    vid[i] = id;
  }
  const dir = new Map<string, number>();
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = vid[indices[i]];
    const b = vid[indices[i + 1]];
    const c = vid[indices[i + 2]];
    if (a === b || b === c || c === a) continue;
    for (const [u, v] of [[a, b], [b, c], [c, a]]) {
      dir.set(`${u}->${v}`, (dir.get(`${u}->${v}`) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, m] of dir) {
    const [u, v] = edge.split("->");
    const rev = dir.get(`${v}->${u}`) ?? 0;
    if (m !== rev) open += Math.abs(m - rev);
  }
  return open / 2;
}

function inspectPreview(cad: OcctKernel, brep: string, positions: ArrayLike<number>, indices: ArrayLike<number>) {
  const mark = cad.checkpoint();
  try {
    const shape = cad.fromBREP(brep);
    const valid = cad.isValid(shape);
    const solids = cad.subShapeCount(shape, "solid");
    const shells = cad.subShapeCount(shape, "shell");
    const volume = cad.getVolume(shape);
    const box = cad.getBoundingBox(shape, false);
    const openEdges = countOpenEdges(positions, indices);
    return { valid, solids, shells, volume, box, openEdges };
  } finally {
    cad.releaseSince(mark);
  }
}

afterEach(async () => {
  await ask({ type: "dispose" });
});

describe("Audit gp35-15: Shaped Cylinder open-end and outward hollowing", () => {
  it("hollows flat oval Shaped Cylinder with open bottom, open top, top-bottom, floor, and outward walls without hanging", async () => {
    const shape = makeShaped("sc-oval-flat", { width: 36, depth: 24, height: 20, shapedTop: 0, shapedBottom: 0, shapedTopRim: 0, shapedBottomRim: 0 });
    const prep = await ask({ type: "prepare", parts: shapedPartOf(shape), sharpAngle: 25 });
    expect(prep.reply.type).toBe("ready");
    const cad = kernels[kernels.length - 1];
    const handlesBefore = cad.shapeCount;
    const origVol = Math.PI * 18 * 12 * 20;

    const cases: Array<{ label: string; openings: ShellOpenings; outward?: boolean; floor?: number }> = [
      { label: "bottom", openings: "bottom" },
      { label: "top", openings: "top" },
      { label: "top-bottom", openings: "top-bottom" },
      { label: "top-with-floor", openings: "top", floor: 3 },
      { label: "outward-closed", openings: "none", outward: true },
      { label: "outward-bottom", openings: "bottom", outward: true },
    ];

    for (const c of cases) {
      const { reply: res } = await ask({
        type: "preview",
        sessionId: prep.id,
        kind: "shell",
        edgeIds: [],
        amount: 1.5,
        quality: "draft",
        chamferAngle: 45,
        shellOpenings: c.openings,
        shellEdges: "round",
        ...(c.outward ? { shellOutward: true } : {}),
        ...(c.floor !== undefined ? { shellFloor: c.floor } : {}),
      });
      expect(res.type, `${c.label}: ${res.type === "error" ? res.message : ""}`).toBe("preview");
      if (res.type !== "preview") continue;
      expect(cad.shapeCount).toBe(handlesBefore);

      const info = inspectPreview(cad, res.brep, res.positions, res.indices);
      expect(info.valid, c.label).toBe(true);
      expect(info.solids, c.label).toBe(1);
      expect(info.openEdges, c.label).toBe(0);
      if (c.outward) {
        expect(info.box.xmax - info.box.xmin, c.label).toBeCloseTo(39, 1);
        expect(info.box.zmax - info.box.zmin, c.label).toBeCloseTo(27, 1);
        if (c.openings === "bottom") {
          expect(info.box.ymin, c.label).toBeCloseTo(0, 2);
          expect(info.box.ymax, c.label).toBeCloseTo(21.5, 2);
        } else {
          expect(info.box.ymin, c.label).toBeCloseTo(-1.5, 2);
          expect(info.box.ymax, c.label).toBeCloseTo(21.5, 2);
        }
      } else {
        expect(info.volume, c.label).toBeGreaterThan(0);
        expect(info.volume, c.label).toBeLessThan(origVol * 0.6);
        expect(info.shells, c.label).toBe(1);
      }
    }
  }, 60_000);

  it("hollows rotated domed Shaped Cylinder with open bottom, rim wider than wall, and mirrored outward shell cleanly", async () => {
    // 1. Rotated domed round Shaped Cylinder: open bottom succeeds fast, open curved top refuses immediately.
    const domed = makeShaped("sc-round-bulge", {
      width: 34, depth: 34, height: 22, rotation: 30,
      shapedTop: 5, shapedBottom: 0, shapedTopRim: 2, shapedBottomRim: 1,
    });
    const p1 = await ask({ type: "prepare", parts: shapedPartOf(domed), sharpAngle: 25 });
    expect(p1.reply.type).toBe("ready");
    const cad = kernels[kernels.length - 1];
    const h1 = cad.shapeCount;
    const { reply: openBottom } = await ask({
      type: "preview", sessionId: p1.id, kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "bottom", shellEdges: "round",
    });
    expect(openBottom.type, openBottom.type === "error" ? openBottom.message : "").toBe("preview");
    if (openBottom.type === "preview") {
      const info = inspectPreview(cad, openBottom.brep, openBottom.positions, openBottom.indices);
      expect(info.valid).toBe(true);
      expect(info.solids).toBe(1);
      expect(info.shells).toBe(1);
      expect(info.openEdges).toBe(0);
    }
    const { reply: openTop } = await ask({
      type: "preview", sessionId: p1.id, kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "top", shellEdges: "round",
    });
    expect(openTop.type).toBe("error");
    if (openTop.type === "error") expect(openTop.message).toMatch(/flat top face/i);
    expect(cad.shapeCount).toBe(h1);

    // 2. Bottom rim wider than wall (3 mm rim, 1.5 mm wall) open at bottom.
    const bigRim = makeShaped("sc-big-rim", {
      width: 36, depth: 26, height: 20,
      shapedTop: 3, shapedBottom: 0, shapedTopRim: 2, shapedBottomRim: 3,
    });
    const p2 = await ask({ type: "prepare", parts: shapedPartOf(bigRim), sharpAngle: 25 });
    expect(p2.reply.type).toBe("ready");
    const h2 = cad.shapeCount;
    const { reply: rimRes } = await ask({
      type: "preview", sessionId: p2.id, kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "bottom", shellEdges: "round",
    });
    expect(rimRes.type, rimRes.type === "error" ? rimRes.message : "").toBe("preview");
    if (rimRes.type === "preview") {
      const info = inspectPreview(cad, rimRes.brep, rimRes.positions, rimRes.indices);
      expect(info.valid).toBe(true);
      expect(info.solids).toBe(1);
      expect(info.shells).toBe(1);
      expect(info.openEdges).toBe(0);
    }
    expect(cad.shapeCount).toBe(h2);

    // 3. Mirrored bean Shaped Cylinder hollowed outward and with open bottom (previously hung > 120 s).
    const mirrored = makeShaped("sc-mirrored-x", {
      width: 40, depth: 26, height: 18, mirrorX: true,
      shapedSide: -50, shapedTop: 3, shapedBottom: 0, shapedTopRim: 1.5, shapedBottomRim: 1,
    });
    const p3 = await ask({ type: "prepare", parts: shapedPartOf(mirrored), sharpAngle: 25 });
    expect(p3.reply.type).toBe("ready");
    const h3 = cad.shapeCount;
    const { reply: outRes } = await ask({
      type: "preview", sessionId: p3.id, kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "none", shellEdges: "round", shellOutward: true,
    });
    expect(outRes.type, outRes.type === "error" ? outRes.message : "").toBe("preview");
    if (outRes.type === "preview") {
      const info = inspectPreview(cad, outRes.brep, outRes.positions, outRes.indices);
      expect(info.valid).toBe(true);
      expect(info.solids).toBe(1);
    }
    const { reply: mirBottom } = await ask({
      type: "preview", sessionId: p3.id, kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "bottom", shellEdges: "round",
    });
    expect(mirBottom.type, mirBottom.type === "error" ? mirBottom.message : "").toBe("preview");
    if (mirBottom.type === "preview") {
      const info = inspectPreview(cad, mirBottom.brep, mirBottom.positions, mirBottom.indices);
      expect(info.valid).toBe(true);
      expect(info.solids).toBe(1);
      expect(info.shells).toBe(1);
    }
    expect(cad.shapeCount).toBe(h3);
  }, 90_000);
});
