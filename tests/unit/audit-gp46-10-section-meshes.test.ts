import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles, exportBundleScopeOf, resolvedExportColor, visibleExportShapes } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { boundsOverlap, meshBounds } from "@/lib/exportUnion";
import { packValue, unpackValue } from "@/lib/geometryTransfer";
import { buildSectionMeshes, packSectionMeshes, unpackSectionMeshes } from "@/lib/sectionMeshes";
import { displayShapeName } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLORS = ["#ff6b35", "#2563eb", "#16a34a", "#eab308"];
const KINDS = ["box", "cylinder", "sphere", "cone"] as const;

function seededScene(seed: number): WorkplaneShape[] {
  const rand = mulberry32(seed);
  const count = 2 + Math.floor(rand() * 5);
  const shapes: WorkplaneShape[] = [];
  for (let i = 0; i < count; i += 1) {
    const kind = KINDS[Math.floor(rand() * KINDS.length)];
    const size = 10 + Math.round(rand() * 20);
    shapes.push(canonicalizeShape({
      id: `s-${seed}-${i}`,
      kind,
      name: `Part ${i}`,
      color: COLORS[Math.floor(rand() * COLORS.length)],
      x: Math.round((rand() - 0.5) * 24),
      z: Math.round((rand() - 0.5) * 24),
      elevation: Math.round(rand() * 6),
      size,
      width: size,
      depth: size,
      height: 8 + Math.round(rand() * 18),
      rotation: Math.round(rand() * 359),
      rotationX: rand() < 0.4 ? Math.round((rand() - 0.5) * 60) : 0,
      transparent: rand() < 0.2,
      hidden: rand() < 0.15,
      hole: i > 0 && rand() < 0.15,
    } as WorkplaneShape));
  }
  return shapes;
}

async function referenceSectionMeshes(shapesNow: readonly WorkplaneShape[]) {
  const { visible, hiddenNote, hiddenCount } = visibleExportShapes(shapesNow);
  const { solids, meshes: cut, cut: wasCut } = await exportBodiesWithLooseHoles(visible);
  if (solids.length === 0) return { solidsCount: 0, meshes: [], parts: [], gescheitert: 0, hiddenNote, hiddenCount };
  const { meshes, quellen, verschmolzen, gescheitert } = await colorSeparatedExportMeshes(solids, cut, wasCut);
  const ownerOf = (shape: WorkplaneShape) => exportBundleScopeOf(shape) ?? shape.id;
  const solidBoxes = verschmolzen === 0 ? [] : cut.map((part) => meshBounds(part.vertices));
  const parts = meshes.map((mesh, index) => {
    const source = solids[quellen[index]];
    let ownerIds: string[] = [];
    if (source) {
      const primary = ownerOf(source);
      if (verschmolzen === 0) ownerIds = [primary];
      else {
        const color = resolvedExportColor(source);
        const box = meshBounds(mesh.vertices);
        if (!box) ownerIds = [primary];
        else {
          const owners = new Set<string>([primary]);
          solids.forEach((other, solidIndex) => {
            if (resolvedExportColor(other) !== color) return;
            const otherOwner = ownerOf(other);
            if (owners.has(otherOwner)) return;
            const otherBox = solidBoxes[solidIndex];
            if (otherBox && boundsOverlap(box, otherBox, -1e-4)) owners.add(otherOwner);
          });
          ownerIds = [...owners];
        }
      }
    }
    return {
      name: source ? displayShapeName(source) : mesh.name,
      sourceId: source?.id ?? null,
      ownerIds,
      color: resolvedExportColor(source) ?? "#000000",
      seeThrough: Boolean(source?.transparent) && !source?.hole,
    };
  });
  return { solidsCount: solids.length, meshes, parts, gescheitert, hiddenNote, hiddenCount };
}

describe("Audit gp46-10: section view meshes off-thread and cancellable", () => {
  beforeAll(() => {
    setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("matches the reference section pipeline bit-for-bit across 200 seeded scenes after pack/unpack", async () => {
    let checkedBodies = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const shapes = seededScene(seed);
      const expected = await referenceSectionMeshes(shapes);
      const actual = unpackSectionMeshes(packSectionMeshes(await buildSectionMeshes(shapes)));
      expect(actual.solidsCount, `seed ${seed}`).toBe(expected.solidsCount);
      expect(actual.gescheitert, `seed ${seed}`).toBe(expected.gescheitert);
      expect(actual.hiddenNote, `seed ${seed}`).toBe(expected.hiddenNote);
      expect(actual.hiddenCount, `seed ${seed}`).toBe(expected.hiddenCount);
      expect(actual.parts, `seed ${seed}`).toEqual(expected.parts);
      expect(actual.meshes.length, `seed ${seed}`).toBe(expected.meshes.length);
      for (let i = 0; i < expected.meshes.length; i += 1) {
        expect(actual.meshes[i].name, `seed ${seed} mesh ${i}`).toBe(expected.meshes[i].name);
        expect(actual.meshes[i].vertices, `seed ${seed} mesh ${i} vertices`).toEqual(expected.meshes[i].vertices);
        expect(actual.meshes[i].faces, `seed ${seed} mesh ${i} faces`).toEqual(expected.meshes[i].faces);
      }
      checkedBodies += actual.meshes.length;
    }
    expect(checkedBodies).toBeGreaterThan(200);
  }, 60_000);

  it("runs sectionMeshesOffThread in the geometry worker and cancels promptly on abort", async () => {
    vi.resetModules();
    const { buildMessage } = await import("@/lib/buildStamp");
    const tasks: string[] = [];
    let terminated = 0;
    let holdRequest = false;
    class FakeWorker {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: ((event: unknown) => void) | null = null;
      constructor() {
        setTimeout(() => this.onmessage?.({ data: buildMessage() }), 0);
      }
      postMessage(request: { requestId: number; task: string; payload: unknown; buffers: Float64Array[] }) {
        tasks.push(request.task);
        if (request.task === "warm") {
          setTimeout(() => this.onmessage?.({ data: { requestId: request.requestId, ok: true, payload: null, buffers: [], displays: [] } }), 0);
          return;
        }
        if (holdRequest) return;
        const unpacked = unpackValue(request.payload, request.buffers) as { shapes: WorkplaneShape[] };
        void buildSectionMeshes(unpacked.shapes).then((built) => {
          const packed = packValue(packSectionMeshes(built));
          this.onmessage?.({ data: { requestId: request.requestId, ok: true, payload: packed.value, buffers: packed.buffers, displays: [] } });
        });
      }
      terminate() {
        terminated += 1;
      }
    }
    vi.stubGlobal("Worker", FakeWorker);
    vi.stubGlobal("window", { location: { href: "http://localhost/" } });
    const { sectionMeshesOffThread } = await import("@/lib/geometryWorker");
    const shapes = seededScene(7);
    const workerResult = await sectionMeshesOffThread(shapes);
    expect(tasks).toContain("sectionMeshes");
    const direct = await buildSectionMeshes(shapes);
    expect(workerResult).toEqual(direct);

    // Abort cancels the in-flight worker task and rejects immediately with AbortError.
    holdRequest = true;
    const abort = new AbortController();
    const pending = sectionMeshesOffThread(shapes, abort.signal);
    await new Promise((resolve) => setTimeout(resolve, 15));
    abort.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(terminated).toBeGreaterThanOrEqual(1);
  });
});
