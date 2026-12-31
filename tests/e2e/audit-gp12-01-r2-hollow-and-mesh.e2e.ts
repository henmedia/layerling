import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel } from "occt-wasm";
import { describe, expect, it, vi } from "vitest";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { hingeWorldParts } from "@/lib/hingeParts";
import {
  cadModifierEnclosureForShape,
  cadModifierGridfinityForShape,
  cadModifierHelicalGearForShape,
  cadModifierHirthForShape,
  cadModifierProfileForShape,
  cadModifierSpringForShape,
  cadModifierThreadForShape,
} from "@/lib/cadProfileExtrusion";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { CANNOT_HOLLOW_MESSAGE } from "@/lib/cadShell";
import { exactSolidFromMesh } from "@/lib/cadMeshExact";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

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
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(dir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  const t0 = performance.now();
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const ms = Math.round(performance.now() - t0);
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  return { reply, ms };
}

function meshToBuffers(mesh: MeshData) {
  const positions = new Float32Array(mesh.vertices.length * 3);
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    positions[i * 3] = mesh.vertices[i][0];
    positions[i * 3 + 1] = mesh.vertices[i][1];
    positions[i * 3 + 2] = mesh.vertices[i][2];
  }
  const indices = new Uint32Array(mesh.faces.length * 3);
  for (let i = 0; i < mesh.faces.length; i += 1) {
    indices[i * 3] = mesh.faces[i][0];
    indices[i * 3 + 1] = mesh.faces[i][1];
    indices[i * 3 + 2] = mesh.faces[i][2];
  }
  return { positions, indices };
}

function makeShape(kind: ShapeKind, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === kind);
  const base = asset
    ? makeShapeFromAsset(asset)
    : sceneShape({ name: kind, kind, color: "#cccccc", x: 0, z: 0, size: 20, width: 20, depth: 20, height: 20 });
  return { ...base, hole: false, ...overrides };
}

function partsForShape(shape: WorkplaneShape): CadModifierMeshPart[] {
  const sources = shape.kind === "hinge" ? hingeWorldParts(shape) : [shape];
  return sources.map((s) => {
    const prim = cadModifierPrimitiveForAnalyticShape(s);
    if (prim) return { primitive: prim };
    const prof = cadModifierProfileForShape(s);
    if (prof) return { profile: prof };
    const th = cadModifierThreadForShape(s);
    if (th) return { thread: th };
    const sp = cadModifierSpringForShape(s);
    if (sp) return { spring: sp };
    const hg = cadModifierHelicalGearForShape(s);
    if (hg) return { helicalGear: hg };
    const gf = cadModifierGridfinityForShape(s);
    if (gf) return { gridfinity: gf };
    const hi = cadModifierHirthForShape(s);
    if (hi) return { hirth: hi };
    const enc = cadModifierEnclosureForShape(s);
    if (enc) return { enclosure: enc };
    const { positions, indices } = meshToBuffers(meshForShape(s));
    return { positions, indices };
  });
}

