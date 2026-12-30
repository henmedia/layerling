import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { loadedManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { clearPanelScaleCache, panelScaleTriangles } from "@/lib/panelScaleGeometry";

type Runtime = Parameters<typeof rememberManifoldRuntime>[0];

describe("a panel scale built while the mesh kernel breaks down", () => {
  it("is not kept as the joined body: the next kernel joins it", async () => {
    const real = await manifoldModule();
    real.setup();
    const broken = new Proxy(real, {
      get: (target, key) => key === "Manifold"
        ? new Proxy(target.Manifold, { get: (inner, name) => name === "ofMesh" ? () => { throw new WebAssembly.RuntimeError("memory access out of bounds"); } : Reflect.get(inner, name) })
        : Reflect.get(target, key),
    });
    const scale = { panelScaleArc: true, panelScaleSteps: 10, panelScaleNumbers: false } as Parameters<typeof panelScaleTriangles>[0];

    rememberManifoldRuntime(real as Runtime);
    const joined = panelScaleTriangles(scale).length;
    clearPanelScaleCache();
    rememberManifoldRuntime(broken as Runtime);
    const apart = panelScaleTriangles(scale).length;
    expect(loadedManifoldRuntime()).toBeNull();
    expect(apart).not.toBe(joined);

    rememberManifoldRuntime(real as Runtime);
    expect(panelScaleTriangles(scale).length).toBe(joined);
  });
});
