import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { createPanelScaleGeometry, panelScaleTriangles } from "@/lib/panelScaleGeometry";
import { createEggGeometry, eggRawMesh } from "@/lib/eggGeometry";
import { createPipeFittingGeometry, pipeFittingRawMesh } from "@/lib/pipeFittingMesh";
import { pipeFittingFieldsOf } from "@/lib/pipeFittingPlan";
import { linearCarriageShape, linearRailShape, newCarriageOn, regeneratedLinearCarriage, regeneratedLinearRail, withLinearRailsFollowing } from "@/lib/editorLinearRail";
import { clearUnplacedMeshCache, meshForShape } from "@/lib/editorMeshCore";
import { clearRegisteredSessionCaches } from "@/lib/sessionCacheRelease";
import type { WorkplaneShape } from "@/types/layerling";

function geometryPositions(geo: THREE.BufferGeometry): Float32Array {
  const pos = geo.getAttribute("position");
  const idx = geo.index;
  const count = idx ? idx.count : pos.count;
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const v = idx ? idx.getX(i) : i;
    out[i * 3] = pos.getX(v);
    out[i * 3 + 1] = pos.getY(v);
    out[i * 3 + 2] = pos.getZ(v);
  }
  return out;
}

describe("audit gp48-18: newest-shape raw mesh identity, caching and session cleanup", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
  }, 60_000);

  it("panelScale: unit-glyph cache matches across heights and meshForShape matches geometry byte-for-byte", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "panelScale")!;
    for (const height of [1.2, 2.5, 0.8]) {
      const shape = canonicalizeShape({
        ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
        id: `ps-${height}`,
        height,
        panelScaleType: "rotary",
        panelScaleNumbers: "all",
        panelScaleArc: true,
      });
      clearUnplacedMeshCache();
      const mesh = meshForShape(shape);
      const geo = createPanelScaleGeometry(shape);
      const expected = geometryPositions(geo);
      geo.dispose();
      expect(mesh.vertices.length).toBe(expected.length / 3);
      let mismatches = 0;
      for (let i = 0; i < mesh.vertices.length; i += 1) {
        if (mesh.vertices[i][0] + 0 !== expected[i * 3] + 0 || mesh.vertices[i][1] + 0 !== expected[i * 3 + 1] + 0 || mesh.vertices[i][2] + 0 !== expected[i * 3 + 2] + 0) {
          mismatches += 1;
        }
      }
      expect(mismatches).toBe(0);
    }
    const beforeClear = panelScaleTriangles({ panelScaleType: "linear", panelScaleNumbers: "all", panelScaleArc: true, height: 1.5 });
    clearRegisteredSessionCaches();
    const afterClear = panelScaleTriangles({ panelScaleType: "linear", panelScaleNumbers: "all", panelScaleArc: true, height: 1.5 });
    expect(afterClear).toEqual(beforeClear);
  });

  it("egg (closed, hinged, open-wall): eggRawMesh and meshForShape match createEggGeometry byte-for-byte", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "egg")!;
    const variants: Partial<WorkplaneShape>[] = [
      { eggParts: "whole", eggWidth: 45, eggHeight: 60 },
      { eggParts: "slip", eggWidth: 45, eggHeight: 60, eggOpenWall: true, eggOpenWallCell: 12, eggOpenWallWeb: 2.5, eggOpenWallSeed: 3, eggOpenWallSupportFree: true },
    ];
    for (const patch of variants) {
      const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: `egg-${patch.eggParts}`, ...patch });
      clearUnplacedMeshCache();
      const mesh = meshForShape(shape);
      const geo = createEggGeometry(shape);
      const expected = geometryPositions(geo);
      geo.dispose();
      expect(mesh.vertices.length).toBe(expected.length / 3);
      let mismatches = 0;
      for (let i = 0; i < mesh.vertices.length; i += 1) {
        if (mesh.vertices[i][0] + 0 !== expected[i * 3] + 0 || mesh.vertices[i][1] + 0 !== expected[i * 3 + 1] + 0 || mesh.vertices[i][2] + 0 !== expected[i * 3 + 2] + 0) {
          mismatches += 1;
        }
      }
      expect(mismatches).toBe(0);
    }
    const openFields = { eggParts: "slip" as const, eggWidth: 45, eggHeight: 60, eggOpenWall: true, eggOpenWallCell: 12, eggOpenWallWeb: 2.5, eggOpenWallSeed: 3, eggOpenWallSupportFree: true };
    const first = eggRawMesh(openFields).positions;
    clearRegisteredSessionCaches();
    const second = eggRawMesh(openFields).positions;
    expect(second).toEqual(first);
  });

  it("pipeFitting: pipeFittingRawMesh and meshForShape match createPipeFittingGeometry byte-for-byte", () => {
    const asset = toolbarShapeAssets.find((a) => a.kind === "pipeFitting")!;
    const types = ["elbow", "tee", "wye", "coupler"] as const;
    for (const type of types) {
      for (const curved of [false, true]) {
        const shape = canonicalizeShape({
          ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
          id: `pf-${type}-${curved}`,
          pipeFittingType: type,
          pipeFittingCurvedBranch: curved,
        });
        clearUnplacedMeshCache();
        const mesh = meshForShape(shape);
        const geo = createPipeFittingGeometry(pipeFittingFieldsOf(shape));
        const expected = geometryPositions(geo);
        geo.dispose();
        expect(mesh.vertices.length).toBe(expected.length / 3);
        let mismatches = 0;
        for (let i = 0; i < mesh.vertices.length; i += 1) {
          if (mesh.vertices[i][0] + 0 !== expected[i * 3] + 0 || mesh.vertices[i][1] + 0 !== expected[i * 3 + 1] + 0 || mesh.vertices[i][2] + 0 !== expected[i * 3 + 2] + 0) {
            mismatches += 1;
          }
        }
        expect(mismatches).toBe(0);
        const raw = pipeFittingRawMesh(pipeFittingFieldsOf(shape));
        expect(raw.indices.length).toBe(expected.length / 3);
      }
    }
  });

  it("linearRail & makeShapeFromAsset: builds every toolbar asset cleanly and preserves rail/carriage regeneration", () => {
    for (const asset of toolbarShapeAssets) {
      const made = makeShapeFromAsset(asset, { x: 5, z: -3, elevation: 1 });
      expect(made.kind).toBe(asset.kind);
      expect(made.x).toBe(5);
      expect(made.z).toBe(-3);
      expect(made.elevation).toBe(1);
    }
    const rail = linearRailShape({ size: "mgn12", length: 200, clearance: 0 }, "rail-test");
    const carriage = newCarriageOn(rail, [rail], { type: "h" })!;
    const grown = regeneratedLinearRail(rail, { size: "mgn12", length: 250, clearance: 0 });
    expect(grown.linearRail?.length).toBe(250);
    const followed = withLinearRailsFollowing([rail, carriage], [grown, carriage]);
    expect(followed).toHaveLength(2);
    const updatedCarriage = regeneratedLinearCarriage(linearCarriageShape({ size: "mgn12", type: "h", clearance: 0 }, "carr-test"), { size: "mgn9", type: "c", clearance: 0 });
    expect(updatedCarriage.linearCarriage?.size).toBe("mgn9");
    expect(updatedCarriage.linearCarriage?.type).toBe("c");
  });
});
