import { beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { createEggGeometry } from "@/lib/eggGeometry";
import { EGG_HINGE_REACH } from "@/lib/eggHinge";
import { eggArcPoint, eggCeilingNote, eggLowerHollow, eggLowerOutline, eggOpenWallPatch, eggPartsPatch, eggPlainWall, eggPlan, eggUpperHollow, type EggFields } from "@/lib/eggPlan";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { checkLayersOfSolid } from "@/lib/layerCheck";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MCP_SHAPE_SETTING_KEYS, mcpPulleySizePatch } from "@/lib/mcpShapeSettings";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { overhangFigures } from "@/lib/overhangFigures";
import { DEFAULT_OVERHANG_ANGLE } from "@/lib/overhangLimits";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const fresh = (patch: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }), id: "egg", ...patch } as WorkplaneShape);
/** An egg as a design saved before the mark has it. */
const saved = (patch: Partial<WorkplaneShape> = {}) => fresh({ ...patch, eggV2: undefined });

const pack = (shapes: WorkplaneShape[]) => exportLylProject({
  projectId: "p-egg", projectName: "Egg", createdAt: 1, modifiedAt: 2, shapes,
  history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [],
  workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
});

describe("which eggs have a ceiling that prints without supports", () => {
  it("are the new ones, from the library, with saved defaults and from the AI bridge", () => {
    expect(fresh().eggV2).toBe(true);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "egg")!;
    expect(makeShapeFromAsset(asset, undefined, { eggParts: "hinge" }).eggV2).toBe(true);
    // Save as default from an old egg keeps its settings, not its body.
    const defaults = shapeDefaultsFromShape(saved({ eggParts: "click", eggWidth: 50 }));
    expect(defaults).toEqual({ eggParts: "click", eggWidth: 50 });
    expect(shapeDefaultsFromShape(fresh({ eggParts: "click" }))).toEqual({ eggParts: "click" });
    const kept = normalizeWorkspaceSettings({ shapeCustomizations: { egg: defaults } }).shapeCustomizations!.egg!;
    expect(makeShapeFromAsset(asset, undefined, kept).eggV2).toBe(true);
    expect(MCP_SHAPE_SETTING_KEYS as readonly string[]).not.toContain("eggV2");
  });

  it("are not the saved ones: copying, saving and opening leave both as they are", { timeout: 30_000 }, async () => {
    for (const [egg, mark] of [[saved({ eggParts: "screw" }), undefined], [fresh({ eggParts: "screw" }), true]] as const) {
      expect(egg.eggV2).toBe(mark);
      expect(sceneShape(egg).eggV2).toBe(mark);
      expect(cloneWorkplaneShapeTreeWithFreshIds(egg, "copy").eggV2).toBe(mark);
      const group = canonicalizeShape({ ...fresh(), id: "group", kind: "group", groupedShapes: [egg] } as unknown as WorkplaneShape);
      expect(cloneWorkplaneShapeTreeWithFreshIds(group, "copy").groupedShapes![0].eggV2).toBe(mark);
      expect((await importLylProject(await pack([egg]))).shapes[0]!.eggV2).toBe(mark);
    }
    expect(workplaneShapesEqual(saved(), fresh())).toBe(false);
    expect(canonicalizeShape({ ...saved(), eggV2: false as unknown as true }).eggV2).toBeUndefined();
    const box = makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "box")!);
    expect(canonicalizeShape({ ...box, eggV2: true }).eggV2).toBeUndefined();
  });

  it("are told apart by true alone: a file with something else there is turned down", { timeout: 30_000 }, async () => {
    const files = unzipSync(await pack([fresh()]));
    const project = JSON.parse(strFromU8(files["project.json"]!));
    project.states[0].nodes[0].definition.eggV2 = "yes";
    files["project.json"] = strToU8(JSON.stringify(project));
    await expect(importLylProject(zipSync(files))).rejects.toThrow(/eggV2/);
  });

  it("become one only where the hollow or the cells are new to an old egg", () => {
    const old = saved({ eggParts: "screw" });
    for (const parts of ["slip", "click", "hinge", "broken", "whole", "crack"] as const) expect(eggPartsPatch(old, parts)).not.toHaveProperty("eggV2");
    for (const from of ["whole", "crack"] as const) {
      expect(eggPartsPatch({ eggParts: from }, "screw").eggV2).toBe(true);
      expect(eggPartsPatch({ eggParts: from }, "broken").eggV2).toBe(true);
      expect(eggPartsPatch({ eggParts: from }, from === "whole" ? "crack" : "whole")).not.toHaveProperty("eggV2");
    }
    expect(eggOpenWallPatch(true).eggV2).toBe(true);
    expect(eggOpenWallPatch(false)).not.toHaveProperty("eggV2");
    // The same over the AI bridge; every other setting leaves the body alone.
    for (const patch of [{ eggWall: 3 }, { eggGap: 0.3 }, { eggWidth: 60 }, { height: 80 }, { eggParts: "slip" as const }, { eggOpenWall: false }, { eggPointedCeiling: false }]) {
      expect(mcpPulleySizePatch(old, patch), JSON.stringify(patch)).not.toHaveProperty("eggV2");
    }
    expect(mcpPulleySizePatch(saved({ eggParts: "whole" }), { eggParts: "hinge" }).eggV2).toBe(true);
    expect(mcpPulleySizePatch(old, { eggOpenWall: true })).toMatchObject({ eggV2: true, eggPointedCeiling: false });
    expect(mcpPulleySizePatch(old, { eggOpenWall: true, eggPointedCeiling: true })).toMatchObject({ eggV2: true, eggPointedCeiling: true });
  });

  it("take the same room as before", () => {
    for (const eggParts of ["broken", "screw", "slip", "click", "hinge"] as const) {
      const [now, before] = [fresh({ eggParts }), saved({ eggParts })];
      expect([now.width, now.depth, now.height], eggParts).toEqual([before.width, before.depth, before.height]);
      const geometry = createEggGeometry(now);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(max.x - min.x, eggParts).toBeCloseTo(now.width, 2);
      expect((max.x + min.x) / 2, eggParts).toBeCloseTo(0, 2);
      expect(min.y, eggParts).toBeCloseTo(0, 4);
      geometry.dispose();
    }
  });
});

