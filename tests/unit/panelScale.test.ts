import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type { ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import {
  DEFAULT_PANEL_SCALE_HEIGHT,
  DEFAULT_PANEL_SCALE_SHAFT_DIAMETER,
  DEFAULT_PANEL_SCALE_SLOT_WIDTH,
  PANEL_SCALE_SLOT_CLEARANCE,
  formatPanelScaleValue,
  panelScaleLayout,
  panelScaleSettings,
  panelScaleWords,
  validatePanelScaleMcpParams,
  type PanelScaleFields,
  type PanelScaleTick,
} from "@/lib/panelScale";
import { panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { createPanelScaleGeometry, panelScaleTriangles } from "@/lib/panelScaleGeometry";
import { panelScaleCompanionHole, panelScaleSettingsPatch, panelScaleUpdatePatch } from "@/lib/panelScaleEdit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { transformMesh } from "@/lib/editorMeshCore";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { localizedError } from "@/lib/userErrors";
import { MESSAGES_EN } from "@/lib/messages.en";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

function makeScale(fields: PanelScaleFields = {}, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "panelScale")!;
  const base = makeShapeFromAsset(asset);
  const layout = panelScaleResolvedLayout({ ...base, ...fields }, extra.height ?? base.height);
  return {
    ...base,
    ...fields,
    width: layout.width,
    depth: layout.depth,
    height: layout.height,
    size: Math.max(layout.width, layout.depth),
    ...extra,
  } as WorkplaneShape;
}

/** Separating-axis overlap check for two convex 2D quads (returns true if they touch or overlap). */
function quadsOverlap(a: PanelScaleTick["corners"], b: PanelScaleTick["corners"], margin = 1e-4): boolean {
  const polys = [a, b];
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i += 1) {
      const p0 = poly[i];
      const p1 = poly[(i + 1) % poly.length];
      const nx = -(p1.z - p0.z);
      const nz = p1.x - p0.x;
      const len = Math.hypot(nx, nz);
      if (len < 1e-12) continue;
      const ux = nx / len;
      const uz = nz / len;
      let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
      for (const p of a) {
        const d = p.x * ux + p.z * uz;
        aMin = Math.min(aMin, d);
        aMax = Math.max(aMax, d);
      }
      for (const p of b) {
        const d = p.x * ux + p.z * uz;
        bMin = Math.min(bMin, d);
        bMax = Math.max(bMax, d);
      }
      if (aMax + margin <= bMin || bMax + margin <= aMin) return false;
    }
  }
  return true;
}

