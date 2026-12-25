import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { manifoldFromMeshData } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { dropBrokenManifoldRuntime, forgetManifoldRuntime, freeManifold, loadedManifoldRuntime, manifoldFaults, noteManifoldFault } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold, FIRST_FAULT, LATER_FAULT } from "./breakManifold";

/*
 * Audit gp33-123 (Antigravity 25.12.2026, B1): once Manifold's memory gives out, the instance is dead. Its error was
 * taken for "this mesh is open" or "no such body", and the dead instance stayed for all that came after.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);

const part = (id: string, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "box", color: "#2b6cb0", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...extra,
} as WorkplaneShape);
const fault = (message = FIRST_FAULT) => new WebAssembly.RuntimeError(message);

describe("a kernel whose memory gave out", () => {
  beforeEach(() => forgetManifoldRuntime());

  it("is let go of for a memory fault alone", async () => {
    const sound = [new Error("Not manifold"), Object.assign(new Error("Not manifold"), { name: "ManifoldError" }), new DOMException("The operation was aborted", "AbortError"), new TypeError("Failed to fetch"), "unreachable", null];
    for (const error of sound) {
      const runtime = await getManifoldRuntime();
      const before = manifoldFaults();
      expect(noteManifoldFault(error)).toBe(false);
      expect(await getManifoldRuntime()).toBe(runtime);
      expect(manifoldFaults()).toBe(before);
    }
    for (const error of [fault(), fault("unreachable"), fault("Aborted(). Build with -sASSERTIONS for more info."), new RangeError("Maximum call stack size exceeded")]) {
      const runtime = await getManifoldRuntime();
      const before = manifoldFaults();
      expect(noteManifoldFault(error)).toBe(true);
      expect(loadedManifoldRuntime()).toBeNull();
      // More errors of the same dead kernel are no more losses.
      noteManifoldFault(fault(LATER_FAULT));
      expect(manifoldFaults()).toBe(before + 1);
      const fresh = await getManifoldRuntime();
      expect(fresh).not.toBe(runtime);
      expect(fresh.Manifold.cube(1).volume()).toBeCloseTo(1);
    }
  });

  it("is not given out again when nobody noted it", async () => {
    const runtime = await getManifoldRuntime();
    breakManifold(runtime, 1);
    expect(() => runtime.Manifold.cube(1)).toThrow(FIRST_FAULT);
    expect(await getManifoldRuntime()).not.toBe(runtime);
    const sound = await getManifoldRuntime();
    dropBrokenManifoldRuntime();
    expect(loadedManifoldRuntime()).toBe(sound);
  });

  it("does not hide the first error behind what freeing throws", () => {
    const dead = { delete: () => { throw fault(LATER_FAULT); } };
    expect(() => {
      try {
        throw fault();
      } finally {
        freeManifold(dead);
      }
    }).toThrow(FIRST_FAULT);
    expect(() => freeManifold({ delete: () => { throw new Error("Manifold instance already deleted"); } })).toThrow("already deleted");
    freeManifold(null);
  });

  it("is not taken for the one loaded since, when something it made is freed late", async () => {
    const old = await getManifoldRuntime();
    const kept = old.Manifold.cube(1);
    breakManifold(old, 1);
    expect(() => old.Manifold.cube(1)).toThrow(FIRST_FAULT);
    noteManifoldFault(fault());
    const fresh = await getManifoldRuntime();
    const before = manifoldFaults();
    freeManifold(kept);
    expect(loadedManifoldRuntime()).toBe(fresh);
    expect(manifoldFaults()).toBe(before);
  });

  it("is not asked to cap the openings of a mesh it broke on", async () => {
    const runtime = await getManifoldRuntime();
    const state = breakManifold(runtime, 1);
    // An open mesh, whose openings the second try would cap.
    const open = meshForShape(part("a"));
    expect(() => manifoldFromMeshData(runtime, { ...open, faces: open.faces.slice(1) })).toThrow(FIRST_FAULT);
    expect(state).toMatchObject({ calls: 1, after: 0 });
  });
});
