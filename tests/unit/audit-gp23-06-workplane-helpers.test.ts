// @vitest-environment jsdom
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { showAxisLockLine } from "@/components/workplane/axisLockLine";
import { syncCylinderWrapPreviewOverlay } from "@/components/workplane/CylinderWrapPreviewOverlay";
import { findingKindName, findingLine, findingPlaceText, findingRemedy, findingValueText } from "@/components/workplane/findingText";
import { formatHistoryStateTime, historyStateNameSuffix, requestHistoryStepList, STEP_LIST_STORAGE_KEY } from "@/components/workplane/historyViewNames";
import { syncPointMarks } from "@/components/workplane/viewportPointMarks";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { Finding, FindingKind } from "@/lib/findings";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function makeState(width = 800, height = 600): ThreeState {
  return {
    scene: new THREE.Scene(),
    renderer: {
      domElement: { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) },
      getSize: (v: THREE.Vector2) => v.set(width, height),
    },
    needsRender: false,
  } as unknown as ThreeState;
}

describe("audit gp23-06: historyViewNames", () => {
  it("returns null for out-of-range finite timestamps instead of Invalid Date / NaN", () => {
    expect(formatHistoryStateTime(undefined, "en")).toBeNull();
    expect(formatHistoryStateTime(Number.NaN, "en")).toBeNull();
    expect(formatHistoryStateTime(Number.POSITIVE_INFINITY, "en")).toBeNull();
    expect(formatHistoryStateTime(1e20, "en")).toBeNull();
    expect(formatHistoryStateTime(-1e20, "de")).toBeNull();

    expect(historyStateNameSuffix(undefined)).toBeNull();
    expect(historyStateNameSuffix(Number.NaN)).toBeNull();
    expect(historyStateNameSuffix(1e20)).toBeNull();
    expect(historyStateNameSuffix(-1e20)).toBeNull();

    // Valid timestamps still format cleanly and invalid locales fall back cleanly.
    const valid = Date.UTC(2026, 5, 15, 12, 30);
    const formatted = formatHistoryStateTime(valid, "en");
    expect(formatted).toBeTruthy();
    expect(formatted).not.toContain("Invalid Date");
    expect(formatHistoryStateTime(valid, "not-a-valid-locale-!!!")).toBeTruthy();
    const suffix = historyStateNameSuffix(valid);
    expect(suffix).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}\.\d{2}$/);
  });

  it("requestHistoryStepList stores the flag and swallows storage errors", () => {
    requestHistoryStepList();
    expect(window.localStorage.getItem(STEP_LIST_STORAGE_KEY)).toBe("true");

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => requestHistoryStepList()).not.toThrow();
  });
});

describe("audit gp23-06: findingText", () => {
  const baseFinding: Finding = {
    id: "f1",
    kind: "overhang",
    level: "problem",
    layerFrom: 10,
    layerTo: 15,
    zFrom: 2,
    zTo: 3,
    areaMm2: 140,
    value: 62,
    unit: "deg",
    point: [0, 2, 0],
    box: { min: [0, 2, 0], max: [10, 3, 10] },
    partIds: ["p1"],
    partName: "Box",
  };
  const mm = { units: "Metric (Default)" as const, scale: "1:1 (millimeters)" };
  const inches = { units: "Imperial" as const, scale: "1:1 (inches)" };

  it("formats adhesion value from areaMm2 even when finding.value is omitted, and guards non-finite areaMm2", () => {
    const adhesionNoValue: Finding = { ...baseFinding, kind: "adhesion", areaMm2: 12.5, value: undefined };
    const text = findingValueText(adhesionNoValue, mm);
    expect(text).toContain("12.5 mm²");
    expect(findingLine(adhesionNoValue, mm)).toContain("12.5 mm²");

    const adhesionBadArea: Finding = { ...baseFinding, kind: "adhesion", areaMm2: Number.NaN, value: 0.5 };
    expect(findingValueText(adhesionBadArea, mm)).toBe("");
  });

  it("produces non-empty kind names, remedies, values, places, and lines across all FindingKind values", () => {
    const allKinds: FindingKind[] = [
      "inBed", "floatsAbove", "openMesh", "tooLarge",
      "unsupported", "overhang", "bridge", "thinWall", "smallIsland", "adhesion",
      "undercut", "airTrap", "draft",
    ];
    for (const kind of allKinds) {
      const f: Finding = { ...baseFinding, kind, value: 5 };
      expect(findingKindName(f)).not.toBe(`finding.kind.${kind}`);
      expect(findingRemedy(f, mm, { wall: 0.8 })).not.toBe(`finding.remedy.${kind}`);
      expect(findingLine(f, mm, { wall: 0.8 }).length).toBeGreaterThan(0);
    }

    expect(findingValueText({ ...baseFinding, kind: "thinWall", value: 0.4 }, mm, { wall: 0.8 })).toContain("0.40 mm");
    expect(findingValueText({ ...baseFinding, kind: "bridge", value: 25.4 }, inches)).toContain("1.000 in");
    expect(findingValueText({ ...baseFinding, kind: "undercut", value: 3.4 }, mm)).toContain("3.4");
    expect(findingValueText({ ...baseFinding, kind: "undercut", value: 18.4 }, mm)).toContain("18");
    expect(findingValueText({ ...baseFinding, kind: "smallIsland", value: 1 }, mm)).toBe("");
    expect(findingValueText({ ...baseFinding, kind: "overhang", value: Number.NaN }, mm)).toBe("");

    // Single layer vs range vs no layers.
    expect(findingPlaceText({ ...baseFinding, layerFrom: 5, layerTo: 5, zFrom: 1 }, mm)).toContain("5");
    expect(findingPlaceText({ ...baseFinding, layerFrom: 5, layerTo: 8, zFrom: 1, zTo: 1.6 }, inches)).toContain("in");
    expect(findingPlaceText({ ...baseFinding, layerFrom: undefined, layerTo: undefined }, mm)).toBe("");
  });
});