/** Builds a Manifold body from non-indexed triangle floats to verify closed manifoldness. */
function checkManifold(triangles: Float32Array) {
  const vertMap = new Map<string, number>();
  const verts: number[] = [];
  const indices: number[] = [];
  const q = (v: number) => Math.round(v * 1e5);
  for (let i = 0; i < triangles.length; i += 3) {
    const x = triangles[i], y = triangles[i + 1], z = triangles[i + 2];
    const key = `${q(x)},${q(y)},${q(z)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = verts.length / 3;
      vertMap.set(key, idx);
      verts.push(x, y, z);
    }
    indices.push(idx);
  }
  const mesh = new runtime.Mesh({
    numProp: 3,
    vertProperties: Float32Array.from(verts),
    triVerts: Uint32Array.from(indices),
  });
  const body = runtime.Manifold.ofMesh(mesh);
  try {
    expect(body.status()).toBe("NoError");
    expect(body.isEmpty()).toBe(false);
    expect(body.volume()).toBeGreaterThan(0);
  } finally {
    body.delete();
  }
}

describe("panelScale settings and layout (Discussion #2731)", () => {
  it("normalizes defaults, signed ranges, and limits", () => {
    const def = panelScaleSettings({});
    expect(def.panelScaleType).toBe("dial");
    expect(def.panelScaleDiameter).toBe(24);
    expect(def.panelScaleAngle).toBe(270);
    expect(def.panelScaleLength).toBe(60);
    expect(def.panelScaleFrom).toBe(0);
    expect(def.panelScaleTo).toBe(10);
    expect(def.panelScaleSteps).toBe(10);
    expect(def.panelScaleMinor).toBe(1);
    expect(def.panelScaleNumbers).toBe("outside");
    expect(def.panelScaleArc).toBe(false);

    const custom = panelScaleSettings({
      panelScaleFrom: -20,
      panelScaleTo: 3,
      panelScaleSteps: 11.4,
      panelScaleAngle: 999,
      panelScaleDiameter: 1,
    });
    expect(custom.panelScaleFrom).toBe(-20);
    expect(custom.panelScaleTo).toBe(3);
    expect(custom.panelScaleSteps).toBe(11);
    expect(custom.panelScaleAngle).toBe(360);
    expect(custom.panelScaleDiameter).toBe(6);

    expect(formatPanelScaleValue(-0)).toBe("0");
    expect(formatPanelScaleValue(-20)).toBe("-20");
    expect(formatPanelScaleValue(11)).toBe("11");
    expect(formatPanelScaleValue(2.5)).toBe("2.5");
  });

  it("builds default 270 deg dial (0..10), 0..11 dial, and negative -20..3 dial without overlaps", () => {
    const def = panelScaleResolvedLayout({});
    expect(def.ticks.filter((t) => t.major)).toHaveLength(11);
    expect(def.ticks.filter((t) => !t.major)).toHaveLength(10);
    expect(def.labels.map((l) => l.text)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(def.height).toBeCloseTo(DEFAULT_PANEL_SCALE_HEIGHT, 6);
    expect(def.warnings).toEqual([]);

    const eleven = panelScaleResolvedLayout({ panelScaleFrom: 0, panelScaleTo: 11, panelScaleSteps: 11 });
    expect(eleven.labels.map((l) => l.text)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"]);

    const neg = panelScaleResolvedLayout({ panelScaleFrom: -20, panelScaleTo: 3, panelScaleSteps: 5 });
    expect(neg.labels[0].text).toBe("-20");
    expect(neg.labels.at(-1)!.text).toBe("3");
  });

  it("resolves 360 deg dial cleanly without duplicate start/end tick or label", () => {
    const full = panelScaleResolvedLayout({ panelScaleAngle: 360, panelScaleSteps: 10, panelScaleMinor: 1, panelScaleArc: true });
    expect(full.ticks.filter((t) => t.major)).toHaveLength(10);
    expect(full.ticks.filter((t) => !t.major)).toHaveLength(10);
    expect(full.labels.map((l) => l.text)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);
    expect(full.arc?.fullCircle).toBe(true);

    // Without arc, no two ticks overlap even on a full 360 deg circle.
    const fullNoArc = panelScaleResolvedLayout({ panelScaleAngle: 360, panelScaleSteps: 10, panelScaleMinor: 1, panelScaleArc: false });
    for (let i = 0; i < fullNoArc.ticks.length; i += 1) {
      for (let j = i + 1; j < fullNoArc.ticks.length; j += 1) {
        expect(quadsOverlap(fullNoArc.ticks[i].corners, fullNoArc.ticks[j].corners)).toBe(false);
      }
    }
  });

  it("prevents tick/tick, label/tick, and label/label overlaps even under extreme crowding", () => {
    const extremeCases: PanelScaleFields[] = [
      { panelScaleType: "dial", panelScaleDiameter: 8, panelScaleAngle: 60, panelScaleSteps: 40, panelScaleMinor: 5, panelScaleTickWidth: 3, panelScaleTextSize: 12 },
      { panelScaleType: "dial", panelScaleDiameter: 12, panelScaleAngle: 360, panelScaleSteps: 24, panelScaleMinor: 3, panelScaleTextSize: 8 },
      { panelScaleType: "linear", panelScaleLength: 20, panelScaleSteps: 30, panelScaleMinor: 4, panelScaleTickWidth: 2.5, panelScaleTextSize: 8, panelScaleNumbers: "left" },
      { panelScaleType: "linear", panelScaleLength: 60, panelScaleFrom: -20, panelScaleTo: 3, panelScaleSteps: 10, panelScaleNumbers: "right" },
    ];
    for (const fields of extremeCases) {
      const layout = panelScaleResolvedLayout(fields);
      // 1. No two ticks overlap
      for (let i = 0; i < layout.ticks.length; i += 1) {
        for (let j = i + 1; j < layout.ticks.length; j += 1) {
          expect(quadsOverlap(layout.ticks[i].corners, layout.ticks[j].corners), JSON.stringify(fields)).toBe(false);
        }
      }
      // 2. No label box overlaps any tick
      for (const label of layout.labels) {
        const lQuad: PanelScaleTick["corners"] = [
          { x: label.cx - label.width / 2, z: label.cz - label.height / 2 },
          { x: label.cx + label.width / 2, z: label.cz - label.height / 2 },
          { x: label.cx + label.width / 2, z: label.cz + label.height / 2 },
          { x: label.cx - label.width / 2, z: label.cz + label.height / 2 },
        ];
        for (const tick of layout.ticks) {
          expect(quadsOverlap(lQuad, tick.corners), JSON.stringify(fields)).toBe(false);
        }
      }
      // 3. No two labels overlap
      for (let i = 0; i < layout.labels.length; i += 1) {
        for (let j = i + 1; j < layout.labels.length; j += 1) {
          const a = layout.labels[i], b = layout.labels[j];
          const clear =
            a.cx + a.width / 2 <= b.cx - b.width / 2 ||
            b.cx + b.width / 2 <= a.cx - a.width / 2 ||
            a.cz + a.height / 2 <= b.cz - b.height / 2 ||
            b.cz + b.height / 2 <= a.cz - a.height / 2;
          expect(clear, JSON.stringify(fields)).toBe(true);
        }
      }
    }
  });

  it("produces closed manifold meshes for dial, dial+arc, 360 deg dial+arc, and linear scales", () => {
    const cases: PanelScaleFields[] = [
      { panelScaleType: "dial", panelScaleArc: false },
      { panelScaleType: "dial", panelScaleArc: true },
      { panelScaleType: "dial", panelScaleAngle: 360, panelScaleArc: true },
      { panelScaleType: "dial", panelScaleNumbers: "none", panelScaleArc: true },
      { panelScaleType: "linear", panelScaleNumbers: "left" },
      { panelScaleType: "linear", panelScaleNumbers: "right" },
      { panelScaleType: "linear", panelScaleNumbers: "none" },
    ];
    for (const fields of cases) {
      const tris = panelScaleTriangles(fields);
      expect(tris.length).toBeGreaterThan(0);
      checkManifold(tris);
      const geo = createPanelScaleGeometry(fields);
      expect(geo.boundingBox).not.toBeNull();
      expect(geo.boundingBox!.min.y).toBeCloseTo(0, 4);
      expect(geo.boundingBox!.max.y).toBeCloseTo(DEFAULT_PANEL_SCALE_HEIGHT, 4);
      geo.dispose();
    }
  });

  it("renders upright, unmirrored digits (e.g. '7' has its top bar at -Z, not +Z)", () => {
    const linear = panelScaleResolvedLayout({
      panelScaleType: "linear",
      panelScaleFrom: 7,
      panelScaleTo: 7,
      panelScaleSteps: 1,
      panelScaleMinor: 0,
      panelScaleNumbers: "right",
    });
    expect(linear.labels[0].text).toBe("7");
    const tris = panelScaleTriangles({
      panelScaleType: "linear",
      panelScaleFrom: 7,
      panelScaleTo: 7,
      panelScaleSteps: 1,
      panelScaleMinor: 0,
      panelScaleNumbers: "right",
    });
    // Collect vertices belonging to the top label '7' (x > 0, z near label.cz).
    const label = linear.labels[0];
    let topHalfMaxX = -Infinity;
    let botHalfMaxX = -Infinity;
    for (let i = 0; i < tris.length; i += 3) {
      const x = tris[i], z = tris[i + 2];
      if (x < label.cx - label.width / 2 - 0.1 || Math.abs(z - label.cz) > label.height / 2 + 0.1) continue;
      // Top of upright digit is smaller z (-Z); bottom is larger z (+Z).
      if (z < label.cz - label.height * 0.2) topHalfMaxX = Math.max(topHalfMaxX, x);
      if (z > label.cz + label.height * 0.2) botHalfMaxX = Math.max(botHalfMaxX, x);
    }
    // For an upright, unmirrored '7', the horizontal bar is at the top (-Z) reaching further right (+X) than the stem bottom (+Z).
    expect(topHalfMaxX).toBeGreaterThan(botHalfMaxX + 0.3);
  });

  it("keeps the dial center stationary on setting changes and spawns aligned shaft hole / slider slot", () => {
    const dial = makeScale({ panelScaleType: "dial", panelScaleAngle: 270 }, { x: 15, z: -10, elevation: 3, rotation: 35 });
    const beforeLayout = panelScaleResolvedLayout(dial, dial.height);
    const beforeCenter = transformMesh({ name: "c", vertices: [[beforeLayout.anchor.x, 0, beforeLayout.anchor.z]], faces: [] }, dial).vertices[0];

    const patch = panelScaleSettingsPatch(dial, { panelScaleNumbers: "none", panelScaleAngle: 180 });
    const updated = { ...dial, ...patch } as WorkplaneShape;
    const afterLayout = panelScaleResolvedLayout(updated, updated.height);
    const afterCenter = transformMesh({ name: "c", vertices: [[afterLayout.anchor.x, 0, afterLayout.anchor.z]], faces: [] }, updated).vertices[0];
    expect(afterCenter[0]).toBeCloseTo(beforeCenter[0], 4);
    expect(afterCenter[1]).toBeCloseTo(beforeCenter[1], 4);
    expect(afterCenter[2]).toBeCloseTo(beforeCenter[2], 4);

    // Shaft hole lands dead center at the dial's circle center.
    const hole = panelScaleCompanionHole(dial)!;
    expect(hole.kind).toBe("cylinder");
    expect(hole.hole).toBe(true);
    expect(hole.width).toBeCloseTo(DEFAULT_PANEL_SCALE_SHAFT_DIAMETER, 4);
    expect(hole.depth).toBeCloseTo(DEFAULT_PANEL_SCALE_SHAFT_DIAMETER, 4);
    expect(hole.x).toBeCloseTo(beforeCenter[0], 4);
    expect(hole.z).toBeCloseTo(beforeCenter[2], 4);
    expect(hole.rotation).toBe(35);

    // Linear slider slot matches scale length and sits clear beside ticks on the side opposite the numbers.
    const linear = makeScale({ panelScaleType: "linear", panelScaleLength: 60, panelScaleNumbers: "left" }, { x: 0, z: 0, elevation: 2 });
    const slot = panelScaleCompanionHole(linear)!;
    expect(slot.kind).toBe("slot");
    expect(slot.hole).toBe(true);
    expect(slot.width).toBeCloseTo(DEFAULT_PANEL_SCALE_SLOT_WIDTH, 4);
    expect(slot.depth).toBeCloseTo(60, 4);
    const linLayout = panelScaleResolvedLayout(linear, linear.height);
    expect(slot.x).toBeCloseTo(linLayout.anchor.x + PANEL_SCALE_SLOT_CLEARANCE + DEFAULT_PANEL_SCALE_SLOT_WIDTH / 2, 4);
    expect(slot.z).toBeCloseTo(0, 4);

    // Update patch keeps explicit size when requested via MCP.
    const explicit = panelScaleUpdatePatch(dial, { panelScaleSteps: 8, width: 50 });
    expect(explicit.width).toBe(50);
  });

  it("round-trips through lylProject (including negative values), equality check, and workspace customizations", async () => {
    const scale = makeScale({
      panelScaleType: "dial",
      panelScaleFrom: -20,
      panelScaleTo: 3,
      panelScaleSteps: 11,
      panelScaleArc: true,
    });
    const other = { ...scale, panelScaleArc: false };
    expect(workplaneShapesEqual(scale, scale)).toBe(true);
    expect(workplaneShapesEqual(scale, other)).toBe(false);

    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p",
      projectName: "Panel scale test",
      createdAt: 1,
      modifiedAt: 2,
      shapes,
      history: [editorHistoryEntry(shapes, [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const unpacked = await importLylProject(await pack([scale]));
    expect(unpacked.shapes).toHaveLength(1);
    expect(unpacked.shapes[0].kind).toBe("panelScale");
    expect(unpacked.shapes[0].panelScaleFrom).toBe(-20);
    expect(unpacked.shapes[0].panelScaleTo).toBe(3);
    expect(unpacked.shapes[0].panelScaleArc).toBe(true);
    await expect(pack([{ ...scale, panelScaleDiameter: -1 }]).then(importLylProject)).rejects.toThrow(/panelScaleDiameter/);
    await expect(pack([{ ...scale, panelScaleType: "radial" as never }]).then(importLylProject)).rejects.toThrow(/panelScaleType/);

    const custom = normalizeShapeCustomizations({
      panelScale: { panelScaleType: "linear", panelScaleFrom: -20, panelScaleTo: 3, panelScaleArc: true, panelScaleAngle: 999 },
    }, {});
    expect(custom.panelScale?.panelScaleType).toBe("linear");
    expect(custom.panelScale?.panelScaleFrom).toBe(-20);
    expect(custom.panelScale?.panelScaleAngle).toBe(360);
    expect(custom.panelScale?.panelScaleArc).toBe(true);

    // Fallback fontless layout still returns valid positive size.
    const fontless = panelScaleLayout({ panelScaleType: "dial", panelScaleFrom: 0, panelScaleTo: 11, panelScaleSteps: 11 });
    expect(fontless.width).toBeGreaterThan(24);
    expect(fontless.depth).toBeGreaterThan(20);

    // Localized error mapping for exact body failures.
    expect(localizedError("The panel scale is not a valid solid")).toBe(MESSAGES_EN["error.solidNotValid"]);
  });
});

/** Clockwise angle from 12 o'clock of a point round the dial's centre, in degrees. */
const clock = (layout: ReturnType<typeof panelScaleLayout>, point: { x: number; z: number }) => {
  const degrees = (Math.atan2(point.x - layout.anchor.x, -(point.z - layout.anchor.z)) * 180) / Math.PI;
  return Math.round(((degrees + 360) % 360) * 1000) / 1000;
};
const tickAngles = (layout: ReturnType<typeof panelScaleLayout>) => layout.ticks.filter((tick) => tick.major).map((tick) => clock(layout, {
  x: tick.corners.reduce((sum, corner) => sum + corner.x, 0) / 4,
  z: tick.corners.reduce((sum, corner) => sum + corner.z, 0) / 4,
}));

describe("panelScale words and turned arc (drucktipps3d forum 51257)", () => {
  const input = { panelScaleLabels: "AUX, CD, Radio, WWW", panelScaleMinor: 0 } as const;

  it("reads words between commas of any script, keeps empty places and drops the comma being typed", () => {
    expect(panelScaleWords("")).toEqual([]);
    expect(panelScaleWords(" , ,")).toEqual([]);
    expect(panelScaleWords("AUX, CD ,Radio  FM,")).toEqual(["AUX", "CD", "Radio FM"]);
    expect(panelScaleWords("AUX,,CD")).toEqual(["AUX", "", "CD"]);
    expect(panelScaleWords("一、二，三；四")).toEqual(["一", "二", "三", "四"]);
    expect(panelScaleWords(Array.from({ length: 90 }, () => "a").join(","))).toHaveLength(60);
  });

  it("gives each word its own major tick, on the dial, the ring and the slider", () => {
    const dial = panelScaleResolvedLayout(input);
    expect(dial.labels.map((label) => label.text)).toEqual(["AUX", "CD", "Radio", "WWW"]);
    expect(tickAngles(dial)).toEqual([225, 315, 45, 135]);
    dial.labels.forEach((label, index) => {
      const difference = Math.abs(clock(dial, { x: label.cx, z: label.cz }) - tickAngles(dial)[index]);
      expect(Math.min(difference, 360 - difference)).toBeLessThan(0.01);
    });
    // All the way round, and with next to no gap, the last word keeps a tick of its own.
    for (const angle of [358, 360]) {
      const ring = panelScaleResolvedLayout({ ...input, panelScaleAngle: angle });
      expect(ring.labels.map((label) => label.text), `${angle}`).toEqual(["AUX", "CD", "Radio", "WWW"]);
      expect(ring.ticks, `${angle}`).toHaveLength(4);
      expect(ring.warnings, `${angle}`).toEqual([]);
    }
    const linear = panelScaleResolvedLayout({ ...input, panelScaleType: "linear" });
    expect(linear.labels.map((label) => label.text)).toEqual(["AUX", "CD", "Radio", "WWW"]);
    expect(linear.ticks).toHaveLength(4);
    // A hidden label leaves its ticks, an empty place is a tick without a word, one word has a tick at each end.
    expect(panelScaleResolvedLayout({ ...input, panelScaleNumbers: "none" }).ticks).toHaveLength(4);
    const gap = panelScaleResolvedLayout({ panelScaleLabels: "Off,,Max", panelScaleMinor: 0 });
    expect([gap.ticks.length, gap.labels.length]).toEqual([3, 2]);
    expect(panelScaleResolvedLayout({ panelScaleLabels: "On", panelScaleMinor: 0 }).ticks).toHaveLength(2);
  });

  it("runs from 9 to 6 o'clock with 45 degrees, labels upright, centre and shaft hole in place", () => {
    const layout = panelScaleResolvedLayout({ ...input, panelScaleRotation: 45, panelScaleArc: true });
    expect(tickAngles(layout)).toEqual([270, 0, 90, 180]);
    const scale = makeScale(input, { x: 12, z: -7, rotation: 30 });
    const centre = panelScaleCompanionHole(scale)!;
    const turned = { ...scale, ...panelScaleSettingsPatch(scale, { panelScaleRotation: 45 }) } as WorkplaneShape;
    const after = panelScaleCompanionHole(turned)!;
    expect(after.x).toBeCloseTo(centre.x, 6);
    expect(after.z).toBeCloseTo(centre.z, 6);
    expect(turned.rotation).toBe(30);
  });

  it("leaves a scale without the new settings exactly as it was", () => {
    const before = panelScaleResolvedLayout({ panelScaleArc: true });
    const after = panelScaleResolvedLayout({ panelScaleArc: true, panelScaleRotation: 0, panelScaleLabels: "" });
    expect(after).toEqual(before);
    expect(before.labels).toHaveLength(11);
  });

  it("drops only the words that do not fit and says so", () => {
    const layout = panelScaleResolvedLayout({ panelScaleLabels: "Phono, Tuner, Cassette, Television, Streaming, Computer, Aux", panelScaleAngle: 60, panelScaleMinor: 0 });
    expect(layout.warnings).toContain("labelsThinned");
    expect(layout.ticks).toHaveLength(7);
    expect(layout.labels.length).toBeGreaterThan(1);
    expect(layout.labels[0].text).toBe("Phono");
  });

  it("keeps the last word at the last tick when ticks are left out for want of room", () => {
    const many = (count: number) => Array.from({ length: count }, (_, i) => `W${i}`).join(",");
    const dial = panelScaleResolvedLayout({ panelScaleLabels: "A,,,,,F,,,,,K", panelScaleDiameter: 6, panelScaleAngle: 30, panelScaleTickLength: 20, panelScaleTextSize: 2, panelScaleMinor: 0 });
    expect(tickAngles(dial)).toEqual([345, 0, 15]);
    expect(dial.labels.map((label) => label.text)).toEqual(["A", "F", "K"]);
    const linear = panelScaleResolvedLayout({ panelScaleLabels: many(26), panelScaleType: "linear", panelScaleLength: 10, panelScaleTextSize: 1, panelScaleMinor: 0 });
    expect(linear.warnings).toContain("crowdedTicks");
    // The top tick is the last one; its word, when it finds room, is the last word.
    const top = Math.min(...linear.ticks.map((tick) => (tick.corners[0].z + tick.corners[2].z) / 2));
    const atTop = linear.labels.find((label) => Math.abs(label.cz - top) < 0.01);
    if (atTop) expect(atTop.text).toBe("W25");
    // Nothing but empty places in the first sixty is a scale of numbers.
    expect(panelScaleWords(",".repeat(60) + "AUX")).toEqual([]);
  });

  it("builds closed meshes from words, also with letters set close and a turned arc", () => {
    for (const fields of [
      { ...input, panelScaleRotation: 45, panelScaleArc: true },
      { panelScaleLabels: "AVATAR, LTY, Größe, ff", panelScaleRotation: -90 },
      { ...input, panelScaleType: "linear" as const, panelScaleNumbers: "right" as const },
    ]) checkManifold(panelScaleTriangles({ ...fields, height: 0.6 }));
  });

  it("keeps words and turn in a design, the shape defaults and the AI bridge's checks", async () => {
    const scale = makeScale({ ...input, panelScaleRotation: 45 });
    expect(workplaneShapesEqual(scale, { ...scale, panelScaleLabels: "AUX" })).toBe(false);
    expect(workplaneShapesEqual(scale, { ...scale, panelScaleRotation: 0 })).toBe(false);
    const pack = (shape: WorkplaneShape) => exportLylProject({
      projectId: "p", projectName: "Words", createdAt: 1, modifiedAt: 2, shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const [read] = (await importLylProject(await pack({ ...scale, panelScaleRotation: -45 }))).shapes;
    expect(read.panelScaleLabels).toBe(input.panelScaleLabels);
    expect(read.panelScaleRotation).toBe(-45);
    await expect(pack({ ...scale, panelScaleLabels: 5 as never }).then(importLylProject)).rejects.toThrow(/panelScaleLabels/);
    const custom = normalizeShapeCustomizations({ panelScale: { panelScaleLabels: "A\nB", panelScaleRotation: 500 } }, {});
    expect(custom.panelScale?.panelScaleLabels).toBe("A B");
    expect(custom.panelScale?.panelScaleRotation).toBe(180);
    expect(() => validatePanelScaleMcpParams({ panelScaleLabels: "AUX, CD", panelScaleRotation: 45 })).not.toThrow();
    expect(() => validatePanelScaleMcpParams({ panelScaleLabels: 3 })).toThrow(/panelScaleLabels/);
    expect(() => validatePanelScaleMcpParams({ panelScaleLabels: "x".repeat(251) })).toThrow(/250/);
    expect(() => validatePanelScaleMcpParams({ panelScaleRotation: 200 })).toThrow(/panelScaleRotation/);
  });
});
