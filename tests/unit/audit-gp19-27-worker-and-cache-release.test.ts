import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BUILD_ID } from "@/lib/buildStamp";
import { isDesignViewSuppressed, removeDesignStorage } from "@/lib/designStorageCleanup";
import { releaseIdleSketchCadWorker, remeshCadBrep } from "@/lib/editorSketchCad";
import { releaseIdleGeometryWorker, warmGeometryWorker } from "@/lib/geometryWorker";
import { dedupeProjectAssets, dedupeProjectAssetsKeepingBytes } from "@/lib/projectAssets";
import { releaseIdleSurfaceTextureWorker, textureSurfaceOffThread } from "@/lib/surfaceTextureShape";
import { releaseIdleVaseWorker } from "@/lib/vaseShape";
import type { ProjectAsset } from "@/types/layerling";

class FakeWorker {
  static instances: FakeWorker[] = [];
  terminated = false;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  onmessageerror: ((event: unknown) => void) | null = null;
  onPost: ((message: unknown) => void) | null = null;
  constructor() {
    FakeWorker.instances.push(this);
    queueMicrotask(() => {
      this.onmessage?.({ data: { type: "build", build: BUILD_ID } });
    });
  }
  postMessage(message: unknown) {
    this.onPost?.(message);
  }
  terminate() {
    this.terminated = true;
  }
}

describe("Audit gp19-27: idle worker release, asset dedupe, and deleted design view suppression", () => {
  const realWindow = (globalThis as { window?: unknown }).window;
  const realWorker = (globalThis as { Worker?: unknown }).Worker;

  afterEach(() => {
    releaseIdleGeometryWorker();
    releaseIdleSketchCadWorker();
    releaseIdleSurfaceTextureWorker();
    releaseIdleVaseWorker();
    FakeWorker.instances = [];
    if (realWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = realWindow;
    if (realWorker === undefined) delete (globalThis as { Worker?: unknown }).Worker;
    else (globalThis as { Worker?: unknown }).Worker = realWorker;
  });

  it("terminates idle geometryWorker and restarts cleanly on next call", async () => {
    (globalThis as { window?: unknown }).window = { location: { href: "http://localhost/" }, setTimeout, clearTimeout, dispatchEvent: vi.fn() };
    (globalThis as { Worker?: unknown }).Worker = FakeWorker;

    warmGeometryWorker();
    await new Promise((r) => setTimeout(r, 10));
    const first = FakeWorker.instances[0];
    expect(first).toBeTruthy();

    // While warm is pending, releaseIdleGeometryWorker must NOT terminate it.
    expect(releaseIdleGeometryWorker()).toBe(false);
    expect(first.terminated).toBe(false);

    // Resolve the warm request.
    first.onmessage?.({ data: { requestId: 1, ok: true, payload: null, buffers: [], displays: [] } });
    expect(releaseIdleGeometryWorker()).toBe(true);
    expect(first.terminated).toBe(true);

    // Next task starts a fresh worker (not disabled).
    warmGeometryWorker();
    await new Promise((r) => setTimeout(r, 10));
    expect(FakeWorker.instances.length).toBe(2);
    expect(FakeWorker.instances[1].terminated).toBe(false);
    FakeWorker.instances[1].onmessage?.({ data: { requestId: 2, ok: true, payload: null, buffers: [], displays: [] } });
  });

  it("terminates idle sketchCad worker only when no request is pending", async () => {
    (globalThis as { window?: unknown }).window = { location: { href: "http://localhost/" }, setTimeout, clearTimeout, dispatchEvent: vi.fn() };
    (globalThis as { Worker?: unknown }).Worker = FakeWorker;

    const promise = remeshCadBrep("BREP", { linear: 0.1, angular: 0.5 }, { linear: 0.1, angular: 0.5 });
    const worker = FakeWorker.instances[0];
    expect(worker).toBeTruthy();
    expect(releaseIdleSketchCadWorker()).toBe(false);
    expect(worker.terminated).toBe(false);

    worker.onmessage?.({
      data: {
        type: "built",
        requestId: 1,
        positions: new Float32Array(0),
        normals: new Float32Array(0),
        indices: new Uint32Array(0),
        triangleCount: 0,
        brep: "BREP",
        deflection: { linear: 0.1, angular: 0.5 },
      },
    });
    await promise;
    expect(releaseIdleSketchCadWorker()).toBe(true);
    expect(worker.terminated).toBe(true);
  });

  it("terminates idle surfaceTexture worker only when no request is pending", async () => {
    (globalThis as { window?: unknown }).window = { location: { href: "http://localhost/" }, setTimeout, clearTimeout, dispatchEvent: vi.fn() };
    (globalThis as { Worker?: unknown }).Worker = FakeWorker;

    const promise = textureSurfaceOffThread(new Float64Array(9), { kind: "wave" } as never);
    const worker = FakeWorker.instances[0];
    expect(worker).toBeTruthy();
    expect(releaseIdleSurfaceTextureWorker()).toBe(false);
    worker.onmessage?.({ data: { requestId: 1, positions: new Float64Array(9), stats: {}, fill: null, part: null } });
    await promise;
    expect(releaseIdleSurfaceTextureWorker()).toBe(true);
    expect(worker.terminated).toBe(true);
  });

  it("dedupeProjectAssetsKeepingBytes preserves existing Uint8Array identity (vs dedupeProjectAssets cloning)", () => {
    const raw = new Uint8Array([1, 2, 3, 4]);
    const asset: ProjectAsset = {
      id: "asset-1",
      name: "a.stl",
      mediaType: "model/stl",
      sourceFormat: "stl",
      bytes: raw,
      byteLength: raw.byteLength,
      sha256: "deadbeef",
    };
    expect(dedupeProjectAssets([asset])[0].bytes).not.toBe(raw);
    expect(dedupeProjectAssetsKeepingBytes([asset])[0].bytes).toBe(raw);
    expect(dedupeProjectAssetsKeepingBytes([asset, asset])).toHaveLength(1);
  });

  it("suppresses designView writes for deleted designs and cleans newestRequestedRevision & hidden copies", () => {
    const removed: string[] = [];
    const storage = { removeItem: (key: string) => removed.push(key) };
    const id = "gp19-27-deleted-design-id";
    expect(isDesignViewSuppressed(id)).toBe(false);
    removeDesignStorage([id], storage);
    expect(isDesignViewSuppressed(id)).toBe(true);
    expect(removed).toContain(`layerling.designView.${id}`);

    const cameraSource = readFileSync("apps/web/src/components/workplane/cameraViews.ts", "utf8");
    expect(cameraSource).toContain("isDesignViewSuppressed");

    const pageSource = readFileSync("apps/web/src/app/page.tsx", "utf8");
    expect(pageSource).toContain("newestRequestedRevision.delete(projectId);");
    expect(pageSource).toContain("lylProjectModuleLoaded?.forgetProjectPackingCaches();");
    expect(pageSource).toContain("dedupeProjectAssetsKeepingBytes(assets)");
  });
});
