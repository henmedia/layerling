// @vitest-environment jsdom
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { patchFromInspector } from "@/components/WorkplaneViewport";
import { ShapeInspector, type ShapeInspectorUpdateOptions } from "@/components/workplane/ShapeInspector";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { groupedThreadAtStretch } from "@/lib/editorMeshCore";
import { threadRecutParts } from "@/lib/groupThreadRecut";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { clipboardShape, libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets, type ShapeCustomization } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { createThreadGeometry, threadSettings } from "@/lib/threadGeometry";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const threadAsset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === "thread")!;
const make = (custom: ShapeCustomization = {}) => makeShapeFromAsset(threadAsset, { x: 0, z: 0 }, custom);

function saved1214(shape: WorkplaneShape, quality = 48): WorkplaneShape {
  const { threadQualityAuto: _dropped, ...rest } = shape;
  return canonicalizeShape({ ...rest, threadQuality: quality } as WorkplaneShape);
}

function solid(shape: WorkplaneShape) {
  const geometry = createThreadGeometry(shape);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(position.array),
    triVerts: index ? new Uint32Array(index.array) : Uint32Array.from({ length: position.count }, (_, i) => i),
  });
  mesh.merge();
  geometry.dispose();
  return runtime.Manifold.ofMesh(mesh);
}

function rodNutPlay(custom: ShapeCustomization, before = false) {
  const base: ShapeCustomization = { threadClearance: 0.2, height: 24, ...custom };
  const rodShape = before ? saved1214(make({ ...base, threadRole: "rod" })) : make({ ...base, threadRole: "rod" });
  const nutShape = before ? saved1214(make({ ...base, threadRole: "nut" })) : make({ ...base, threadRole: "nut" });
  const rod = solid(rodShape);
  const nut = solid(nutShape);
  const st = threadSettings(rodShape);
  const lead = st.pitch * st.starts;
  const cols = st.quality;
  const sense = st.hand === "left" ? -1 : 1;
  let maxOverlap = 0;
  let minGap = Infinity;
  for (let step = 0; step < 6; step += 1) {
    const turn = (step / 6) * (360 / cols);
    const moved = rod.rotate([0, sense * turn, 0]).translate([0, (lead * turn) / 360, 0]);
    const inter = moved.intersect(nut);
    const ov = inter.volume();
    inter.delete();
    if (ov > maxOverlap) maxOverlap = ov;
    const gap = ov > 1e-9 ? 0 : moved.minGap(nut, 0.2);
    if (gap < minGap) minGap = gap;
    moved.delete();
  }
  rod.delete();
  nut.delete();
  return { maxOverlap, minGap };
}