describe("audit gp23-06: axisLockLine", () => {
  it("clamps zero-sized viewport resolution to at least 1x1 and makes cleanup idempotent", () => {
    const zeroState = makeState(0, 0);
    const dispose = showAxisLockLine(zeroState, "x", { x: 1, y: 2, z: 3 }, 100);
    expect(zeroState.needsRender).toBe(true);
    const line = zeroState.scene.getObjectByName("axis-lock-line") as LineSegments2 | undefined;
    expect(line).toBeDefined();
    const mat = line!.material as LineMaterial;
    expect(mat.resolution.x).toBeGreaterThanOrEqual(1);
    expect(mat.resolution.y).toBeGreaterThanOrEqual(1);

    zeroState.needsRender = false;
    dispose();
    expect(zeroState.scene.getObjectByName("axis-lock-line")).toBeUndefined();
    expect(zeroState.needsRender).toBe(true);

    // Second cleanup call is a no-op and does not re-trigger render.
    zeroState.needsRender = false;
    dispose();
    expect(zeroState.needsRender).toBe(false);
  });
});

describe("audit gp23-06: CylinderWrapPreviewOverlay", () => {
  it("skips redundant renders for repeated null or identical previews, and disposes resources on change/clear", () => {
    const state = makeState();

    // Null with no existing overlay should not schedule a render.
    syncCylinderWrapPreviewOverlay(state, null);
    expect(state.needsRender).toBe(false);

    const preview = { x: 10, z: -5, bottom: 2, height: 30, radius: 15 };
    syncCylinderWrapPreviewOverlay(state, preview);
    expect(state.needsRender).toBe(true);
    const firstGroup = state.scene.getObjectByName("CylinderWrapPreview");
    expect(firstGroup).toBeDefined();
    expect(firstGroup!.children.length).toBe(3); // wall + 2 rims
    expect(firstGroup!.position.y).toBeCloseTo(17);

    // Repeating the same values changes nothing and keeps the same group.
    state.needsRender = false;
    syncCylinderWrapPreviewOverlay(state, { ...preview });
    expect(state.needsRender).toBe(false);
    expect(state.scene.getObjectByName("CylinderWrapPreview")).toBe(firstGroup);

    // Changing dimensions disposes old geometries/materials and replaces the group.
    const disposeSpies: Array<ReturnType<typeof vi.spyOn>> = [];
    firstGroup!.traverse((child) => {
      const obj = child as THREE.Mesh;
      if (obj.geometry) disposeSpies.push(vi.spyOn(obj.geometry, "dispose"));
      if (obj.material) disposeSpies.push(vi.spyOn(obj.material as THREE.Material, "dispose"));
    });
    syncCylinderWrapPreviewOverlay(state, { ...preview, radius: 20 });
    expect(state.needsRender).toBe(true);
    expect(disposeSpies.length).toBe(6);
    disposeSpies.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));

    // Invalid (non-positive / NaN) preview removes the existing overlay.
    syncCylinderWrapPreviewOverlay(state, { ...preview, radius: 0 });
    expect(state.scene.getObjectByName("CylinderWrapPreview")).toBeUndefined();
    state.needsRender = false;
    syncCylinderWrapPreviewOverlay(state, null);
    expect(state.needsRender).toBe(false);
  });
});

describe("audit gp23-06: viewportPointMarks", () => {
  it("creates cached dot textures, deduplicates identical marks, and disposes points on clear", () => {
    const state = makeState();
    syncPointMarks(null, [{ x: 0, y: 0, z: 0, role: "hover" }]);
    syncPointMarks(state, []);
    expect(state.scene.getObjectByName("PointMarks")).toBeUndefined();
    expect(state.needsRender).toBe(false);

    const marks = [
      { x: 1, y: 2, z: 3, role: "source" as const },
      { x: 4, y: 5, z: 6, role: "target" as const },
    ];
    syncPointMarks(state, marks);
    expect(state.needsRender).toBe(true);
    const layer = state.scene.getObjectByName("PointMarks") as THREE.Group;
    expect(layer.visible).toBe(true);
    expect(layer.children.length).toBe(2);
    const firstPoints = layer.children[0] as THREE.Points;
    const mat = firstPoints.material as THREE.PointsMaterial;
    expect(mat.map?.userData.cached).toBe(true);

    // Same coordinates/roles are skipped without triggering another render.
    state.needsRender = false;
    syncPointMarks(state, marks.map((m) => ({ ...m })));
    expect(state.needsRender).toBe(false);
    expect(layer.children[0]).toBe(firstPoints);

    // Clearing disposes geometries & materials, hides the layer, and leaves cached textures intact.
    const geoDispose = vi.spyOn(firstPoints.geometry, "dispose");
    const matDispose = vi.spyOn(mat, "dispose");
    const texDispose = vi.spyOn(mat.map!, "dispose");
    syncPointMarks(state, []);
    expect(layer.visible).toBe(false);
    expect(layer.children.length).toBe(0);
    expect(geoDispose).toHaveBeenCalledTimes(1);
    expect(matDispose).toHaveBeenCalledTimes(1);
    expect(texDispose).not.toHaveBeenCalled();
  });
});
