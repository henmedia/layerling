import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { OcctKernel } from "occt-wasm";
import { positionsBoundaryEdges } from "@/lib/editorMeshCore";
import { tessellateCappingFlatGaps } from "@/lib/cadRuledStrips";
import { tidiedKeepingCutMeshClosed } from "@/lib/cadFuzzyCut";
import { openMeshEdges } from "@/lib/cadInnerCorners";
import type { CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";

/*
 * Discussion #2794: a Nordic board with its edges rounded, an octagon hole cut out of its middle by grouping. Rounding the
 * octagon's edges closed one of the four countersunk screw holes with a lid: the cut had merged the two halves of that
 * countersink's cone into a face the kernel meshed with 11 of its 146 triangles, and the draft preview capped the flat rims
 * round the gap. In the finer qualities every chamfer and fillet of the body was refused (162 open edges). The fixture is
 * the board as the project stored it.
 */


// A function, not only a constant: the mocks below are hoisted above it and may run while an import is still loading.
function occtDirectory() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}
const occtDir = occtDirectory();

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
  return reply;
}

const OCTAGON = {"kind": "extrusion", "loops": [{"x": 0, "z": 75, "segments": [{"kind": "line", "x": 53.03300858899106, "z": 53.03300858899106}, {"kind": "line", "x": 75, "z": 0}, {"kind": "line", "x": 53.03300858899106, "z": -53.03300858899106}, {"kind": "line", "x": 0, "z": -75}, {"kind": "line", "x": -53.03300858899106, "z": -53.03300858899106}, {"kind": "line", "x": -75, "z": 0}, {"kind": "line", "x": -53.03300858899106, "z": 53.03300858899106}, {"kind": "line", "x": 0, "z": 75}]}], "height": 25, "transform": [0.9238795325112867, 0, 0.3826834323650898, 0, 0, 1, 0, 0, -0.3826834323650898, 0, 0.9238795325112867, 0], "expected": {"bounds": [-69.2909649383465, 0, -69.2909649383465, 69.2909649383465, 25, 69.2909649383465], "volume": 397747.5643157959}} as const;

const board = () => gunzipSync(readFileSync(join(__dirname, "../fixtures/nordic-countersinks-2794.brep.gz"))).toString("utf8");

/** How many triangles lie over the centres of the four screw holes; none when all of them are open. */
function lids(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  let count = 0;
  for (const [x, z] of [[80.013, 60.017], [-79.987, 60.017], [80.013, -59.983], [-79.987, -59.983]]) {
    for (let t = 0; t + 2 < indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => ({ x: positions[indices[t + k] * 3], z: positions[indices[t + k] * 3 + 2] }));
      const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(det) < 1e-12) continue;
      const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det;
      const l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
      if (Math.min(l1, l2, 1 - l1 - l2) >= 0) count += 1;
    }
  }
  return count;
}

describe("rounding the edges of a hole cut out of a board with countersunk screw holes (#2794)", () => {
  it("keeps every screw hole open and the surface closed, in draft and standard quality", async () => {
    vi.stubGlobal("WebAssembly", WebAssembly);
    await import("@/workers/cadModifier.worker");
    const ready = await ask({
      type: "prepare",
      parts: [{ brep: board(), hole: false }, { profile: OCTAGON, positions: new Float32Array(0), indices: new Uint32Array(0), hole: true }],
      sharpAngle: 25,
      suppressTreatmentDetailEdges: true,
    } as unknown as CadModifierWorkerRequest);
    if (ready.type !== "ready") throw new Error(`not ready: ${JSON.stringify(ready).slice(0, 200)}`);
    // The eight edges of the octagon at the top of the board.
    const rim = ready.edges.filter((edge) => {
      const p = edge.points;
      const level = p.every((value, at) => at % 3 !== 1 || Math.abs(value - 13) < 1e-4);
      return level && Math.hypot(p[0], p[2]) < 76 && Math.hypot(p[0] - p[p.length - 3], p[2] - p[p.length - 1]) > 30;
    });
    expect(rim).toHaveLength(8);
    for (const quality of ["draft", "standard"] as const) {
      for (const kind of ["fillet", "chamfer"] as const) {
        const preview = await ask({ type: "preview", kind, edgeIds: rim.map((edge) => edge.id), amount: 1.25, quality, chamferAngle: 45 });
        expect(preview.type === "error" ? `error: ${preview.message}` : preview.type).toBe("preview");
        if (preview.type !== "preview") continue;
        expect(lids(preview.positions, preview.indices)).toBe(0);
        const flat = new Float64Array(preview.indices.length * 3);
        preview.indices.forEach((corner, at) => flat.set(preview.positions.subarray(corner * 3, corner * 3 + 3), at * 3));
        expect(positionsBoundaryEdges(flat).length).toBe(0);
      }
    }
  }, 300_000);

  it("never caps the gap of a countersink's cone meshed only in part", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    const body = cad.fromBREP(board());
    const corners = Array.from({ length: 8 }, (_, index) => {
      const angle = ((index + 0.5) * Math.PI) / 4;
      return { x: 75 * Math.sin(angle), y: -5, z: 75 * Math.cos(angle) };
    });
    const outline = cad.makeWire(corners.map((point, index) => cad.makeLineEdge(point, corners[(index + 1) % 8])));
    const cut = cad.cut(body, cad.extrude(cad.makeFace(outline), 0, 25, 0));
    // Merged the way that broke the cone, without the check that takes such a merge back.
    const merged = cad.unifySameDomain(cad.simplify(cut));
    const mesh = tessellateCappingFlatGaps(cad, merged, { linearDeflection: 0.12, angularDeflection: 0.35 });
    expect(lids(mesh.positions, mesh.indices)).toBe(0);
  }, 300_000);

  it("takes a merge back that opens the mesh when parts are joined to the board", async () => {
    const cad = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });
    // A block on one side of the board: merging the faces of the union opens the mesh the same way (Antigravity).
    const joined = cad.fuse(cad.fromBREP(board()), cad.makeBoxFromCorners({ x: -5, y: 10, z: 85 }, { x: 5, y: 20, z: 95 }));
    expect(openMeshEdges(cad, cad.copy(joined))).toBeLessThanOrEqual(4);
    expect(openMeshEdges(cad, cad.unifySameDomain(cad.simplify(cad.copy(joined))))).toBeGreaterThan(4);
    const kept = tidiedKeepingCutMeshClosed(cad, joined, (kernel, shape) => kernel.isValid(shape));
    expect(openMeshEdges(cad, kept)).toBeLessThanOrEqual(4);
  }, 300_000);
});