describe("GP35-RA: per-profile large-thread column thresholds", () => {
  it("switches to 96 columns at each profile's measured diameter, identical for rod, screw, nut and bore", () => {
    const thresholds: Array<[string, ShapeCustomization, number]> = [
      ["v", { threadProfile: "v" }, 60],
      ["whitworth", { threadProfile: "whitworth" }, 60],
      ["trapezoidal", { threadProfile: "trapezoidal" }, 40],
      ["round", { threadProfile: "round" }, 70],
      ["custom 60 deg", { threadProfile: "custom", threadFlankAngle: 60 }, 60],
      ["custom 45 deg", { threadProfile: "custom", threadFlankAngle: 45 }, 60],
      ["custom 30 deg", { threadProfile: "custom", threadFlankAngle: 30 }, 40],
      ["custom 20 deg", { threadProfile: "custom", threadFlankAngle: 20 }, 30],
      ["custom 10 deg", { threadProfile: "custom", threadFlankAngle: 10 }, 30],
    ];
    for (const [label, custom, start] of thresholds) {
      for (const threadRole of ["rod", "screw", "nut", "bore"] as const) {
        expect(make({ ...custom, threadRole, threadDiameter: start - 0.1 }).threadQuality, `${label} ${threadRole} below`).toBe(48);
        expect(make({ ...custom, threadRole, threadDiameter: start }).threadQuality, `${label} ${threadRole} at`).toBe(96);
      }
    }
    // Bottle neck presets: PCO 1881 (27.4 mm, custom 30 deg) stays 48; S60x6 IBC (60 mm, custom 30 deg) gets 96.
    expect(make({ threadDiameter: 27.4, threadPitch: 2.7, threadProfile: "custom", threadDepth: 1.6, threadFlankAngle: 30 }).threadQuality).toBe(48);
    expect(make({ threadDiameter: 60, threadPitch: 6, threadProfile: "custom", threadDepth: 3, threadFlankAngle: 30 }).threadQuality).toBe(96);
  });

  it("keeps trapezoidal threads at 40..58 mm free at play 0.2 (including unchamfered P=6)", () => {
    const trap58NoChamfer = rodNutPlay({ threadProfile: "trapezoidal", threadDiameter: 58, threadPitch: 6, threadChamfer: 0, threadChamferBottom: 0 });
    expect(trap58NoChamfer.maxOverlap).toBe(0);
    expect(trap58NoChamfer.minGap).toBeGreaterThan(0.015);
    // Saved 48-column thread at the same size still touches.
    expect(rodNutPlay({ threadProfile: "trapezoidal", threadDiameter: 58, threadPitch: 6, threadChamfer: 0, threadChamferBottom: 0 }, true).maxOverlap).toBeGreaterThan(1e-4);

    const tr40 = rodNutPlay({ threadProfile: "trapezoidal", threadDiameter: 40, threadPitch: 7 });
    expect(tr40.maxOverlap).toBe(0);
    expect(tr40.minGap).toBeGreaterThan(0.018);

    const tr58 = rodNutPlay({ threadProfile: "trapezoidal", threadDiameter: 58, threadPitch: 6 });
    expect(tr58.maxOverlap).toBe(0);
    expect(tr58.minGap).toBeGreaterThan(0.018);
  }, 30_000);

  it("updates quality on profile or flank-angle changes for auto threads only, preserving old and chosen threads across mutations", async () => {
    const autoV50 = make({ threadDiameter: 50, threadPitch: 3, threadProfile: "v" });
    expect(autoV50).toMatchObject({ threadQuality: 48, threadQualityAuto: true });

    // Changing profile to trapezoidal at 50 mm raises quality to 96; back to v returns to 48.
    const autoTrap50 = canonicalizeShape({ ...autoV50, threadProfile: "trapezoidal" });
    expect(autoTrap50).toMatchObject({ threadQuality: 96, threadQualityAuto: true });
    expect(canonicalizeShape({ ...autoTrap50, threadProfile: "v" })).toMatchObject({ threadQuality: 48, threadQualityAuto: true });

    // Custom flank angle below 45 raises 50 mm to 96; <= 20 raises 32 mm to 96.
    const autoCustom32 = make({ threadDiameter: 32, threadPitch: 3, threadProfile: "custom", threadFlankAngle: 60 });
    expect(autoCustom32.threadQuality).toBe(48);
    expect(canonicalizeShape({ ...autoCustom32, threadFlankAngle: 20 }).threadQuality).toBe(96);

    // Save as default: chosen 48 on trapezoidal 50 mm is kept; auto 96 is omitted so new threads keep following.
    const chosenTrap50 = make({ threadDiameter: 50, threadPitch: 3, threadProfile: "trapezoidal", threadQuality: 48 });
    expect(shapeDefaultsFromShape(chosenTrap50)?.threadQuality).toBe(48);
    expect(shapeDefaultsFromShape(autoTrap50)?.threadQuality).toBeUndefined();

    // Old 1.214.0 thread stays at 48 across profile change, copy/paste, duplicate, stretch, recut, and .lyl / My Shapes roundtrip.
    const oldV50 = saved1214(autoV50);
    const oldTrap50 = canonicalizeShape({ ...oldV50, threadProfile: "trapezoidal" });
    expect(oldTrap50.threadQuality).toBe(48);
    expect(oldTrap50.threadQualityAuto).toBeUndefined();
    expect(clipboardShape(oldTrap50)?.threadQualityAuto).toBeUndefined();
    expect(cloneWorkplaneShapesWithFreshIds([oldTrap50], "copy")[0].threadQualityAuto).toBeUndefined();
    expect(groupedThreadAtStretch(oldTrap50, [2, 1, 2]).threadQuality).toBe(48);
    expect(groupedThreadAtStretch(autoV50, [1.5, 1, 1.5]).threadQuality).toBe(96);
    const group: WorkplaneShape = {
      id: "g-old",
      name: "Group",
      kind: "group",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: oldTrap50.width * 2,
      depth: (oldTrap50.depth ?? oldTrap50.width) * 2,
      size: oldTrap50.width * 2,
      height: oldTrap50.height,
      groupedShapes: [oldTrap50],
    };
    const recut = threadRecutParts(group)[0];
    expect(recut.threadQuality).toBe(48);
    expect(recut.threadQualityAuto).toBeUndefined();

    const roundtripShapes = [{ ...oldTrap50, id: "old-trap-50" }, { ...autoTrap50, id: "auto-trap-50" }, { ...chosenTrap50, id: "chosen-trap-50" }];
    const exported = await exportLylProject({
      projectId: "audit-gp35r-A-thread",
      projectName: "Audit",
      createdAt: 1,
      modifiedAt: 2,
      shapes: roundtripShapes,
      history: [editorHistoryEntry(roundtripShapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const imported = await importLylProject(exported);
    expect(imported.shapes[0]).toMatchObject({ threadQuality: 48 });
    expect(imported.shapes[0].threadQualityAuto).toBeUndefined();
    expect(imported.shapes[1]).toMatchObject({ threadQuality: 96, threadQualityAuto: true });
    expect(imported.shapes[2]).toMatchObject({ threadQuality: 48, threadQualityAuto: false });
  });

  describe("ShapeInspector profile switch", () => {
    let root: Root | null = null;
    let host: HTMLElement | null = null;
    let latest: WorkplaneShape;

    afterEach(() => {
      act(() => root?.unmount());
      host?.remove();
      root = null;
      host = null;
    });

    it("updates auto quality when switching profile in the inspector, and leaves saved threads at 48", () => {
      const renderPanel = (start: WorkplaneShape) => {
        function Panel() {
          const [shape, setShape] = useState(start);
          latest = shape;
          return createElement(ShapeInspector, {
            shape,
            snap: 1,
            snapOpen: false,
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            proportionLock: false,
            onProportionLockChange: vi.fn(),
            onUpdate: (patch: Partial<WorkplaneShape>, options?: ShapeInspectorUpdateOptions) =>
              setShape((now) => canonicalizeShape({ ...now, ...patchFromInspector(now, patch, options, false, null) } as WorkplaneShape)),
            onSnapChange: vi.fn(),
            onSnapOpenChange: vi.fn(),
          });
        }
        host = document.createElement("div");
        document.body.appendChild(host);
        root = createRoot(host);
        act(() => root!.render(createElement(Panel)));
      };

      const pickProfile = (profile: string) => {
        const select = Array.from(host!.querySelectorAll<HTMLSelectElement>("select")).find((el) =>
          Array.from(el.options).some((opt) => opt.value === "trapezoidal"),
        )!;
        act(() => {
          Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, profile);
          select.dispatchEvent(new Event("change", { bubbles: true }));
        });
      };

      renderPanel(make({ threadDiameter: 50, threadPitch: 3, threadProfile: "v" }));
      expect(latest.threadQuality).toBe(48);
      pickProfile("trapezoidal");
      expect(latest).toMatchObject({ threadProfile: "trapezoidal", threadQuality: 96, threadQualityAuto: true });
      pickProfile("round");
      expect(latest).toMatchObject({ threadProfile: "round", threadQuality: 48, threadQualityAuto: true });

      // Saved 1.214.0 thread keeps 48 when switching profile in the inspector.
      act(() => root?.unmount());
      host?.remove();
      renderPanel(saved1214(make({ threadDiameter: 50, threadPitch: 3, threadProfile: "v" })));
      pickProfile("trapezoidal");
      expect(latest.threadProfile).toBe("trapezoidal");
      expect(latest.threadQuality).toBe(48);
      expect(latest.threadQualityAuto).toBeUndefined();
    });
  });
});