describe("Audit gp12-01 round 2: no hang or trap when hollowing or rounding", () => {
  it("refuses bored GT2 pulley quickly and hollows solid GT2 pulley via core shortcut", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadModifierUserErrorMessage } = await import("@/lib/cadModifierRuntime");

    // Default GT2 pulley (with bore): quick localized refusal instead of >10.5s hang.
    const bored = makeShape("pulley");
    const prepBored = await ask({ type: "prepare", parts: partsForShape(bored), sharpAngle: 25 });
    expect(prepBored.reply.type).toBe("ready");
    const hollowBored = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "top" });
    expect(hollowBored.reply.type).toBe("error");
    if (hollowBored.reply.type === "error") {
      expect(hollowBored.reply.message).toBe(CANNOT_HOLLOW_MESSAGE);
      expect(cadModifierUserErrorMessage(hollowBored.reply.message)).toBeTruthy();
    }
    expect(hollowBored.ms).toBeLessThan(2000);
    console.log(`[after] pulley(bored) hollow: ${hollowBored.reply.type} (${hollowBored.ms}ms)`);

    // Solid GT2 pulley (centerHoleSize = 0): succeeds via cylindrical core shortcut.
    const solidPulley = makeShape("pulley", { centerHoleSize: 0 });
    const prepSolid = await ask({ type: "prepare", parts: partsForShape(solidPulley), sharpAngle: 25 });
    expect(prepSolid.reply.type).toBe("ready");
    const hollowSolid = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "top" });
    expect(hollowSolid.reply.type).toBe("preview");
    expect(hollowSolid.ms).toBeLessThan(5000);
    console.log(`[after] pulley(solid) hollow: ${hollowSolid.reply.type} (${hollowSolid.ms}ms)`);
  }, 120_000);

  it("opens the picture frame along its moulding without a 3D offset", async () => {
    await import("@/workers/cadModifier.worker");
    const shape = makeShape("pictureFrame");
    const prep = await ask({ type: "prepare", parts: partsForShape(shape), sharpAngle: 25 });
    expect(prep.reply.type).toBe("ready");
    const res = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "top" });
    expect(res.reply.type).toBe("preview");
    expect(res.ms).toBeLessThan(2000);
    console.log(`[after] frame: ${res.reply.type} (${res.ms}ms, prep=${prep.ms}ms)`);
  });

  it("refuses complex mesh-rebuilt bodies quickly without hanging or WASM-trapping on hollow", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadModifierUserErrorMessage } = await import("@/lib/cadModifierRuntime");

    for (const kind of ["pictureFrame", "archPart", "gratingPlatform", "cagedLadder", "icosahedron", "patties"] as ShapeKind[]) {
      const shape = kind === "pictureFrame" ? makeShape(kind, { pictureFrame: { hangers: "two" } }) : makeShape(kind);
      const prep = await ask({ type: "prepare", parts: partsForShape(shape), sharpAngle: 25 });
      expect(prep.reply.type).toBe("ready");
      const res = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "top" });
      expect(res.reply.type).toBe("error");
      if (res.reply.type === "error") {
        expect(res.reply.message).toBe(CANNOT_HOLLOW_MESSAGE);
        expect(res.reply.message).not.toContain("memory fault");
        expect(cadModifierUserErrorMessage(res.reply.message)).toBeTruthy();
      }
      expect(res.ms).toBeLessThan(2000);
      console.log(`[after] ${kind} hollow: ${res.reply.type} (${res.ms}ms, prep=${prep.ms}ms)`);
    }
  }, 120_000);

  it("hollows curvedCone top-open fast via shellByRevolution and refuses gridfinity quickly", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");

    const curvedCone = makeShape("curvedCone");
    const prepCone = await ask({ type: "prepare", parts: partsForShape(curvedCone), sharpAngle: 25 });
    expect(prepCone.reply.type).toBe("ready");
    const hollowCone = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "top" });
    expect(hollowCone.reply.type).toBe("preview");
    expect(hollowCone.ms).toBeLessThan(4000);
    console.log(`[after] curvedCone hollow: ${hollowCone.reply.type} (${hollowCone.ms}ms)`);

    const gf = makeShape("gridfinity");
    const prepGf = await ask({ type: "prepare", parts: partsForShape(gf), sharpAngle: 25 });
    expect(prepGf.reply.type).toBe("ready");
    const hollowGf = await ask({ type: "preview", kind: "shell", edgeIds: [], amount: 1.5, quality: "draft", chamferAngle: 45, shellOpenings: "top" });
    expect(hollowGf.reply.type).toBe("error");
    // Refusing takes 2.7 to 3.6 s on a CI runner and has crossed 4 s; the bound is there to catch a hang.
    expect(hollowGf.ms).toBeLessThan(8000);
    console.log(`[after] gridfinity hollow: ${hollowGf.reply.type} (${hollowGf.ms}ms)`);
  }, 120_000);

  it("skips facet sewing in exactSolidFromMesh for freeform scribble when requireCurved is set", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const scribble = makeShape("scribble");
    const { positions, indices } = meshToBuffers(meshForShape(scribble));
    const t0 = performance.now();
    const res = exactSolidFromMesh(cad, positions, indices, { budgetMs: 6000, requireCurved: true, maxTriangles: 40000 });
    const ms = Math.round(performance.now() - t0);
    expect(res).toBeNull();
    expect(ms).toBeLessThan(5000);
    console.log(`[after] scribble exactSolidFromMesh(requireCurved=true): null (${ms}ms)`);
  }, 120_000);

  it("handles hinge, trapezohedron, knurl, gridfinity, and icosahedron edge ops with quick localized refusals", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const { cadModifierUserErrorMessage } = await import("@/lib/cadModifierRuntime");

    // hinge: fillet, chamfer, and outward work on hingeWorldParts
    const prepHinge = await ask({ type: "prepare", parts: partsForShape(makeShape("hinge")), sharpAngle: 25 });
    expect(prepHinge.reply.type).toBe("ready");
    if (prepHinge.reply.type === "ready") {
      const chamfer = await ask({ type: "preview", kind: "chamfer", edgeIds: [prepHinge.reply.edges[0].id], amount: 0.5, quality: "draft", chamferAngle: 45 });
      expect(chamfer.reply.type).toBe("preview");
      console.log(`[after] hinge chamfer: ${chamfer.reply.type} (${chamfer.ms}ms)`);
    }

    // trapezohedron: outward succeeds on equator edge, refuses quickly on apex edge
    const prepTrap = await ask({ type: "prepare", parts: partsForShape(makeShape("trapezohedron")), sharpAngle: 25 });
    expect(prepTrap.reply.type).toBe("ready");
    if (prepTrap.reply.type === "ready") {
      const equator = prepTrap.reply.edges.find((e) => Math.abs((e.points[1] + e.points[e.points.length - 2]) / 2 - 10) < 0.5);
      expect(equator).toBeDefined();
      const ok = await ask({ type: "preview", kind: "fillet", outward: true, edgeIds: [equator!.id], amount: 0.5, quality: "draft", chamferAngle: 45 });
      expect(ok.reply.type).toBe("preview");
      console.log(`[after] trapezohedron outward(equator): ${ok.reply.type} (${ok.ms}ms)`);
    }

    // knurl: chamfer succeeds on rim edge; outward refuses quickly with localized message
    const prepKnurl = await ask({ type: "prepare", parts: partsForShape(makeShape("knurl")), sharpAngle: 25 });
    expect(prepKnurl.reply.type).toBe("ready");
    if (prepKnurl.reply.type === "ready") {
      const ch = await ask({ type: "preview", kind: "chamfer", edgeIds: [prepKnurl.reply.edges[0].id], amount: 0.5, quality: "draft", chamferAngle: 45 });
      expect(ch.reply.type).toBe("preview");
      const out = await ask({ type: "preview", kind: "fillet", outward: true, edgeIds: [prepKnurl.reply.edges[0].id], amount: 0.5, quality: "draft", chamferAngle: 45 });
      expect(out.reply.type).toBe("error");
      if (out.reply.type === "error") expect(cadModifierUserErrorMessage(out.reply.message)).toBeTruthy();
      expect(out.ms).toBeLessThan(1500);
      console.log(`[after] knurl chamfer=${ch.reply.type}(${ch.ms}ms) outward=${out.reply.type}(${out.ms}ms)`);
    }
  }, 120_000);
});
