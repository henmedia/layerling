import path from "node:path";
import { pathToFileURL } from "node:url";
import type { ManifoldToplevel } from "manifold-3d";
import { beforeEach, describe, expect, it } from "vitest";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { createBoxFrameWithEndsGeometry } from "@/lib/boxFrameEnds";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { forgetManifoldRuntime, loadedManifoldRuntime, madeToKeep, manifoldFaults, measuredForView } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

const roundedBoxFrameShape = () =>
  canonicalizeShape({
    id: "box-frame-oom",
    name: "Rounded box",
    kind: "roundedBox",
    color: "#e74c3c",
    x: 0,
    z: 0,
    elevation: 0,
    size: 30,
    width: 30,
    depth: 40,
    height: 20,
    rotation: 0,
    boxFrame: true,
    cornerFillet: 3,
    topBottomFillet: 2,
    boxFrameX: 16,
    boxFrameY: 24,
    boxFrameZ: 12,
  } as WorkplaneShape);

function withSubtractThrow<T>(runtime: ManifoldToplevel, makeError: () => unknown, run: () => T): { result?: T; error?: unknown; hits: number } {
  const sample = runtime.Manifold.cube(1);
  const proto = Object.getPrototypeOf(sample) as Record<string, unknown>;
  sample.delete();
  const orig = proto.subtract;
  let hits = 0;
  Object.defineProperty(proto, "subtract", {
    configurable: true,
    writable: true,
    value() {
      hits += 1;
      throw makeError();
    },
  });
  try {
    return { result: run(), hits };
  } catch (error) {
    return { error, hits };
  } finally {
    Object.defineProperty(proto, "subtract", { configurable: true, writable: true, value: orig });
  }
}

describe("Audit gp40-03: boxFrameEnds propagates Manifold memory faults", () => {
  beforeEach(() => {
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
  });

  it("drops the runtime and rethrows WebAssembly.RuntimeError and RangeError instead of returning an unrounded stand-in", async () => {
    const shape = roundedBoxFrameShape();
    const frame = shapeBoxFrame(shape)!;

    for (const makeFault of [
      () => new WebAssembly.RuntimeError("memory access out of bounds"),
      () => new RangeError("Maximum call stack size exceeded"),
    ]) {
      forgetManifoldRuntime();
      clearUnplacedMeshCache();
      const runtime = await getManifoldRuntime();
      const before = manifoldFaults();
      const direct = withSubtractThrow(runtime, makeFault, () => createBoxFrameWithEndsGeometry(30, 20, 40, frame));
      expect(direct.hits).toBe(1);
      expect(direct.error).toBeInstanceOf(Error);
      expect(manifoldFaults()).toBe(before + 1);
      expect(loadedManifoldRuntime()).toBeNull();

      // Under madeToKeep (export / boolean), a transient RangeError or RuntimeError must throw rather than silently export the plain stand-in.
      forgetManifoldRuntime();
      clearUnplacedMeshCache();
      const exportRuntime = await getManifoldRuntime();
      const kept = withSubtractThrow(exportRuntime, makeFault, () => madeToKeep(() => meshForShape(shape)));
      expect(kept.hits).toBe(1);
      expect(kept.error).toBeInstanceOf(Error);
      expect(loadedManifoldRuntime()).toBeNull();

      // Under measuredForView (viewport), the view still falls back cleanly without throwing.
      forgetManifoldRuntime();
      clearUnplacedMeshCache();
      const viewRuntime = await getManifoldRuntime();
      const view = withSubtractThrow(viewRuntime, makeFault, () => measuredForView(() => meshForShape(shape)));
      expect(view.hits).toBe(1);
      expect(view.error).toBeUndefined();
      expect(view.result!.faces.length).toBeGreaterThan(0);
      expect(loadedManifoldRuntime()).toBeNull();
    }
  });

  it("still falls back to the plain box frame for non-memory geometry errors without dropping the runtime", async () => {
    const shape = roundedBoxFrameShape();
    const frame = shapeBoxFrame(shape)!;
    const runtime = await getManifoldRuntime();
    const before = manifoldFaults();
    const res = withSubtractThrow(runtime, () => new Error("Not manifold"), () => createBoxFrameWithEndsGeometry(30, 20, 40, frame));
    expect(res.hits).toBe(1);
    expect(res.error).toBeUndefined();
    expect(res.result!.getAttribute("position").count).toBeGreaterThan(0);
    res.result!.dispose();
    expect(manifoldFaults()).toBe(before);
    expect(loadedManifoldRuntime()).toBe(runtime);
  });
});
