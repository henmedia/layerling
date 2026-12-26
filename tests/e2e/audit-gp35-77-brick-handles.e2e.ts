import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { BRICK_ALL_TYPES, type BrickFields } from "@/lib/brick";
import { brickManifold, brickTriangles } from "@/lib/brickGeometry";
import { freeManifold, rememberManifoldRuntime } from "@/lib/manifoldHandle";

type Tracked = {
  liveManifolds: Set<object>;
  liveCrossSections: Set<object>;
};

function trackHandles(rt: ManifoldToplevel): Tracked {
  const liveManifolds = new Set<object>();
  const liveCrossSections = new Set<object>();
  const OrigManifold = rt.Manifold as unknown as { new (...args: unknown[]): object; prototype: Record<string, unknown> } & Record<string, unknown>;
  const OrigCross = rt.CrossSection as unknown as { new (...args: unknown[]): object; prototype: Record<string, unknown> } & Record<string, unknown>;

  const record = (v: unknown) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) {
      v.forEach(record);
      return;
    }
    if (v instanceof OrigManifold) liveManifolds.add(v);
    else if (v instanceof OrigCross) liveCrossSections.add(v);
  };

  const wrapDelete = (proto: Record<string, unknown>, bucket: Set<object>) => {
    let cur: Record<string, unknown> | null = proto;
    while (cur && !Object.prototype.hasOwnProperty.call(cur, "delete")) cur = Object.getPrototypeOf(cur);
    if (!cur || typeof cur.delete !== "function") return;
    const origDel = cur.delete as (this: object) => void;
    cur.delete = function (this: object) {
      bucket.delete(this);
      return origDel.call(this);
    };
  };
  wrapDelete(OrigManifold.prototype, liveManifolds);
  wrapDelete(OrigCross.prototype, liveCrossSections);

  const wrapCreators = (
    ctor: Record<string, unknown>,
    proto: Record<string, unknown>,
    statics: string[],
    methods: string[],
  ) => {
    for (const k of statics) {
      const orig = ctor[k];
      if (typeof orig !== "function") continue;
      ctor[k] = function (...args: unknown[]) {
        const res = (orig as (...a: unknown[]) => unknown).apply(this, args);
        record(res);
        return res;
      };
    }
    for (const k of methods) {
      const orig = proto[k];
      if (typeof orig !== "function") continue;
      proto[k] = function (...args: unknown[]) {
        const res = (orig as (...a: unknown[]) => unknown).apply(this, args);
        record(res);
        return res;
      };
    }
  };

  wrapCreators(
    OrigManifold,
    OrigManifold.prototype,
    ["cube", "cylinder", "sphere", "extrude", "revolve", "union", "difference", "intersection", "compose", "ofMesh", "batchBoolean"],
    ["add", "subtract", "intersect", "translate", "rotate", "scale", "transform", "mirror", "decompose", "asOriginal"],
  );
  wrapCreators(
    OrigCross,
    OrigCross.prototype,
    ["square", "circle", "union", "difference", "intersection", "ofPolygons", "batchBoolean"],
    ["add", "subtract", "intersect", "translate", "rotate", "scale", "transform", "mirror", "offset", "simplify", "decompose"],
  );

  rt.CrossSection = new Proxy(OrigCross, {
    construct(target, args, newTarget) {
      const inst = Reflect.construct(target, args, newTarget);
      liveCrossSections.add(inst);
      return inst;
    },
  }) as unknown as ManifoldToplevel["CrossSection"];

  return { liveManifolds, liveCrossSections };
}

let rt: ManifoldToplevel;
let tracked: Tracked;

beforeAll(async () => {
  rt = await manifoldModule();
  rt.setup();
  tracked = trackHandles(rt);
  rememberManifoldRuntime(rt);
}, 30_000);

describe("audit gp35-77: brickGeometry frees intermediate Manifold and CrossSection handles", () => {
  it("leaves zero live Manifold or CrossSection handles across all brick types", () => {
    const cases: BrickFields[] = [
      ...BRICK_ALL_TYPES.map((brickType): BrickFields => ({
        brickType,
        brickLength: brickType === "arch" || brickType === "window" || brickType === "door" || brickType === "hinge" ? 4 : 3,
        brickWidth: brickType === "corner" || brickType === "round" || brickType === "cone" || brickType === "gear" || brickType === "wheel" ? 3 : 2,
        brickPlates: brickType === "window" || brickType === "door" || brickType === "arch" || brickType === "fence" ? 6 : 3,
        brickHollow: true,
        brickStuds: "all",
        brickV2: true,
      })),
      // Additional branches: brickV2=false axleHole, 1-stud hollow pinHole, solid block, and brickTriangles rotation path
      { brickType: "axleHole", brickLength: 3, brickWidth: 2, brickPlates: 3, brickHollow: true, brickV2: false },
      { brickType: "pinHole", brickLength: 1, brickWidth: 2, brickPlates: 3, brickHollow: true, brickV2: true },
      { brickType: "block", brickLength: 2, brickWidth: 2, brickPlates: 3, brickHollow: false, brickV2: true },
    ];

    for (const fields of cases) {
      const m0 = tracked.liveManifolds.size;
      const c0 = tracked.liveCrossSections.size;
      const body = brickManifold(rt, fields);
      expect(body.status(), `${fields.brickType} status`).toBe("NoError");
      expect(body.isEmpty(), `${fields.brickType} non-empty`).toBe(false);
      freeManifold(body);
      expect(tracked.liveManifolds.size - m0, `${fields.brickType} leaked Manifolds`).toBe(0);
      expect(tracked.liveCrossSections.size - c0, `${fields.brickType} leaked CrossSections`).toBe(0);
    }

    const m0 = tracked.liveManifolds.size;
    const c0 = tracked.liveCrossSections.size;
    const tris = brickTriangles({ brickType: "block", brickLength: 4, brickWidth: 2, brickPlates: 3, brickHollow: true, brickV2: true });
    expect(tris.length).toBeGreaterThan(0);
    expect(tracked.liveManifolds.size - m0, "brickTriangles leaked Manifolds").toBe(0);
    expect(tracked.liveCrossSections.size - c0, "brickTriangles leaked CrossSections").toBe(0);
  });
});