describe("the body of a saved egg", () => {
  // A hinge's knuckles are joined to the shell with it.
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  // Taken from release 1.219.0. They must never change.
  const bodies: Array<[string, EggFields, string]> = [
    ["whole", { eggParts: "whole", eggHole: 3 }, "bf5f49ee22c50486569663a94c179b63e8394ad2"],
    ["cracked", { eggParts: "crack" }, "b9db60f85d2fc5c487b418966d23732fc844ed6f"],
    ["screwed", { eggParts: "screw" }, "d180044ac6c8db04e31d652dc93af9412ed3325a"],
    ["screwed, thick, blunt", { eggParts: "screw", eggWidth: 60, eggHeight: 85, eggWall: 4, eggBase: 0.4 }, "ae943b2610f1e50df31e8926b2e8f4bb647280b2"],
    ["slipped, string hole", { eggParts: "slip", eggGap: 0.1, eggHole: 4 }, "499505a0f150b7f17cd1566f4ce246a1def3c071"],
    ["slipped, wide", { eggParts: "slip", eggWidth: 70, eggHeight: 50 }, "2f7f00899ba12eafd3de2053464dc7d378912f24"],
    ["clicking", { eggParts: "click", eggBead: 0.15 }, "09cc51cdc90bbbb964d60b938c0dce846c472b36"],
    ["clicking, before the bead's setting", { eggParts: "click", eggWidest: 0.55 }, "0857ad84afe6355a65f6783e88bf61ea9c42e9ce"],
    ["hinged", { eggParts: "hinge", eggBead: 0.15 }, "90ab2b93499355081b8c63a501f83fbd1a9bc350"],
    ["hinged, round inside", { eggParts: "hinge", eggBead: 0.15, eggPointedCeiling: false }, "306aa6e125b645e3db70a5a46a018b17a158b404"],
    ["broken", { eggParts: "broken" }, "046d3e75d8f17b4de820e954a71f9453e2200377"],
  ];
  it.each(bodies)("%s keeps every corner where it was", { timeout: 30_000 }, (_label, fields, digest) => {
    const geometry = createEggGeometry(fields);
    // Rounded to a ten-thousandth, as sine and cosine may differ in their last digit from one machine to the next.
    const rounded = Array.from(geometry.getAttribute("position").array, (value) => Math.round(value * 1e4) / 1e4 + 0);
    geometry.dispose();
    expect(createHash("sha1").update(rounded.join()).digest("hex")).toBe(digest);
    const marked = createEggGeometry({ ...fields, eggV2: true });
    const now = Array.from(marked.getAttribute("position").array, (value) => Math.round(value * 1e4) / 1e4 + 0);
    marked.dispose();
    // Without a hollow, or with a round one, a new egg is the same.
    if (fields.eggParts === "whole" || fields.eggParts === "crack" || fields.eggPointedCeiling === false) expect(now).toEqual(rounded);
    else expect(now).not.toEqual(rounded);
  });
});

