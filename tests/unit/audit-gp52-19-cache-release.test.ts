import { describe, expect, it, vi } from "vitest";
import { askJigBody } from "@/lib/drillJigBody";
import { normalizeLithophanePhoto } from "@/lib/lithophane/photo";
import { forgetManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { clearRegisteredSessionCaches } from "@/lib/sessionCacheRelease";
import type { ManifoldToplevel } from "manifold-3d";

describe("audit gp52-19: session cache release and kernel handle cleanup", () => {
  it("frees the cached Manifold solid in drillJigBody when session caches are cleared", () => {
    const deleteSpy = vi.fn();
    const transformedDelete = vi.fn();
    const fakeSolid = {
      status: () => "NoError",
      isEmpty: () => false,
      transform: () => ({
        trimByPlane: () => ({ trimByPlane: () => ({ isEmpty: () => true, delete: vi.fn() }), delete: vi.fn() }),
        delete: transformedDelete,
      }),
      delete: deleteSpy,
    };
    const fakeRuntime = {
      Mesh: class {
        merge() {}
      },
      Manifold: {
        ofMesh: () => fakeSolid,
        cube: () => ({ translate: () => ({ delete: vi.fn() }), delete: vi.fn() }),
        cylinder: () => ({ rotate: () => ({ translate: () => ({ delete: vi.fn() }), delete: vi.fn() }), delete: vi.fn() }),
      },
    } as unknown as ManifoldToplevel;

    rememberManifoldRuntime(fakeRuntime);
    try {
      const body = new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
      const frame = {
        origin: { x: 0, y: 0, z: 0 },
        a: { x: 1, y: 0, z: 0 },
        b: { x: 0, y: 0, z: 1 },
        y: { x: 0, y: 1, z: 0 },
      };
      askJigBody(body, frame, (jig) => jig.seen(-1, 0));
      expect(deleteSpy).not.toHaveBeenCalled();

      clearRegisteredSessionCaches();
      expect(deleteSpy).toHaveBeenCalledTimes(1);
    } finally {
      clearRegisteredSessionCaches();
      forgetManifoldRuntime();
    }
  });

  it("frees a newly created Manifold solid in drillJigBody if status() throws", () => {
    const deleteSpy = vi.fn();
    const fakeRuntime = {
      Mesh: class {
        merge() {}
      },
      Manifold: {
        ofMesh: () => ({
          status: () => {
            throw new Error("corrupt status");
          },
          isEmpty: () => false,
          delete: deleteSpy,
        }),
      },
    } as unknown as ManifoldToplevel;

    rememberManifoldRuntime(fakeRuntime);
    try {
      const body = new Float64Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
      const frame = {
        origin: { x: 0, y: 0, z: 0 },
        a: { x: 1, y: 0, z: 0 },
        b: { x: 0, y: 0, z: 1 },
        y: { x: 0, y: 1, z: 0 },
      };
      expect(askJigBody(body, frame, () => true)).toBeNull();
      expect(deleteSpy).toHaveBeenCalledTimes(1);
    } finally {
      clearRegisteredSessionCaches();
      forgetManifoldRuntime();
    }
  });

  it("releases recent lithophane photos when session caches are cleared", () => {
    const raw = new Uint8Array(4 * 4).fill(128);
    const data = Buffer.from(raw).toString("base64");
    const first = normalizeLithophanePhoto({ width: 4, height: 4, data });
    expect(first).not.toBeNull();
    // Same data in a new object reuses the cached frozen instance while in the same session.
    const sameSession = normalizeLithophanePhoto({ width: 4, height: 4, data });
    expect(sameSession).toBe(first);

    // After session cleanup, the recent cache no longer retains the old photo.
    clearRegisteredSessionCaches();
    const nextSession = normalizeLithophanePhoto({ width: 4, height: 4, data });
    expect(nextSession).not.toBeNull();
    expect(nextSession).not.toBe(first);
  });
});