describe("a new egg's halves and shells", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  function solidOf(fields: EggFields) {
    const geometry = createEggGeometry(fields);
    const position = geometry.getAttribute("position");
    const mesh = new runtime.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(position.array),
      triVerts: geometry.index ? new Uint32Array(geometry.index.array) : Uint32Array.from({ length: position.count }, (_, index) => index),
    });
    mesh.merge();
    geometry.dispose();
    const solid = runtime.Manifold.ofMesh(mesh);
    expect(solid.status()).toBe("NoError");
    return solid;
  }
  /** The ring the lower half closes with at the seam, level all round: its area. It is meant to be there, on every egg with a joint. */
  const ringArea = (plan: ReturnType<typeof eggPlan>) => (plan.joint ? Math.PI * (plan.radius ** 2 - (plan.joint.mouth - plan.joint.gap) ** 2) : 0);
  /** The overhangs the layer check finds, without that ring, a hinge's knuckles (by where they are) and a crack's teeth (by their height). */
  function overhangs(fields: EggFields) {
    const solid = solidOf(fields);
    const plan = eggPlan(fields);
    const teeth = plan.crack ? plan.crack.top - plan.crack.bottom + 1 : 0;
    const knuckle = ([x]: readonly number[]) => plan.hinge !== null && [plan.lowerX, plan.upperX].some((at) => x > at + plan.joint!.bore && x < at + plan.radius + EGG_HINGE_REACH + 0.1 && (at === plan.upperX || x < plan.upperX - plan.radius));
    const ring = ([x, y]: readonly number[], area: number) => plan.joint !== null && x < plan.lowerX + plan.radius + 0.1 && Math.abs(y - plan.joint.neck) < 0.25 && area < ringArea(plan) * 1.1 + 1;
    const found = checkLayersOfSolid(runtime, solid, {}).findings.filter(({ kind, point, areaMm2 }) => (kind === "overhang" || kind === "unsupported") && point[1] > teeth && !knuckle(point) && !ring(point, areaMm2));
    solid.delete();
    return found.map(({ value, areaMm2, point }) => `${value.toFixed(0)} deg ${areaMm2.toFixed(1)} mm2 at ${point.map((at) => at.toFixed(1)).join()}`);
  }

  const kinds: EggFields[] = [
    { eggParts: "screw" }, { eggParts: "slip" }, { eggParts: "click", eggBead: 0.15 }, { eggParts: "hinge", eggBead: 0.15 }, { eggParts: "broken" },
    { eggParts: "screw", eggWidth: 60, eggHeight: 85, eggWall: 4 }, { eggParts: "slip", eggWidth: 80, eggHeight: 115, eggHole: 6, eggBase: 0.4 },
  ];

  it.each(kinds)("print without supports inside: %o", { timeout: 60_000 }, (fields) => {
    expect(overhangs({ ...fields, eggV2: true })).toEqual([]);
    expect(overhangs(fields).length).toBeGreaterThan(0);
    expect(eggCeilingNote(eggPlan({ ...fields, eggV2: true }))).toBeNull();
    expect(eggCeilingNote(eggPlan(fields))).toBe("old");
  });

  it("have no overhang in the print check, but for the ring at the seam, a hinge's knuckles and the notches of a crack", { timeout: 60_000 }, () => {
    const area = (shape: WorkplaneShape) => overhangFigures([shape], DEFAULT_OVERHANG_ANGLE).areaMm2;
    for (const eggParts of ["screw", "slip", "click"] as const) {
      const now = area(fresh({ eggParts }));
      expect(now, eggParts).toBeGreaterThan(0);
      expect(now, eggParts).toBeLessThanOrEqual(ringArea(eggPlan(fresh({ eggParts }))) + 0.01);
      expect(area(saved({ eggParts })), eggParts).toBeGreaterThan(1000);
    }
    expect(area(fresh({ eggParts: "hinge" }))).toBeLessThan(120 + ringArea(eggPlan(fresh({ eggParts: "hinge" }))));
    expect(area(fresh({ eggParts: "broken" }))).toBeLessThan(120);
  });

  it.each(["screw", "hinge", "broken"] as const)("print without supports inside with an open wall and the pointed ceiling as well: %s", { timeout: 60_000 }, (eggParts) => {
    const fields: EggFields = { eggParts, eggBead: 0.15, eggOpenWall: true, eggPointedCeiling: true };
    expect(overhangs({ ...fields, eggV2: true })).toEqual([]);
    expect(overhangs(fields).length).toBeGreaterThan(10);
  });

  it("say so where there is no height for a ceiling of 45 degrees", () => {
    expect(eggCeilingNote(eggPlan({ eggParts: "slip", eggWidth: 70, eggHeight: 50, eggV2: true }))).toBe("low");
    expect(eggCeilingNote(eggPlan({ eggParts: "broken", eggWidth: 45, eggHeight: 60, eggCrackAt: 0.8, eggV2: true }))).toBe("low");
    expect(eggCeilingNote(eggPlan({ eggParts: "slip", eggWidth: 70, eggHeight: 50, eggPointedCeiling: false }))).toBeNull();
    expect(eggCeilingNote(eggPlan({ eggParts: "whole" }))).toBeNull();
  });

  it("never close in flatter than the egg from before, nor leave the round inside", () => {
    for (const eggParts of ["screw", "slip", "click", "hinge"] as const) for (const eggWidth of [20, 45, 90]) for (const ratio of [0.5, 1, 1.3, 1.6, 2.2]) for (const eggWall of [0.8, 2, 10]) for (const eggHole of [0, 5]) {
      const fields: EggFields = { eggParts, eggWidth, eggHeight: Math.max(30, eggWidth * ratio), eggWall, eggHole, eggWidest: ratio > 1.5 ? 0.55 : 0.42 };
      const said = JSON.stringify(fields);
      const flattest = (plan: ReturnType<typeof eggPlan>, hollow: ReturnType<typeof eggLowerHollow>) => {
        let at = hollow.start;
        let slope = Infinity;
        for (const piece of hollow.pieces) {
          const to = piece.kind === "line" ? piece : eggArcPoint(piece, piece.end);
          if (piece.kind === "line" && at.x - to.x > 1e-6) slope = Math.min(slope, Math.abs(to.z - at.z) / (at.x - to.x));
          // Inside the round one a wall within the egg, wherever it is above the socket or below the seam.
          const z = to.z - plan.seam;
          const [rx, rz] = [plan.radius - plan.wall, (z > 0 ? plan.upperAxis : plan.lowerAxis) - plan.wall];
          if ((z > plan.joint!.socket + 1e-6 || z < -1e-6) && to.z < plan.eggHeight - 1e-6) expect((to.x / rx) ** 2 + (z / rz) ** 2, said).toBeLessThan(1 + 1e-5);
          at = to;
        }
        return slope;
      };
      const [now, before] = [eggPlan({ ...fields, eggV2: true }), eggPlan(fields)];
      const { outer } = now.joint!;
      const lower = flattest(now, eggLowerHollow(now));
      const upper = flattest(now, eggUpperHollow(now, outer));
      expect(lower, said).toBeGreaterThanOrEqual(Math.min(0.999, flattest(before, eggLowerHollow(before)) - 1e-6));
      expect(upper, said).toBeGreaterThanOrEqual(Math.min(0.999, flattest(before, eggUpperHollow(before, outer)) - 1e-6));
      if (eggCeilingNote(now) === null) expect(Math.min(lower, upper), said).toBeGreaterThan(0.999);
    }
  });

  it("fit into each other just as before", () => {
    for (const eggParts of ["screw", "slip", "click", "hinge"] as const) for (const eggWidth of [20, 45, 120]) for (const eggGap of [0.05, 0.2, 0.6]) {
      const fields: EggFields = { eggParts, eggWidth, eggHeight: eggWidth * 1.4, eggGap, eggWall: 3 };
      const [now, before] = [eggPlan({ ...fields, eggV2: true }), eggPlan(fields)];
      expect(now.joint).toEqual(before.joint);
      expect([now.lowerX, now.upperX, now.lowerFoot, now.upperFoot]).toEqual([before.lowerX, before.upperX, before.lowerFoot, before.upperFoot]);
      // Everything outside the hollow: the egg's outside, the ring at the seam and the neck.
      const outside = (plan: typeof now) => { const { pieces } = eggLowerOutline(plan); return pieces.slice(0, pieces.length - eggLowerHollow(plan).pieces.length - 1); };
      expect(outside(now)).toEqual(outside(before));
      expect(eggPlainWall(now.joint!, now.joint!.socket, 0)).toEqual(eggPlainWall(before.joint!, before.joint!.socket, 0));
    }
  });
});
