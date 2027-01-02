
import type manifoldModule from "manifold-3d";
import type { ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EdgeTable } from "@/lib/edgeTable";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { numberLocale } from "@/lib/i18n";
import { sphereTessellation } from "@/lib/sphereTessellation";
import { torusTessellation } from "@/lib/torusTessellation";
import { torusBaseGeometry, torusSectionGeometry } from "@/lib/torusGeometry";
import { normalizeTorusAngle, torusCavityRadius, torusIsFullSolid, torusRadii, torusTubeRatio } from "@/lib/torusShape";
import { createGearGeometry } from "@/lib/gearGeometry";
import { createHirthGeometry } from "@/lib/hirthGeometry";
import { createPattiesGeometry } from "@/lib/pattiesGeometry";
import { createBearingGeometry } from "@/lib/bearingGeometry";
import { createPulleyGeometry } from "@/lib/pulleyGeometry";
import { createFinishingWasherGeometry } from "@/lib/finishingWasherGeometry";
import { createStarGeometry } from "@/lib/starGeometry";
import { createHeartGeometry } from "@/lib/heartGeometry";
import { createCrescentGeometry } from "@/lib/crescentGeometry";
import { createSectorGeometry } from "@/lib/sectorGeometry";
import { createCoveGeometry } from "@/lib/coveGeometry";
import { archPartFormerTriangles, archPartIndexedBody, createArchPartGeometry, type ArchPartBody, type FormerArchPartJoin } from "@/lib/archPartShape";
import { createPictureFrameGeometry } from "@/lib/pictureFrameShape";
import { createLithophaneGeometry, createLithophaneStandGeometry } from "@/lib/lithophane/geometry";
import { lithophaneMesh } from "@/lib/lithophane/mesh";
import { lithophaneStandMesh } from "@/lib/lithophane/standMesh";
import { createWindowFrameGeometry } from "@/lib/windowFrameGeometry";
import { createProfileBarGeometry, profileBarLoops } from "@/lib/profileBar";
import { corrugatedLoop, createCorrugatedSheetGeometry } from "@/lib/corrugatedSheet";
import { createGemstoneGeometry } from "@/lib/gemstoneGeometry";
import { createVesaPlateGeometry } from "@/lib/vesaPlate";
import { createPipeClampGeometry, pipeClampNeedsKernel } from "@/lib/pipeClamp";
import { createCagedLadderGeometry } from "@/lib/cagedLadderGeometry";
import { createEntryStairsGeometry } from "@/lib/entryStairsGeometry";
import { createHouseRoofGeometry } from "@/lib/houseRoofGeometry";
import { createMarbleTrackGeometry } from "@/lib/marbleTrackGeometry";
import { createGratingPlatformGeometry } from "@/lib/gratingPlatformGeometry";
import { createLatticeTowerGeometry } from "@/lib/latticeTowerGeometry";
import { createPanelScaleGeometry, panelScaleTriangles } from "@/lib/panelScaleGeometry";
import { createRimGeometry, createTyreGeometry, tyreTextState, wheelTriangles } from "@/lib/modelWheelGeometry";
import { createBrickGeometry } from "@/lib/brickGeometry";
import { createBrailleGeometry } from "@/lib/brailleGeometry";
import { isLiblouisLoaded } from "@/lib/brailleLiblouis";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { createDovetailGeometry } from "@/lib/dovetailGeometry";
import { createSkadisGeometry } from "@/lib/skadisGeometry";
import { createLoftGeometry } from "@/lib/loftGeometry";
import { createHingeGeometry } from "@/lib/hingeGeometry";
import { createGridfinityGeometry, gridfinityLabelTextGiven } from "@/lib/gridfinityGeometry";
import { gridfinityLabelLetters } from "@/lib/gridfinityLabelText";
import { customFontRevision, fontChangeCount, textFontsLoaded } from "@/lib/textFonts";
import { createKnurlGeometry } from "@/lib/knurlGeometry";
import { fittedVaseMesh } from "@/lib/vaseShape";
import { createTeardropGeometry } from "@/lib/teardropGeometry";
import { createKeyholeGeometry } from "@/lib/keyholeShape";
import { createArrowGeometry } from "@/lib/arrowShape";
import { createPortGeometry } from "@/lib/portGeometry";
import { createScrewHoleGeometry } from "@/lib/screwHoleGeometry";
import { shapeDrillPointAngle, shapeDrillPointLength } from "@/lib/drillPoint";
import { createCornerReliefBoxGeometry, shapeCornerReliefDiameter } from "@/lib/cornerRelief";
import { shapeBoxFrame } from "@/lib/boxFrame";
import { createBoxFrameWithEndsGeometry } from "@/lib/boxFrameEnds";
import { shapeCylinderSlice } from "@/lib/cylinderAngle";
import { createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { createProfiledTubeGeometry, tubeProfilesOf, tubeUsesProfiledGeometry } from "@/lib/tubeProfile";
import { createRoundedBoxGeometry, DEFAULT_ROUNDED_BOX_QUALITY } from "@/lib/roundedBoxGeometry";
import { createBentTubeGeometry } from "@/lib/bentTubeGeometry";
import { createPrismGeometry } from "@/lib/prismGeometry";
import { polygonFlatAngle, regularPolygonFootprintScale } from "@/lib/regularPolygonFootprint";
import { createRoundedPolygonGeometry } from "@/lib/roundedPolygonGeometry";
import { shapeHasAlongDeform, slopeMesh } from "@/lib/slopeAlong";
import { createBooleanHalfSphereGeometry, createBooleanHollowCylinderGeometry, createBooleanRoundRoofGeometry, createParaboloidGeometry } from "@/lib/roundBodyGeometry";
import { createCurvedConeGeometry } from "@/lib/curvedCone";
import { createShapedCylinderGeometry, shapedCylinderPlan } from "@/lib/shapedCylinder";
import { createTurningKnobGeometry, turningKnobFieldsOf } from "@/lib/turningKnob";
import { createShelfConnectorGeometry, shelfConnectorFieldsOf } from "@/lib/shelfConnector";
import { createPipeFittingGeometry, pipeFittingRawMesh } from "@/lib/pipeFittingMesh";
import { pipeFittingFieldsOf } from "@/lib/pipeFittingPlan";
import { tubeBellPlan, tubeHasActiveBell } from "@/lib/tubeBell";
import { createTubeBellCutGeometry, createTubeBellGeometry } from "@/lib/tubeBellMesh";
import { createFlaredShapeGeometry } from "@/lib/flaredShapeGeometry";
import { shapeFlare } from "@/lib/shapeFlare";
import { createEggGeometry, eggRawMesh } from "@/lib/eggGeometry";
import { eggHasOpenWall } from "@/lib/eggPlan";
import { createHeadGeometry } from "@/lib/headShape";
import { createTrapezohedronGeometry } from "@/lib/trapezohedronShape";
import { createScrewBossGeometry } from "@/lib/screwBoss";
import { createSnapFitGeometry } from "@/lib/snapFit";
import { createLatchGeometry } from "@/lib/latchShape";
import { createRibGeometry } from "@/lib/rib";
import { createPyramidGeometry } from "@/lib/pyramidGeometry";
import { roundSideCount } from "@/lib/roundSideCount";
import { createThreadGeometry } from "@/lib/threadGeometry";
import { createSpringGeometry } from "@/lib/springGeometry";
import { textDisplayGeometry } from "@/lib/textFill";
import { signatureFromSerialized } from "@/lib/resourceSignature";
import { dropBrokenManifoldRuntime, drawnWithManifold, loadedManifoldRuntime, madeWhole, manifoldFaults, manifoldGiveUps, measuresStandIns, measuringForView, rememberManifoldRuntime, setManifoldLoader } from "@/lib/manifoldHandle";
import { countSlicedFacesForTwist, meshForTwist, TWIST_MAX_SUBDIVIDE_FACES, twistBandCount } from "@/lib/heightSlices";
import { groupedContentScale, groupedPartSizeScale, scaleGroupedVertices } from "@/lib/groupScale";
import { quaternionForShape } from "@/lib/geometryRotation";
import { isProgramLoadError } from "@/lib/programLoadError";
import { canonicalizeShape, deformsAboutOrigin, extrudeTwistPivot, meshYawDegrees, mirroredAxisCount, mirrorSign, preservesEdgeTreatmentSize, shapeHasShapeDeform, resizedImportedMeshPositions, resizedShapeSize, shapeDepth, shapeExtrudeDeformAt, shapeHasExtrudeDeform, shapeHasTaper, shapeTaperScaleAt, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export type Vec3 = [number, number, number];

export type MeshData = { name: string; vertices: Vec3[]; faces: [number, number, number][] };

export type Cuboid = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

/** `textBoxDone`: a size drag has made the box of the text already (patchesFromDragStart), measured from where it began. */
export type ShapeUpdatePatch = Partial<WorkplaneShape> & { bakeTransform?: boolean; textBoxDone?: boolean };

export type ManifoldSolid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;

/** What a hole sticks out at its top and bottom: 0.05 took a floor up to that thin away with it (#691). */
export const CUTTER_PADDING = 0.001;

/** What a hole is wider than typed, on each side: the size stays, an exact touch with a wall does not. */
export const CUTTER_LATERAL_PADDING = 0.001;

export const POINT_TOLERANCE = 0.0001;

export const CUTTER_RESIDUAL_INSET = 0.02;

export const MIN_SHAPE_DIMENSION = 0.01;

const MODEL_DIMENSION_PRECISION = 3;

// The exact kernel (Manifold) cuts a few hundred thousand triangles in about a
// second; its limit is the workspace setting handed to the boolean helpers
// below. The triangle-soup fallback for meshes that are not watertight is far
// slower and keeps this lower limit so it cannot freeze the editor.
export const IMPORTED_FALLBACK_BOOLEAN_TRIANGLE_LIMIT = 150000;

export const COPLANAR_BOOLEAN_RESCUE_DEGREES = 0.02;

let manifoldRuntimePromise: Promise<ManifoldToplevel> | null = null;
let manifoldModuleFactory: { base: string; load: typeof manifoldModule } | null = null;
let manifoldScriptAttempt = 0;

/** Lets a real grouping action load the runtime again after an idle preload was interrupted. */
export function resetManifoldRuntime() {
  manifoldRuntimePromise = null;
}

export function cleanModelDimension(value: number) {
  return Math.max(MIN_SHAPE_DIMENSION, Number(value.toFixed(MODEL_DIMENSION_PRECISION)));
}

// A worker has no page address to find manifold.js next to, so the page hands it over (lib/geometryWorker.ts).
let manifoldAssetBaseOverride: string | null = null;

export function setManifoldAssetBase(base: string) {
  manifoldAssetBaseOverride = base;
  if (manifoldModuleFactory && manifoldModuleFactory.base !== base) manifoldModuleFactory = null;
}

export function getManifoldRuntime() {
  // One that broke without a word is not given out again.
  dropBrokenManifoldRuntime();
  // Loaded or loading already: no new import of manifold.js on every boolean (Antigravity, round 20).
  if (manifoldRuntimePromise) return manifoldRuntimePromise;
  const assetBase = manifoldAssetBaseOverride ?? (typeof window === "undefined" ? "/" : new URL(".", window.location.href).href);
  // A failed dynamic import(url) stays poisoned in the browser's module map for that exact URL; appending ?retry=N
  // on subsequent tries forces a fresh fetch while the service worker still matches PRECACHED on url.pathname.
  const scriptName = manifoldScriptAttempt > 0 ? `manifold.js?retry=${manifoldScriptAttempt}` : "manifold.js";
  const manifoldScriptUrl = new URL(scriptName, assetBase).href;
  const runtimeModule = manifoldModuleFactory?.base === assetBase
    ? Promise.resolve(manifoldModuleFactory.load)
    : import(/* webpackIgnore: true */ manifoldScriptUrl).then(
        (module) => {
          const factory = (module as { default: typeof manifoldModule }).default;
          manifoldModuleFactory = { base: assetBase, load: factory };
          return factory;
        },
        (error) => {
          manifoldScriptAttempt += 1;
          throw error;
        },
      );
  // Drop a rejected attempt so a transient failure (e.g. a network blip
  // fetching the manifold wasm) can be retried on the next call instead of
  // poisoning every boolean operation for the rest of the session - same fix
  // as brepKernel.ts's loadBrepWithOcct.
  manifoldRuntimePromise ??= runtimeModule
    .then((module) => {
      return module({
        locateFile: ((file: string) => (file.endsWith(".wasm") ? new URL("manifold.wasm", assetBase).href : new URL(file, assetBase).href)) as () => string,
      });
    })
    .then((runtime) => {
      runtime.setup();
      // Text fills (#215) build on the spot and need the runtime without awaiting it.
      rememberManifoldRuntime(runtime);
      return runtime;
    })
    .catch((error) => {
      manifoldRuntimePromise = null;
      // The script came, its manifold.wasm did not. After an update on the server the script kept here may be the old one,
      // which never fits the new wasm: the next try fetches both, or it failed until the page was loaded again.
      if (manifoldModuleFactory && isProgramLoadError(error)) {
        manifoldModuleFactory = null;
        manifoldScriptAttempt += 1;
      }
      throw error;
    });
  return manifoldRuntimePromise;
}
setManifoldLoader(getManifoldRuntime, resetManifoldRuntime);

function sanitizeName(name: string) {
  return name.replace(/[^a-z0-9_-]+/gi, "_") || "shape";
}

/**
 * The extent a taper or twist works over: its lowest and highest point and the middle it turns about. Left out, it is
 * the mesh's own extent. One part of a group passes the group's, so it turns as it does inside the whole (#1648).
 */
export type DeformFrame = { minY: number; maxY: number; centerX: number; centerZ: number };

/** The extent of a mesh as a taper or twist sees it, before transformMesh. */
export function deformFrameOf(vertices: readonly Vec3[]): DeformFrame | undefined {
  if (vertices.length === 0) return undefined;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < vertices.length; i += 1) {
    const v = vertices[i];
    const x = v[0], y = v[1], z = v[2];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minY, maxY, centerX: (minX + maxX) / 2, centerZ: (minZ + maxZ) / 2 };
}

/**
 * What a body's taper, twist and lean do to a point of its mesh, before it is turned and placed: `at` moves a point,
 * `turnAt` is how far the twist turns the height of that point (radians). `frame` is the extent they work over, left
 * out the extent of `vertices`. transformMesh deforms every vertex with it; keep-shape zones (keepShapeZone.ts) use it to
 * move a protected part as a whole.
 */
export function extrudeDeformOf(shape: WorkplaneShape, vertices: readonly Vec3[], frame?: DeformFrame) {
  const tapered = shapeHasTaper(shape);
  const deformed = shapeHasExtrudeDeform(shape);
  let minLocalY = 0;
  let maxLocalY = 1;
  // Taper and twist work towards the middle of the mesh's extent, as the
  // viewport does; a star or a heart is not centred on its origin.
  let deformCenterX = 0;
  let deformCenterZ = 0;
  if ((tapered || deformed) && vertices.length) {
    const extent = frame ?? deformFrameOf(vertices)!;
    minLocalY = extent.minY;
    maxLocalY = extent.maxY;
    deformCenterX = extent.centerX;
    deformCenterZ = extent.centerZ;
    // A star (#476) or a cut-back circle/ring (#2688) deforms about its own middle, not about the middle of its box.
    if (deformsAboutOrigin(shape)) {
      deformCenterX = 0;
      deformCenterZ = 0;
    }
  }
  const taperHeight = Math.max(1e-6, maxLocalY - minLocalY);
  // A body with a rotation pivot of its own twists about the vertical through it, not about its middle.
  // Relative to the middle the taper works about, like localX and localZ below.
  const twistPivot = deformed ? extrudeTwistPivot(shape) : undefined;
  const pivotX = twistPivot ? twistPivot.x - deformCenterX : 0;
  const pivotZ = twistPivot ? twistPivot.z - deformCenterZ : 0;
  const at = ([x, y, z]: readonly [number, number, number]): Vec3 => {
    const normalizedHeight = (y - minLocalY) / taperHeight;
    const widthScale = tapered ? shapeTaperScaleAt(shape, normalizedHeight, "width") : 1;
    const depthScale = tapered ? shapeTaperScaleAt(shape, normalizedHeight, "depth") : 1;
    let localX = (x - deformCenterX) * widthScale;
    let localZ = (z - deformCenterZ) * depthScale;
    if (deformed) {
      const deform = shapeExtrudeDeformAt(shape, normalizedHeight);
      const cos = Math.cos(deform.twistRadians);
      const sin = Math.sin(deform.twistRadians);
      const aboutX = localX - pivotX;
      const aboutZ = localZ - pivotZ;
      const twistedX = pivotX + aboutX * cos - aboutZ * sin;
      const twistedZ = pivotZ + aboutX * sin + aboutZ * cos;
      localX = twistedX + deform.offsetX;
      localZ = twistedZ + deform.offsetZ;
    }
    return [localX + deformCenterX, y, localZ + deformCenterZ];
  };
  const turnAt = (y: number) => (deformed ? shapeExtrudeDeformAt(shape, (y - minLocalY) / taperHeight).twistRadians : 0);
  return { at, turnAt, minY: minLocalY, maxY: maxLocalY };
}

function shapeRotationMatrix(shape: WorkplaneShape): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
}

/** Where a point of the body's own mesh (after its taper and twist) lands in the design: mirrored, turned and placed. */
export function shapePlacementOf(shape: WorkplaneShape) {
  const centerY = shape.height / 2;
  const matrix = shapeRotationMatrix(shape);
  const inverse = matrix.clone().invert();
  const m = matrix.elements;
  const m00 = m[0], m01 = m[4], m02 = m[8], e12 = m[12];
  const m10 = m[1], m11 = m[5], m12 = m[9], e13 = m[13];
  const m20 = m[2], m21 = m[6], m22 = m[10], e14 = m[14];
  const inv = inverse.elements;
  // invert() leaves the last element a rounding away from 1, and applyMatrix4 divides by it.
  const iw = 1 / inv[15];
  const i00 = inv[0], i01 = inv[4], i02 = inv[8], ie12 = inv[12];
  const i10 = inv[1], i11 = inv[5], i12 = inv[9], ie13 = inv[13];
  const i20 = inv[2], i21 = inv[6], i22 = inv[10], ie14 = inv[14];
  const tx = shape.x;
  const elev = shape.elevation ?? 0;
  const tz = shape.z;
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  // Keep the exact association order of Vector3.applyMatrix4 + elev + centerY so bit-exact tests (ag9Ansicht) agree.
  const place = ([localX, y, localZ]: readonly [number, number, number]): Vec3 => {
    const px = localX * mirrorX;
    const py = (y - centerY) * mirrorY;
    const pz = localZ * mirrorZ;
    return [
      (m00 * px + m01 * py + m02 * pz + e12) + tx,
      (m10 * px + m11 * py + m12 * pz + e13) + elev + centerY,
      (m20 * px + m21 * py + m22 * pz + e14) + tz,
    ];
  };
  const unplace = ([x, y, z]: readonly [number, number, number]): Vec3 => {
    const dx = x - tx;
    const dy = y - elev - centerY;
    const dz = z - tz;
    return [
      ((i00 * dx + i01 * dy + i02 * dz + ie12) * iw) * mirrorX,
      ((i10 * dx + i11 * dy + i12 * dz + ie13) * iw) * mirrorY + centerY,
      ((i20 * dx + i21 * dy + i22 * dz + ie14) * iw) * mirrorZ,
    ];
  };
  return { place, unplace };
}

export function transformMesh(mesh: MeshData, shape: WorkplaneShape, frame?: DeformFrame): MeshData {
  const tapered = shapeHasTaper(shape);
  const deformed = shapeHasExtrudeDeform(shape);
  const along = shapeHasAlongDeform(shape);
  const reversedWinding = mirroredAxisCount(shape) % 2 === 1;

  // Common path: undeformed bodies skip deformFrameOf, extrudeDeformOf, matrix inversion, and the intermediate vertex copy.
  if (!tapered && !deformed && !along) {
    const centerY = shape.height / 2;
    const m = shapeRotationMatrix(shape).elements;
    const m00 = m[0], m01 = m[4], m02 = m[8], e12 = m[12];
    const m10 = m[1], m11 = m[5], m12 = m[9], e13 = m[13];
    const m20 = m[2], m21 = m[6], m22 = m[10], e14 = m[14];
    const tx = shape.x;
    const elev = shape.elevation ?? 0;
    const tz = shape.z;
    const mirrorX = mirrorSign(shape.mirrorX);
    const mirrorY = mirrorSign(shape.mirrorY);
    const mirrorZ = mirrorSign(shape.mirrorZ);
    const src = mesh.vertices;
    const vertices = new Array<Vec3>(src.length);
    for (let i = 0; i < src.length; i += 1) {
      const v = src[i];
      const px = v[0] * mirrorX;
      const py = (v[1] - centerY) * mirrorY;
      const pz = v[2] * mirrorZ;
      vertices[i] = [
        (m00 * px + m01 * py + m02 * pz + e12) + tx,
        (m10 * px + m11 * py + m12 * pz + e13) + elev + centerY,
        (m20 * px + m21 * py + m22 * pz + e14) + tz,
      ];
    }
    return {
      ...mesh,
      vertices,
      faces: reversedWinding ? mesh.faces.map(([a, b, c]) => [a, c, b] as [number, number, number]) : mesh.faces,
    };
  }

  const extent = (tapered || deformed)
    ? (frame ?? (mesh.vertices.length ? deformFrameOf(mesh.vertices as Vec3[]) : undefined))
    : undefined;
  // A twist needs vertices partway up to turn: cut the mesh into bands first, as the viewport does (#184).
  const bands = deformed ? twistBandCount(shape.extrudeTwist ?? 0) : 1;
  if (bands > 1 && mesh.vertices.length && extent) {
    const sliced = meshForTwist(mesh.vertices as Vec3[], mesh.faces as Array<[number, number, number]>, extent.minY, extent.maxY, shape.extrudeTwist ?? 0);
    mesh = { ...mesh, vertices: sliced.vertices, faces: sliced.faces };
  }
  const local = (tapered || deformed)
    ? (() => {
        const deform = extrudeDeformOf(shape, mesh.vertices as Vec3[], extent);
        return mesh.vertices.map((vertex) => deform.at(vertex as Vec3));
      })()
    : (mesh.vertices as Vec3[]);
  // A slope along (slopeAlong.ts) lowers the top towards one end, after the taper and the twist, as the viewport does.
  const sloped = along
    ? slopeMesh(local, mesh.faces as Array<[number, number, number]>, shape)
    : { vertices: local, faces: mesh.faces as Array<[number, number, number]> };
  const centerY = shape.height / 2;
  const m = shapeRotationMatrix(shape).elements;
  const m00 = m[0], m01 = m[4], m02 = m[8], e12 = m[12];
  const m10 = m[1], m11 = m[5], m12 = m[9], e13 = m[13];
  const m20 = m[2], m21 = m[6], m22 = m[10], e14 = m[14];
  const tx = shape.x;
  const elev = shape.elevation ?? 0;
  const tz = shape.z;
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  const src = sloped.vertices;
  const vertices = new Array<Vec3>(src.length);
  for (let i = 0; i < src.length; i += 1) {
    const v = src[i];
    const px = v[0] * mirrorX;
    const py = (v[1] - centerY) * mirrorY;
    const pz = v[2] * mirrorZ;
    vertices[i] = [
      (m00 * px + m01 * py + m02 * pz + e12) + tx,
      (m10 * px + m11 * py + m12 * pz + e13) + elev + centerY,
      (m20 * px + m21 * py + m22 * pz + e14) + tz,
    ];
  }
  return {
    ...mesh,
    vertices,
    faces: reversedWinding ? sloped.faces.map(([a, b, c]) => [a, c, b] as [number, number, number]) : sloped.faces,
  };
}

/**
 * A building part's body as the kernel joined it, its triangles sharing their points (archPartIndexedBody), with the
 * placement meshForShape gives its triangles as a matrix: `points` three numbers each in its own frame as the kernel
 * made them, `corners` three per triangle. The kernel turns it itself, without the points going through 32 bits on the
 * way (where its hair-thin triangles fold over). Null for any other shape, a part the kernel has not joined yet, or
 * one with a taper, twist, slope or flare. `joinedAs` places another body of the same part (archPartSteadyBodies).
 */
export function archPartBodyAndPlacement(shape: WorkplaneShape, joinedAs?: ArchPartBody): { points: Float32Array; corners: Uint32Array; placement: THREE.Matrix4 } | null {
  if (shape.kind !== "archPart" || shapeHasShapeDeform(shape) || shapeFlare(shape)) return null;
  const usual = archPartIndexedBody(shape);
  if (!usual) return null;
  const body = joinedAs ?? usual;
  const [sx, sy, sz] = usual.stretch;
  // Standing on y = 0, as bufferGeometryToMeshData sets every shape's mesh down.
  let minY = Infinity;
  for (let i = 1; i < body.points.length; i += 3) minY = Math.min(minY, body.points[i] * sy);
  // shapePlacementOf as a matrix: mirrored about the middle of its height, turned, then moved to its place; before
  // that the box's stretch and the setting down, so that the points stay as the kernel made them.
  const centerY = shape.height / 2;
  const placement = new THREE.Matrix4()
    .makeTranslation(shape.x, (shape.elevation ?? 0) + centerY, shape.z)
    .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    )))
    .multiply(new THREE.Matrix4().makeScale(mirrorSign(shape.mirrorX), mirrorSign(shape.mirrorY), mirrorSign(shape.mirrorZ)))
    .multiply(new THREE.Matrix4().makeTranslation(0, -centerY - minY, 0))
    .multiply(new THREE.Matrix4().makeScale(sx, sy, sz));
  return { points: body.points, corners: body.corners, placement };
}

function boxMesh(shape: WorkplaneShape): MeshData {
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const x = width / 2;
  const z = depth / 2;
  return {
    name: sanitizeName(shape.name),
    vertices: [
      [-x, 0, -z],
      [x, 0, -z],
      [x, 0, z],
      [-x, 0, z],
      [-x, height, -z],
      [x, height, -z],
      [x, height, z],
      [-x, height, z],
    ],
    faces: [
      [0, 2, 1],
      [0, 3, 2],
      [4, 5, 6],
      [4, 6, 7],
      [0, 1, 5],
      [0, 5, 4],
      [1, 2, 6],
      [1, 6, 5],
      [2, 3, 7],
      [2, 7, 6],
      [3, 0, 4],
      [3, 4, 7],
    ],
  };
}

function cylinderMesh(shape: WorkplaneShape, sides = 96, topRadiusScale = 1): MeshData {
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const vertices: Vec3[] = [[0, 0, 0], [0, height, 0]];
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2;
    vertices.push([(Math.cos(angle) * width) / 2, 0, (Math.sin(angle) * depth) / 2]);
    vertices.push([(Math.cos(angle) * width * topRadiusScale) / 2, height, (Math.sin(angle) * depth * topRadiusScale) / 2]);
  }
  const faces: [number, number, number][] = [];
  for (let i = 0; i < sides; i += 1) {
    const next = (i + 1) % sides;
    const b0 = 2 + i * 2;
    const t0 = b0 + 1;
    const b1 = 2 + next * 2;
    const t1 = b1 + 1;
    faces.push([0, b1, b0]);
    if (topRadiusScale > 0) {
      faces.push([1, t0, t1]);
      faces.push([b0, b1, t1], [b0, t1, t0]);
    } else {
      faces.push([b0, b1, t0]);
    }
  }
  return { name: sanitizeName(shape.name), vertices, faces };
}

function sphereMesh(shape: WorkplaneShape): MeshData {
  const { widthSegments: lon, heightSegments: lat } = sphereTessellation(shape.steps);
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const vertices: Vec3[] = [];
  for (let yStep = 0; yStep <= lat; yStep += 1) {
    const theta = (yStep / lat) * Math.PI;
    const y = height / 2 + Math.cos(theta) * (height / 2);
    const ring = Math.sin(theta);
    for (let xStep = 0; xStep < lon; xStep += 1) {
      const phi = (xStep / lon) * Math.PI * 2;
      vertices.push([(Math.cos(phi) * width * ring) / 2, y, (Math.sin(phi) * depth * ring) / 2]);
    }
  }
  const faces: [number, number, number][] = [];
  for (let yStep = 0; yStep < lat; yStep += 1) {
    for (let xStep = 0; xStep < lon; xStep += 1) {
      const next = (xStep + 1) % lon;
      const a = yStep * lon + xStep;
      const b = yStep * lon + next;
      const c = (yStep + 1) * lon + next;
      const d = (yStep + 1) * lon + xStep;
      faces.push([a, d, c], [a, c, b]);
    }
  }
  return { name: sanitizeName(shape.name), vertices, faces };
}

function bufferGeometryToMeshData(name: string, geometry: THREE.BufferGeometry): MeshData {
  const position = geometry.getAttribute("position");
  if (!position || position.count === 0 || geometry.userData.emptyFill) {
    geometry.dispose();
    return { name, vertices: [], faces: [] };
  }
  const index = geometry.index;
  const keepsHeight = Boolean(geometry.userData.keepsItsHeight);
  const isFloat32 = position.array instanceof Float32Array;
  let minY = Number.POSITIVE_INFINITY;
  if (index) {
    const idx = index.array;
    for (let i = 0; i < idx.length; i += 1) {
      const y = position.getY(idx[i]);
      minY = Math.min(minY, y);
    }
  } else {
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i);
      minY = Math.min(minY, y);
    }
  }
  // A screw boss grouped as a hole stands where it is drawn in its box (see createScrewBossGeometry).
  const shiftY = !keepsHeight && Number.isFinite(minY) && Math.abs(minY) > 0.000001 ? -minY : 0;
  // A mesh that is set down loses its negative zeros, as geometry.translate drops them; -0 + -0 keeps them otherwise.
  const zero = shiftY === 0 ? -0 : 0;
  const count = index ? index.count : position.count;
  const vertices: Vec3[] = new Array(count);
  if (index) {
    const idx = index.array;
    for (let i = 0; i < count; i += 1) {
      const v = idx[i];
      const y = position.getY(v);
      vertices[i] = [
        position.getX(v) + zero,
        shiftY === 0 ? y : isFloat32 ? Math.fround(y + shiftY) : y + shiftY,
        position.getZ(v) + zero,
      ];
    }
  } else {
    for (let i = 0; i < count; i += 1) {
      const y = position.getY(i);
      vertices[i] = [
        position.getX(i) + zero,
        shiftY === 0 ? y : isFloat32 ? Math.fround(y + shiftY) : y + shiftY,
        position.getZ(i) + zero,
      ];
    }
  }
  const faceCount = Math.floor(count / 3);
  const faces: [number, number, number][] = new Array(faceCount);
  for (let f = 0, i = 0; f < faceCount; f += 1, i += 3) {
    faces[f] = [i, i + 1, i + 2];
  }

  geometry.dispose();
  return { name, vertices, faces };
}

function createBooleanRoofGeometry(width: number, height: number, depth: number) {
  const w = width / 2;
  const d = depth / 2;
  const vertices = new Float32Array([
    -w, 0, -d, w, 0, -d, 0, height, -d,
    -w, 0, d, w, 0, d, 0, height, d,
  ]);
  const indices = [
    0, 2, 1,
    3, 4, 5,
    0, 1, 4, 0, 4, 3,
    0, 3, 5, 0, 5, 2,
    1, 2, 5, 1, 5, 4,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  return geometry;
}

function createBooleanWedgeGeometry(width: number, height: number, depth: number) {
  const w = width / 2;
  const d = depth / 2;
  const vertices = new Float32Array([
    -w, 0, -d, w, 0, -d, w, height, -d,
    -w, 0, d, w, 0, d, w, height, d,
  ]);
  const indices = [
    0, 2, 1,
    3, 4, 5,
    0, 1, 4, 0, 4, 3,
    1, 2, 5, 1, 5, 4,
    0, 3, 5, 0, 5, 2,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  return geometry;
}

function createBooleanTorusGeometry(width: number, height: number, depth: number, shape: Pick<WorkplaneShape, "sides" | "steps" | "torusTubeRatio" | "torusAngle" | "torusRingAngle" | "torusHollow" | "torusWall">) {
  const { tubeRadius, majorRadius, outerDiameter, verticalScale } = torusRadii(width, depth, height, torusTubeRatio({ ...shape, width, depth, height }));
  const { ringSides, tubeSteps } = torusTessellation(shape, width, depth, height);
  const angle = normalizeTorusAngle(shape.torusAngle);
  const cavity = torusCavityRadius(tubeRadius, shape.torusHollow, shape.torusWall);
  const ringAngle = normalizeTorusAngle(shape.torusRingAngle);
  const geometry = torusIsFullSolid(angle, cavity, ringAngle)
    ? torusBaseGeometry(majorRadius, tubeRadius, tubeSteps, ringSides)
    : torusSectionGeometry(majorRadius, tubeRadius, cavity, angle, tubeSteps, ringSides, ringAngle);
  geometry.scale(width / Math.max(0.001, outerDiameter), verticalScale, depth / Math.max(0.001, outerDiameter));
  return geometry;
}

function createBooleanTextGeometry(shape: WorkplaneShape) {
  return textDisplayGeometry(shape);
}

function rawGeometryForShape(shape: WorkplaneShape): THREE.BufferGeometry | null {
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const size = Math.min(width, depth);
  let geometry: THREE.BufferGeometry | null = null;

  // A flared shape (shapeFlare.ts): its outline pushed up and run out at the foot and top, built at its size.
  const flared = createFlaredShapeGeometry(shape);
  if (flared) return flared;

  switch (shape.kind) {
    case "box":
      geometry = shape.radius && shape.radius > 0
        ? new RoundedBoxGeometry(width, height, depth, Math.max(1, shape.steps ?? 10), shape.radius)
        // A box hole with corner relief (Discussion #2296) is its outline pushed up, a circle on each corner.
        : shapeCornerReliefDiameter(shape) > 0
          ? createCornerReliefBoxGeometry(width, height, depth, shapeCornerReliefDiameter(shape))
          // An open frame: an opening cut through the box in all three directions.
          : shapeBoxFrame(shape)
            ? createBoxFrameWithEndsGeometry(width, height, depth, shapeBoxFrame(shape)!)
            : new THREE.BoxGeometry(width, height, depth);
      break;
    case "ruler":
      // Reines Messwerkzeug, keine echte Formgeometrie - derselbe schlichte
      // Quader wie im Live-Viewport (WorkplaneViewport.tsx, case "ruler"),
      // nur ohne die Tick-Textur, die hier fuer Backen/Export nicht gebraucht
      // wird. Fehlte dieser Fall, fiel ein bei 45 Grad gebackenes Lineal auf
      // die falsche "sketch"-Ersatzgeometrie zurueck (Forum: kaputtes Netz
      // nach schraeger Drehung).
      geometry = new THREE.BoxGeometry(width, height, depth);
      break;
    case "cylinder":
    case "ellipse":
      // A slice of a cylinder is the sector of that angle (from twelve o'clock clockwise).
      if (shapeCylinderSlice(shape) !== undefined) {
        geometry = createSectorGeometry({ width, depth, height, sectorAngle: shapeCylinderSlice(shape) });
        break;
      }
      // A cylinder set as a hole may end in a drill point below its bottom (Discussion #621).
      geometry = createPrismGeometry(width, height, depth, roundSideCount(shape.sides, width, depth), shape.segments ?? 1, shapeDrillPointLength(shape));
      break;
    case "sphere":
      geometry = new THREE.SphereGeometry(1, sphereTessellation(shape.steps).widthSegments, sphereTessellation(shape.steps).heightSegments);
      geometry.scale(width / 2, height / 2, depth / 2);
      break;
    case "cone": {
      const baseRadius = shape.baseRadius ?? width / 2;
      geometry = new THREE.CylinderGeometry(shape.topRadius ?? 0, baseRadius, height, roundSideCount(shape.sides, width, depth));
      geometry.scale(1, 1, depth / Math.max(0.001, width));
      break;
    }
    case "pyramid":
      geometry = createPyramidGeometry(width, height, depth, shape.sides ?? 4, shape.topWidth, shape.topDepth, shape.pyramidCentred);
      break;
    case "trapezohedron":
      geometry = createTrapezohedronGeometry(width, height, depth, shape.sides, shape.trapezohedronTopFlat, shape.trapezohedronBottomFlat);
      break;
    case "roof":
      geometry = createBooleanRoofGeometry(width, height, depth);
      break;
    case "roundRoof":
      geometry = createBooleanRoundRoofGeometry(width, height, depth, shape.sides ?? 64);
      break;
    case "halfSphere":
      geometry = createBooleanHalfSphereGeometry(width, height, depth, shape.steps ?? 32);
      break;
    case "paraboloid":
      geometry = createParaboloidGeometry(width, height, depth, shape.steps ?? 32);
      break;
    case "curvedCone":
      geometry = createCurvedConeGeometry(width, height, depth, shape.curvedConeTop, shape.curvedConeBend, roundSideCount(shape.sides, width, depth));
      break;
    case "shapedCylinder":
      geometry = createShapedCylinderGeometry(width, height, depth, shape);
      break;
    case "turningKnob":
      geometry = createTurningKnobGeometry(turningKnobFieldsOf(shape));
      break;
    case "shelfConnector":
      geometry = createShelfConnectorGeometry(shelfConnectorFieldsOf(shape));
      break;
    case "pipeFitting":
      geometry = createPipeFittingGeometry(pipeFittingFieldsOf(shape));
      break;
    case "screwBoss":
      geometry = createScrewBossGeometry({ ...shape, width, depth, height });
      break;
    case "snapFit":
      geometry = createSnapFitGeometry({ ...shape, width, depth, height });
      break;
    case "latch":
      geometry = createLatchGeometry({ ...shape, width, depth, height });
      break;
    case "rib":
      geometry = createRibGeometry({ ...shape, width, depth, height });
      break;
    case "egg":
      geometry = createEggGeometry(shape);
      break;
    case "head":
      geometry = createHeadGeometry(width, height, depth, shape.headCrown, shape.headJaw, shape.headNeck, shape.headTop, roundSideCount(shape.sides, width, depth), shape.headNeckStraight);
      break;
    case "torus":
      geometry = createBooleanTorusGeometry(width, height, depth, shape);
      break;
    case "ring":
    case "tube":
      if (shape.bellCut) {
        geometry = createTubeBellCutGeometry(height, shape.bellCut, roundSideCount(shape.sides, width, depth));
      } else {
        const bellPlan = tubeBellPlan(shape);
        if (bellPlan.active) {
          geometry = createTubeBellGeometry(height, bellPlan, roundSideCount(shape.sides, width, depth));
        } else if (tubeUsesProfiledGeometry(shape)) {
          const { profile, innerProfile } = tubeProfilesOf(shape);
          geometry = createProfiledTubeGeometry(width, height, depth, shape.bevel ?? 4, roundSideCount(shape.sides, width, depth), profile, innerProfile);
        } else {
          geometry = createBooleanHollowCylinderGeometry(width, height, depth, shape.bevel ?? 4, roundSideCount(shape.sides, width, depth));
        }
      }
      break;
    case "star":
      geometry = createStarGeometry({
        width,
        depth,
        height,
        starPoints: shape.starPoints,
        starInnerSize: shape.starInnerSize,
        starOuterFillet: shape.starOuterFillet,
        starInnerFillet: shape.starInnerFillet,
        starQuality: shape.starQuality,
      });
      break;
    case "heart":
      geometry = createHeartGeometry({
        width,
        depth,
        height,
        heartTipFillet: shape.heartTipFillet,
        heartQuality: shape.heartQuality,
        heartTipFront: shape.heartTipFront,
      });
      break;
    case "sector":
      geometry = createSectorGeometry({
        width,
        depth,
        height,
        sectorAngle: shape.sectorAngle,
        sectorInnerDiameter: shape.sectorInnerDiameter,
        sectorEndRadius: shape.sectorEndRadius,
        sides: shape.sides,
      });
      break;
    case "crescent":
      geometry = createCrescentGeometry({
        width,
        depth,
        height,
        crescentThickness: shape.crescentThickness,
        crescentTipFillet: shape.crescentTipFillet,
        crescentQuality: shape.crescentQuality,
      });
      break;
    case "slot":
      geometry = createSlotGeometry({
        width,
        depth,
        height,
        sides: shape.sides,
        slotEndRatio: shape.slotEndRatio,
      });
      break;
    case "counterbore":
    case "countersink":
    case "doubleCountersink":
      geometry = createScrewHoleGeometry({ kind: shape.kind, width, depth, height, screwHoleShaft: shape.screwHoleShaft, screwHoleHeadDepth: shape.screwHoleHeadDepth, screwHoleAngle: shape.screwHoleAngle, screwHoleRecess: shape.screwHoleRecess, screwHoleChamfer: shape.screwHoleChamfer, screwHoleBridge: shape.screwHoleBridge, drillPointAngle: shapeDrillPointAngle(shape), slot: shape.screwHoleSlot, sides: roundSideCount(shape.sides, width, depth) });
      break;
    case "finishingWasher":
      geometry = createFinishingWasherGeometry({ width, depth, height, screwHoleShaft: shape.screwHoleShaft, screwHoleHeadDepth: shape.screwHoleHeadDepth, screwHoleAngle: shape.screwHoleAngle, sides: roundSideCount(shape.sides, width, depth) });
      break;
    case "teardrop":
      geometry = createTeardropGeometry({ width, depth, height, sides: roundSideCount(shape.sides, width, depth) });
      break;
    case "arrow":
      geometry = createArrowGeometry({ width, depth, height, arrowStyle: shape.arrowStyle, arrowShaft: shape.arrowShaft, arrowHead: shape.arrowHead, arrowHeadWidth: shape.arrowHeadWidth, arrowAngle: shape.arrowAngle, arrowDouble: shape.arrowDouble, arrowReverse: shape.arrowReverse });
      break;
    case "keyhole":
      geometry = createKeyholeGeometry({ width, depth, height, keyholeShank: shape.keyholeShank, keyholeLip: shape.keyholeLip, sides: roundSideCount(shape.sides, width, width) });
      break;
    case "port":
      geometry = createPortGeometry({ width, depth, height, cornerFillet: shape.cornerFillet, portProfile: shape.portProfile });
      break;
    case "knurl":
      geometry = createKnurlGeometry({ width, height, knurlPattern: shape.knurlPattern, knurlCount: shape.knurlCount, knurlDepth: shape.knurlDepth, knurlAngle: shape.knurlAngle, knurlChamfer: shape.knurlChamfer });
      break;
    case "vase":
      return null;
    case "hinge":
      geometry = createHingeGeometry({
        width,
        depth,
        height,
        hingeKnuckles: shape.hingeKnuckles,
        hingeKnuckleWidth: shape.hingeKnuckleWidth,
        hingeConeSize: shape.hingeConeSize,
        hingeStyle: shape.hingeStyle,
        hingeSnapGrip: shape.hingeSnapGrip,
        hingeTeardrop: shape.hingeTeardrop,
        hingePinTight: shape.hingePinTight,
        hingePinDiameter: shape.hingePinDiameter,
        hingeLeafThickness: shape.hingeLeafThickness,
        hingeClearance: shape.hingeClearance,
        hingePinless: shape.hingePinless,
        hingeAngle: shape.hingeAngle,
        hingeScrewHoles: shape.hingeScrewHoles,
        hingeScrewDiameter: shape.hingeScrewDiameter,
        hingeScrewSpacing: shape.hingeScrewSpacing,
        hingeScrewAcross: shape.hingeScrewAcross,
        hingeScrewCountersink: shape.hingeScrewCountersink,
        hingeCornerRadius: shape.hingeCornerRadius,
        hingeLeafStyle: shape.hingeLeafStyle,
        hingeScrewHead: shape.hingeScrewHead,
        hingeNutWidth: shape.hingeNutWidth,
        sides: shape.sides,
      });
      break;
    case "gridfinity":
      geometry = createGridfinityGeometry({
        width,
        depth,
        height,
        gridfinityType: shape.gridfinityType,
        gridfinityLip: shape.gridfinityLip,
        gridfinityMagnets: shape.gridfinityMagnets,
        gridfinityMagnetDiameter: shape.gridfinityMagnetDiameter,
        gridfinityMagnetHeight: shape.gridfinityMagnetHeight,
        gridfinityMagnetGap: shape.gridfinityMagnetGap,
        gridfinityMagnetShape: shape.gridfinityMagnetShape,
        gridfinityHalfGrid: shape.gridfinityHalfGrid,
        gridfinityHalfAtEdge: shape.gridfinityHalfAtEdge,
        gridfinityHalfAtEdgeX: shape.gridfinityHalfAtEdgeX,
        gridfinityHalfAtEdgeZ: shape.gridfinityHalfAtEdgeZ,
        gridfinityLargePlate: shape.gridfinityLargePlate,
        gridfinitySwallowtail: shape.gridfinitySwallowtail,
        gridfinitySwallowtailCorners: shape.gridfinitySwallowtailCorners,
        gridfinityTrayRim: shape.gridfinityTrayRim,
        gridfinityClipNotches: shape.gridfinityClipNotches,
        gridfinityHalfCells: shape.gridfinityHalfCells,
        gridfinityPuzzle: shape.gridfinityPuzzle,
        gridfinityPuzzleSides: shape.gridfinityPuzzleSides,
        gridfinityPuzzleFit: shape.gridfinityPuzzleFit,
        gridfinityStrip: shape.gridfinityStrip,
        gridfinityLabelBack: shape.gridfinityLabelBack,
        gridfinityLabelFront: shape.gridfinityLabelFront,
        gridfinityLabelLeft: shape.gridfinityLabelLeft,
        gridfinityLabelRight: shape.gridfinityLabelRight,
        gridfinityLabelBackWidth: shape.gridfinityLabelBackWidth,
        gridfinityLabelBackLength: shape.gridfinityLabelBackLength,
        gridfinityLabelBackOffset: shape.gridfinityLabelBackOffset,
        gridfinityLabelFrontWidth: shape.gridfinityLabelFrontWidth,
        gridfinityLabelFrontLength: shape.gridfinityLabelFrontLength,
        gridfinityLabelFrontOffset: shape.gridfinityLabelFrontOffset,
        gridfinityLabelLeftWidth: shape.gridfinityLabelLeftWidth,
        gridfinityLabelLeftLength: shape.gridfinityLabelLeftLength,
        gridfinityLabelLeftOffset: shape.gridfinityLabelLeftOffset,
        gridfinityLabelRightWidth: shape.gridfinityLabelRightWidth,
        gridfinityLabelRightLength: shape.gridfinityLabelRightLength,
        gridfinityLabelRightOffset: shape.gridfinityLabelRightOffset,
        gridfinityLabelCorner: shape.gridfinityLabelCorner,
        gridfinityLabelCornerSize: shape.gridfinityLabelCornerSize,
        gridfinityLabelSwap: shape.gridfinityLabelSwap,
        gridfinityLabelCatch: shape.gridfinityLabelCatch,
        gridfinityLabelCatchShelf: shape.gridfinityLabelCatchShelf,
        gridfinityLabelCatchWall: shape.gridfinityLabelCatchWall,
        gridfinityLabelOutsideBack: shape.gridfinityLabelOutsideBack,
        gridfinityLabelOutsideFront: shape.gridfinityLabelOutsideFront,
        gridfinityLabelOutsideLeft: shape.gridfinityLabelOutsideLeft,
        gridfinityLabelOutsideRight: shape.gridfinityLabelOutsideRight,
        gridfinityLabelWedgeAngle: shape.gridfinityLabelWedgeAngle,
        gridfinityLabelWedgePullBack: shape.gridfinityLabelWedgePullBack,
        gridfinityLabelWedgePullFront: shape.gridfinityLabelWedgePullFront,
        gridfinityLabelWedgePullLeft: shape.gridfinityLabelWedgePullLeft,
        gridfinityLabelWedgePullRight: shape.gridfinityLabelWedgePullRight,
        gridfinityLabelOutsideLengthBack: shape.gridfinityLabelOutsideLengthBack,
        gridfinityLabelOutsideLengthFront: shape.gridfinityLabelOutsideLengthFront,
        gridfinityLabelOutsideLengthLeft: shape.gridfinityLabelOutsideLengthLeft,
        gridfinityLabelOutsideLengthRight: shape.gridfinityLabelOutsideLengthRight,
        gridfinityLabelOutsideWidthBack: shape.gridfinityLabelOutsideWidthBack,
        gridfinityLabelOutsideWidthFront: shape.gridfinityLabelOutsideWidthFront,
        gridfinityLabelOutsideWidthLeft: shape.gridfinityLabelOutsideWidthLeft,
        gridfinityLabelOutsideWidthRight: shape.gridfinityLabelOutsideWidthRight,
        gridfinityLabelBackText: shape.gridfinityLabelBackText,
        gridfinityLabelFrontText: shape.gridfinityLabelFrontText,
        gridfinityLabelLeftText: shape.gridfinityLabelLeftText,
        gridfinityLabelRightText: shape.gridfinityLabelRightText,
        gridfinityScoopBack: shape.gridfinityScoopBack,
        gridfinityScoopFront: shape.gridfinityScoopFront,
        gridfinityScoopLeft: shape.gridfinityScoopLeft,
        gridfinityScoopRight: shape.gridfinityScoopRight,
        gridfinityScoopRadius: shape.gridfinityScoopRadius,
        gridfinityFloorHeight: shape.gridfinityFloorHeight,
        gridfinityOpenBack: shape.gridfinityOpenBack,
        gridfinityOpenFront: shape.gridfinityOpenFront,
        gridfinityOpenLeft: shape.gridfinityOpenLeft,
        gridfinityOpenRight: shape.gridfinityOpenRight,
        gridfinityLipChamfer: shape.gridfinityLipChamfer,
        gridfinityLipStoppers: shape.gridfinityLipStoppers,
        gridfinityWallThickness: shape.gridfinityWallThickness,
        gridfinityPaddingBack: shape.gridfinityPaddingBack,
        gridfinityPaddingFront: shape.gridfinityPaddingFront,
        gridfinityPaddingLeft: shape.gridfinityPaddingLeft,
        gridfinityPaddingRight: shape.gridfinityPaddingRight,
        gridfinityOverhangBack: shape.gridfinityOverhangBack,
        gridfinityOverhangFront: shape.gridfinityOverhangFront,
        gridfinityOverhangLeft: shape.gridfinityOverhangLeft,
        gridfinityOverhangRight: shape.gridfinityOverhangRight,
        gridfinityOverhangChamfer: shape.gridfinityOverhangChamfer,
        gridfinityOverhangSolid: shape.gridfinityOverhangSolid,
        gridfinityOverhangLipOnGrid: shape.gridfinityOverhangLipOnGrid,
        gridfinityCornerRadius: shape.gridfinityCornerRadius,
        gridfinityBinCornerRadius: shape.gridfinityBinCornerRadius,
        gridfinityCompartmentsX: shape.gridfinityCompartmentsX,
        gridfinityCompartmentsZ: shape.gridfinityCompartmentsZ,
        gridfinityDividerThickness: shape.gridfinityDividerThickness,
        gridfinityDividerHeight: shape.gridfinityDividerHeight,
        gridfinityDividerPositionsX: shape.gridfinityDividerPositionsX,
        gridfinityDividerPositionsZ: shape.gridfinityDividerPositionsZ,
        gridfinityCompartmentLabels: shape.gridfinityCompartmentLabels,
        gridfinityCompartmentSplits: shape.gridfinityCompartmentSplits,
        gridfinityOpenings: shape.gridfinityOpenings,
        gridfinityOpeningCorner: shape.gridfinityOpeningCorner,
        gridfinityOpeningCornerSize: shape.gridfinityOpeningCornerSize,
        gridfinityOutline: shape.gridfinityOutline,
      }, gridfinityLabelLetters({ ...shape, width, depth, height }));
      break;
    case "loft":
      geometry = createLoftGeometry({ ...shape, width, depth, height });
      break;
    case "dovetail":
      geometry = createDovetailGeometry({
        width,
        depth,
        height,
        dovetailNeckWidth: shape.dovetailNeckWidth,
        dovetailClearance: shape.dovetailClearance,
        hole: shape.hole,
      });
      break;
    case "skadis":
      geometry = createSkadisGeometry({
        width,
        depth,
        height,
        skadisClearance: shape.skadisClearance,
        skadisFillet: shape.skadisFillet,
        skadisRound: shape.skadisRound,
        skadisHookStyle: shape.skadisHookStyle,
        skadisArm: shape.skadisArm,
        skadisArmThickness: shape.skadisArmThickness,
        skadisTip: shape.skadisTip,
        skadisOpening: shape.skadisOpening,
        skadisForkGap: shape.skadisForkGap,
        skadisSnapLock: shape.skadisSnapLock,
        skadisPart: shape.skadisPart,
        skadisWall: shape.skadisWall,
        skadisFloor: shape.skadisFloor,
        skadisCornerRadius: shape.skadisCornerRadius,
        skadisBoard: shape.skadisBoard,
        skadisScrewHoles: shape.skadisScrewHoles,
        skadisLabel: shape.skadisLabel,
        skadisLabelWidth: shape.skadisLabelWidth,
        skadisLabelHeight: shape.skadisLabelHeight,
        skadisLabelThickness: shape.skadisLabelThickness,
        skadisNotchLeft: shape.skadisNotchLeft,
        skadisNotchFront: shape.skadisNotchFront,
        skadisNotchRight: shape.skadisNotchRight,
        skadisHookEveryRow: shape.skadisHookEveryRow,
        skadisHookMarks: shape.skadisHookMarks,
        skadisHookCount: shape.skadisHookCount,
        skadisNotchWidth: shape.skadisNotchWidth,
        skadisNotchDepth: shape.skadisNotchDepth,
        skadisSlotChamfer: shape.skadisSlotChamfer,
        skadisSplitBed: shape.skadisSplitBed,
        skadisScrewSpacing: shape.skadisScrewSpacing,
        skadisScrewSize: shape.skadisScrewSize,
        skadisPieceScrews: shape.skadisPieceScrews,
        skadisBoardHooks: shape.skadisBoardHooks,
        skadisDividersX: shape.skadisDividersX,
        skadisDividersZ: shape.skadisDividersZ,
        skadisDividerThickness: shape.skadisDividerThickness,
        skadisDividerHeight: shape.skadisDividerHeight,
        skadisDividerInsert: shape.skadisDividerInsert,
        skadisCompartmentWidths: shape.skadisCompartmentWidths,
        skadisOpenEdges: shape.skadisOpenEdges,
        skadisRailSlot: shape.skadisRailSlot,
        skadisBoardPattern: shape.skadisBoardPattern,
        skadisPatternRib: shape.skadisPatternRib,
        tClipSeatCut: shape.tClipSeatCut,
      });
      break;
    case "gear":
      geometry = createGearGeometry({
        width,
        depth,
        height,
        teeth: shape.teeth,
        toothSize: shape.toothSize,
        toothWidth: shape.toothWidth,
        centerHoleSize: shape.centerHoleSize,
        boreForm: shape.boreForm,
        boreFlat: shape.boreFlat,
        boreTeeth: shape.boreTeeth,
        boreKeyWidth: shape.boreKeyWidth,
        boreClearance: shape.boreClearance,
        boreRotation: shape.boreRotation,
        gearType: shape.gearType,
        gearRim: shape.gearRim,
        helixAngle: shape.helixAngle,
        bevelHelixAngle: shape.bevelHelixAngle,
        ringRackHelixAngle: shape.ringRackHelixAngle,
        ringRackHerringbone: shape.ringRackHerringbone,
        helixQuality: shape.helixQuality,
        gearProfile: shape.gearProfile,
        gearPressureAngle: shape.gearPressureAngle,
        gearBacklash: shape.gearBacklash,
        wormStarts: shape.wormStarts,
        wormDiameterFactor: shape.wormDiameterFactor,
        wormHand: shape.wormHand,
        wormThroated: shape.wormThroated,
        ratchetToothDepth: shape.ratchetToothDepth,
        ratchetDirection: shape.ratchetDirection,
      });
      break;
    case "hirth":
      geometry = createHirthGeometry(width, height, depth, shape);
      break;
    case "patties":
      geometry = createPattiesGeometry(width, height, depth, shape);
      break;
    case "pulley":
      geometry = createPulleyGeometry(shape);
      break;
    case "bearing":
      geometry = createBearingGeometry(shape);
      break;
    case "honeycomb":
      geometry = createHoneycombGeometry({
        width,
        depth,
        height,
        honeycombCellSize: shape.honeycombCellSize,
        honeycombWallThickness: shape.honeycombWallThickness,
        honeycombFrameWidth: shape.honeycombFrameWidth,
      });
      break;
    case "bentTube":
      geometry = createBentTubeGeometry({
        width,
        depth,
        height,
        bentTubeProfile: shape.bentTubeProfile,
        bentTubeInnerProfile: shape.bentTubeInnerProfile,
        bentTubeSize: shape.bentTubeSize,
        bentTubeProfileWidth: shape.bentTubeProfileWidth,
        bentTubeWall: shape.bentTubeWall,
        bentTubeQuality: shape.bentTubeQuality,
        bentTubeSegments: shape.bentTubeSegments,
        bentTubeLid: shape.bentTubeLid,
        bellEnd: shape.bellEnd,
        bellDepth: shape.bellDepth,
        bellClearance: shape.bellClearance,
        channelDovetail: shape.channelDovetail,
        channelDovetailGap: shape.channelDovetailGap,
        channelBranch: shape.channelBranch,
        channelBranchLength: shape.channelBranchLength,
        bellCut: shape.bellCut,
      });
      break;
    case "roundedBox":
      // Made a frame: the frame's bars, its outer upright corners rounded.
      if (shapeBoxFrame(shape)) {
        geometry = createBoxFrameWithEndsGeometry(width, height, depth, shapeBoxFrame(shape)!, shape.roundedBoxQuality ?? DEFAULT_ROUNDED_BOX_QUALITY);
        break;
      }
      geometry = createRoundedBoxGeometry({
        width,
        depth,
        height,
        cornerFillet: shape.cornerFillet,
        cornerFillets: shape.cornerFillets,
        topBottomFillet: shape.topBottomFillet,
        bottomFillet: shape.bottomFillet,
        roundedBoxQuality: shape.roundedBoxQuality,
      });
      break;
    case "thread":
      geometry = createThreadGeometry({
        width,
        depth,
        height,
        threadRole: shape.threadRole,
        threadHead: shape.threadHead,
        threadHand: shape.threadHand,
        threadProfile: shape.threadProfile,
        threadTaper: shape.threadTaper,
        threadDiameter: shape.threadDiameter,
        threadPitch: shape.threadPitch,
        threadClearance: shape.threadClearance,
        threadBoltClearance: shape.threadBoltClearance,
        threadAxialClearance: shape.threadAxialClearance,
        threadStarts: shape.threadStarts,
        threadStartAngle: shape.threadStartAngle,
        threadDepth: shape.threadDepth,
        threadFlankAngle: shape.threadFlankAngle,
        threadQuality: shape.threadQuality,
        threadQualityAuto: shape.threadQualityAuto,
        threadHeadHeight: shape.threadHeadHeight,
        threadChamfer: shape.threadChamfer,
        threadChamferBottom: shape.threadChamferBottom,
        threadHeadChamfer: shape.threadHeadChamfer,
        threadHeadDiameter: shape.threadHeadDiameter,
        threadNutSize: shape.threadNutSize,
        threadWingWidth: shape.threadWingWidth,
        threadKnobLobes: shape.threadKnobLobes,
        threadKnobNotch: shape.threadKnobNotch,
        threadDrive: shape.threadDrive,
        threadDriveSize: shape.threadDriveSize,
        threadDriveDepth: shape.threadDriveDepth,
        threadCollarHeight: shape.threadCollarHeight,
        threadCollarDiameter: shape.threadCollarDiameter,
      });
      break;
    case "spring":
      geometry = createSpringGeometry({
        width,
        depth,
        height,
        springTurns: shape.springTurns,
        springWire: shape.springWire,
        springHand: shape.springHand,
        springQuality: shape.springQuality,
        springForm: shape.springForm,
        springPattern: shape.springPattern,
        springEnds: shape.springEnds,
        springInner: shape.springInner,
      });
      break;
    case "wedge":
      geometry = createBooleanWedgeGeometry(width, height, depth);
      break;
    case "cove":
      geometry = createCoveGeometry(width, height, depth, shape.coveRadius, shape.coveLand);
      break;
    case "archPart":
      // As a body for the other tools: the pieces joined, without the open bits the kernel could not take.
      geometry = createArchPartGeometry(shape, false);
      break;
    case "windowFrame":
      geometry = createWindowFrameGeometry({ ...shape, width, depth, height });
      break;
    case "profileBar":
      geometry = createProfileBarGeometry({ ...shape, width, depth, height });
      break;
    case "corrugatedSheet":
      geometry = createCorrugatedSheetGeometry({ ...shape, width, depth, height });
      break;
    case "gemstone":
      geometry = createGemstoneGeometry({ ...shape, width, depth, height });
      break;
    case "vesaPlate":
      geometry = createVesaPlateGeometry({ ...shape, width, depth, height });
      break;
    case "pipeClamp":
      geometry = createPipeClampGeometry({ ...shape, width, depth, height });
      break;
    case "cagedLadder":
      geometry = createCagedLadderGeometry({ ...shape, width, depth, height });
      break;
    case "houseRoof":
      geometry = createHouseRoofGeometry({ ...shape, width, depth, height });
      break;
    case "marbleTrack":
      geometry = createMarbleTrackGeometry({ ...shape, width, depth, height });
      break;
    case "entryStairs":
      geometry = createEntryStairsGeometry({ ...shape, width, depth, height });
      break;
    case "gratingPlatform":
      geometry = createGratingPlatformGeometry({ ...shape, width, depth, height });
      break;
    case "latticeTower":
      geometry = createLatticeTowerGeometry({ ...shape, width, depth, height });
      break;
    case "panelScale":
      geometry = createPanelScaleGeometry({ ...shape, width, depth, height });
      break;
    case "tyre":
      geometry = createTyreGeometry({ ...shape, width, depth, height });
      break;
    case "rim":
      geometry = createRimGeometry({ ...shape, width, depth, height });
      break;
    case "brick":
      geometry = createBrickGeometry({ ...shape, width, depth, height });
      break;
    case "braille":
      geometry = createBrailleGeometry({ ...shape, width, depth, height });
      break;
    case "pictureFrame":
      geometry = createPictureFrameGeometry(shape);
      break;
    // Without its light: the body, whatever the view shows.
    case "lithophane":
      geometry = createLithophaneGeometry({ ...shape, lithophane: { ...shape.lithophane, glow: false } });
      break;
    case "lithophaneStand":
      geometry = createLithophaneStandGeometry(shape);
      break;
    case "polygon":
      geometry = (shape.cornerFillet ?? 0) > 0
        ? createRoundedPolygonGeometry(width, height, depth, shape.sides ?? 6, shape.cornerFillet ?? 0, Boolean(shape.polygonFlat))
        : createPrismGeometry(width, height, depth, shape.sides ?? 6, 1, 0, polygonFlatAngle(shape.sides, shape.polygonFlat));
      break;
    case "icosahedron":
      geometry = new THREE.IcosahedronGeometry(size / 2, 1);
      geometry.translate(0, height / 2, 0);
      break;
    case "text":
      geometry = createBooleanTextGeometry(shape);
      break;
    case "scribble":
      geometry = new THREE.TorusKnotGeometry(size * 0.22, size * 0.055, 120, 12);
      geometry.translate(0, height / 2, 0);
      break;
    case "sketch":
    default:
      geometry = new THREE.BoxGeometry(size, Math.max(3, height * 0.35), size * 0.72);
      break;
  }

  return geometry;
}

function rawPositionsToMeshData(name: string, rawPositions: Float32Array | number[], indices: number[] | null = null): MeshData {
  const pos = rawPositions instanceof Float32Array ? rawPositions : Float32Array.from(rawPositions);
  const count = indices ? indices.length : Math.floor(pos.length / 3);
  if (count === 0) return { name, vertices: [], faces: [] };
  let minY = Number.POSITIVE_INFINITY;
  if (indices) {
    for (let i = 0; i < count; i += 1) {
      const y = pos[indices[i] * 3 + 1];
      if (y < minY) minY = y;
    }
  } else {
    for (let i = 1; i < count * 3; i += 3) {
      const y = pos[i];
      if (y < minY) minY = y;
    }
  }
  const shiftY = Number.isFinite(minY) && Math.abs(minY) > 0.000001 ? -minY : 0;
  const zero = shiftY === 0 ? -0 : 0;
  const vertices: Vec3[] = new Array(count);
  if (indices) {
    for (let i = 0; i < count; i += 1) {
      const at = indices[i] * 3;
      const y = pos[at + 1];
      vertices[i] = [pos[at] + zero, shiftY === 0 ? y : Math.fround(y + shiftY), pos[at + 2] + zero];
    }
  } else {
    for (let i = 0; i < count; i += 1) {
      const at = i * 3;
      const y = pos[at + 1];
      vertices[i] = [pos[at] + zero, shiftY === 0 ? y : Math.fround(y + shiftY), pos[at + 2] + zero];
    }
  }
  const faceCount = Math.floor(count / 3);
  const faces: [number, number, number][] = new Array(faceCount);
  for (let f = 0, i = 0; f < faceCount; f += 1, i += 3) {
    faces[f] = [i, i + 1, i + 2];
  }
  return { name, vertices, faces };
}

/** A closed mesh as it is, its corners shared: a fine one is a sixth of what it would be with corners for every triangle. */
function indexedMeshData(name: string, positions: Float32Array, indices: Uint32Array): MeshData {
  const vertices: Vec3[] = new Array(positions.length / 3);
  for (let i = 0; i < vertices.length; i += 1) vertices[i] = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
  const faces: [number, number, number][] = new Array(indices.length / 3);
  for (let i = 0; i < faces.length; i += 1) faces[i] = [indices[i * 3], indices[i * 3 + 1], indices[i * 3 + 2]];
  return { name, vertices, faces };
}

function geometryMeshForShape(shape: WorkplaneShape): MeshData | null {
  if (!shapeFlare(shape)) {
    if (shape.kind === "vase") {
      const width = shapeWidth(shape);
      const depth = shapeDepth(shape);
      const height = shape.height;
      // The triangles as they are: the shaded geometry's normals cost twice the vase itself here, for nothing.
      const { vertices: meshVerts, indices } = fittedVaseMesh({ width, depth, height, vase: shape.vase });
      const vertices: Vec3[] = [];
      const faces: [number, number, number][] = [];
      for (let i = 0; i + 2 < indices.length; i += 3) {
        const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
        const base = vertices.length;
        vertices.push(
          [meshVerts[a], meshVerts[a + 1], meshVerts[a + 2]],
          [meshVerts[b], meshVerts[b + 1], meshVerts[b + 2]],
          [meshVerts[c], meshVerts[c + 1], meshVerts[c + 2]],
        );
        faces.push([base, base + 1, base + 2]);
      }
      return { name: sanitizeName(shape.name), vertices, faces };
    }
    if (shape.kind === "panelScale") {
      const width = shapeWidth(shape);
      const depth = shapeDepth(shape);
      return rawPositionsToMeshData(sanitizeName(shape.name), panelScaleTriangles({ ...shape, width, depth, height: shape.height }));
    }
    if (shape.kind === "tyre" || shape.kind === "rim") {
      // A tyre's and a rim's triangles as the kernel joined them (Discussion #2875), not through the view's rounded normals.
      return rawPositionsToMeshData(sanitizeName(shape.name), wheelTriangles(shape.kind, { ...shape, width: shapeWidth(shape), depth: shapeDepth(shape), height: shape.height }));
    }
    if (shape.kind === "lithophane" || shape.kind === "lithophaneStand") {
      const { positions, indices } = shape.kind === "lithophane" ? lithophaneMesh(shape) : lithophaneStandMesh(shape);
      return indexedMeshData(sanitizeName(shape.name), positions, indices);
    }
    if (shape.kind === "pipeFitting") {
      const { positions, indices } = pipeFittingRawMesh(pipeFittingFieldsOf(shape));
      return rawPositionsToMeshData(sanitizeName(shape.name), positions, indices);
    }
    if (shape.kind === "egg") {
      const { positions, indices } = eggRawMesh(shape);
      return rawPositionsToMeshData(sanitizeName(shape.name), positions, indices);
    }
  }
  const geometry = rawGeometryForShape(shape);
  return geometry ? bufferGeometryToMeshData(sanitizeName(shape.name), geometry) : null;
}

/**
 * How far a mesh reaches along a direction: the largest dot product of its vertices with it,
 * -Infinity for none. A loop, because spreading a big import's vertices into Math.max overflows
 * the call stack (about 100,000 values).
 */
export function meshReachAlong(mesh: Pick<MeshData, "vertices">, direction: { x: number; y: number; z: number }) {
  let reach = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    const along = x * direction.x + y * direction.y + z * direction.z;
    if (along > reach) reach = along;
  }
  return reach;
}

/**
 * A thread inside a group, at the size the group's stretch gives it, in the group's own frame: its width, height and
 * depth stretch by the length each of its own axes gets (a thread lying on its side has them on other axes), and its
 * place stretches with the group. The same sizes Ungroup gives it, so the group shows what opening it would.
 */
export function groupedThreadAtStretch(thread: WorkplaneShape, [sx, sy, sz]: readonly [number, number, number]): WorkplaneShape {
  const quaternion = quaternionForShape(thread);
  const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
    .map((axis) => axis.applyQuaternion(quaternion).toArray() as [number, number, number]) as [[number, number, number], [number, number, number], [number, number, number]];
  const part = groupedPartSizeScale(axes, [sx, sy, sz]);
  const width = shapeWidth(thread) * part.width;
  const depth = shapeDepth(thread) * part.depth;
  const height = thread.height * part.height;
  return canonicalizeShape({
    ...thread,
    x: thread.x * sx,
    z: thread.z * sz,
    elevation: ((thread.elevation ?? 0) + thread.height / 2) * sy - height / 2,
    width,
    depth,
    height,
    size: resizedShapeSize(width, depth),
  });
}

const cutterMeshPads = new WeakMap<WorkplaneShape, { y: number; z: number }>();

/**
 * Marks a padded cutter copy so `meshForShape` pads its built local mesh symmetrically along local Y (and
 * optionally local Z) instead of mutating generator dimensions before building the mesh.
 */
export function markCutterMeshPad(shape: WorkplaneShape, y: number, z = 0): WorkplaneShape {
  cutterMeshPads.set(shape, { y, z });
  return shape;
}

function padCutterLocalMesh(mesh: MeshData, shape: WorkplaneShape): MeshData {
  const pad = cutterMeshPads.get(shape);
  if (!pad || mesh.vertices.length === 0) return mesh;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    const [, y, z] = mesh.vertices[i];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const padY = pad.y > 0 && maxY - minY > 1e-6 ? pad.y : 0;
  const padZ = pad.z > 0 && maxZ - minZ > 1e-6 ? pad.z : 0;
  if (padY === 0 && padZ === 0) return mesh;
  const eps = 1e-5;
  // Push only the extreme end faces out by +/-pad so interior sloped features (bearing V-ridge, pulley grooves,
  // Gridfinity socket chamfers, SKÅDIS slots) keep their exact drawn geometry and the padded cutter strictly encloses
  // the original solid without shifting sloped faces inward.
  return {
    ...mesh,
    vertices: mesh.vertices.map(([x, y, z]): Vec3 => [
      x,
      padY === 0 ? y : y <= minY + eps ? y - padY : y >= maxY - eps ? y + padY : y,
      padZ === 0 ? z : z <= minZ + eps ? z - padZ : z >= maxZ - eps ? z + padZ : z,
    ]),
  };
}

/** A group's content (groupedContentMesh) with the group's own taper, twist, slope and placement. */
function placedGroupMesh(shape: WorkplaneShape, content: MeshData): MeshData {
  // A bundle's holes are not part of its body (they cut nothing of it), but its taper or twist still runs over the
  // whole bundle, holes included, as the view draws its parts.
  const frame = bundleLeavesOutHoles(shape) && (shapeHasTaper(shape) || shapeHasExtrudeDeform(shape))
    ? deformFrameOf(groupedContentMesh(shape, true).vertices)
    : undefined;
  return transformMesh(content, shape, frame);
}

/**
 * The mesh meshForShape gives, and where the corners of each body in it lie, from the one pass that builds it. A group
 * is taken apart where `isPile` says that its mesh is the skins of `children` piled up; so are the groups in it. One
 * that a twist or a slope cuts into bands is one body: that joins corners of different parts, which no longer lie in a row.
 */
export function meshWithPileRanges(
  shape: WorkplaneShape,
  isPile: (shape: WorkplaneShape, children: readonly WorkplaneShape[]) => boolean,
): { mesh: MeshData; ranges: Array<{ start: number; end: number }> } {
  const asOne = (mesh: MeshData) => ({ mesh, ranges: [{ start: 0, end: mesh.vertices.length }] });
  const imported = shape.kind === "mesh" && shape.importedMesh;
  if (imported || !shape.groupedShapes?.length || !isPile(shape, groupedContentChildren(shape, false))) return asOne(meshForShape(shape));
  const ranges: Array<{ start: number; end: number }> = [];
  const own = new Map<MeshData, Array<{ start: number; end: number }>>();
  const content = groupedContentMesh(shape, false, (child) => {
    const built = meshWithPileRanges(child, isPile);
    own.set(built.mesh, built.ranges);
    return built.mesh;
  }, (mesh, at) => own.get(mesh)!.forEach(({ start, end }) => ranges.push({ start: at + start, end: at + end })));
  const mesh = placedGroupMesh(shape, content);
  const cutIntoBands = shapeHasAlongDeform(shape) || (shapeHasExtrudeDeform(shape) && twistBandCount(shape.extrudeTwist ?? 0) > 1);
  return cutIntoBands ? asOne(mesh) : { mesh, ranges };
}

export function meshForShape(shape: WorkplaneShape): MeshData {
  if (shape.kind === "mesh" && shape.importedMesh) {
    return importedMeshForShape(shape);
  }

  if (shape.groupedShapes?.length) return placedGroupMesh(shape, groupedContentMesh(shape));

  const raw = measuringForView() ? drawnWithManifold(() => bodyKey(shape), () => unplacedMesh(shape)) : madeWhole(() => unplacedMesh(shape));
  return transformMesh(padCutterLocalMesh(raw, shape), shape);
}

/** A body's mesh before it is put in its place, kept (rememberUnplacedMesh) or built. */
function unplacedMesh(shape: WorkplaneShape, copyFaces = true): MeshData {
  const cached = cachedUnplacedMesh(shape);
  if (cached) return copyFaces ? { name: sanitizeName(shape.name), vertices: cached.vertices, faces: cached.faces.map(([a, b, c]) => [a, b, c]) } : cached;
  const giveUps = manifoldGiveUps();
  const raw =
    geometryMeshForShape(shape) ??
    (shape.kind === "cylinder" || shape.kind === "ellipse" || shape.kind === "tube" || shape.kind === "ring" || shape.kind === "torus"
      ? cylinderMesh(shape, shape.sides ?? 96)
      : shape.kind === "cone"
        ? cylinderMesh(shape, shape.sides ?? 96, shape.baseRadius ? (shape.topRadius ?? 0) / shape.baseRadius : 0)
        : shape.kind === "sphere" || shape.kind === "halfSphere"
          ? sphereMesh(shape)
          : shape.kind === "pyramid"
            ? cylinderMesh(shape, shape.sides ?? 4, 0)
            : boxMesh(shape));
  rememberUnplacedMesh(shape, raw, measuresStandIns() || manifoldGiveUps() !== giveUps);
  return raw;
}

/**
 * The mesh meshForShape gave for a building part, or a group with one in it, while its pieces were joined in the older way
 * `join`; null where it is the same today, for any other shape, and for a body that keeps a mesh of its own
 * (archPartFormerTriangles).
 */
export function archPartFormerMesh(shape: WorkplaneShape, join: FormerArchPartJoin): MeshData | null {
  if (shape.importedMesh) return null;
  if (shape.groupedShapes?.length) {
    let changed = false;
    const content = groupedContentMesh(shape, false, (child) => {
      const former = archPartFormerMesh(child, join);
      if (former) changed = true;
      return former ?? meshForShape(child);
    });
    return changed ? placedGroupMesh(shape, content) : null;
  }
  if (shape.kind !== "archPart" || shapeFlare(shape)) return null;
  const triangles = archPartFormerTriangles(shape, join);
  if (!triangles) return null;
  return transformMesh(padCutterLocalMesh(bufferGeometryToMeshData(sanitizeName(shape.name), createArchPartGeometry(shape, false, triangles)), shape), shape);
}

/**
 * Whether the body of a solid bundle leaves its holes out: they cut nothing of it (the export writes its parts on
 * their own), so a cut, a hull or an intersection with the bundle must not take them for solid. A bundle that is a
 * hole itself keeps its holes, and one of holes only keeps them too, rather than coming out as no body at all.
 */
function bundleLeavesOutHoles(shape: WorkplaneShape): boolean {
  if (shape.hole || shape.groupOperation !== "bundle") return false;
  const shown = (shape.groupedShapes ?? []).filter((child) => !child.hidden);
  return shown.some((child) => child.hole) && shown.some((child) => !child.hole);
}

/**
 * A body as its frame takes it: a bundle with its holes, a bundle inside it too, as its box and the selection frame
 * show it. Aligning, dropping and snapping measure this, so a hole that reaches past a bundle's solids still counts.
 */
export function framingMeshForShape(shape: WorkplaneShape): MeshData {
  if (!(shape.kind === "mesh" && shape.importedMesh) && shape.groupedShapes?.length) return transformMesh(groupedContentMesh(shape, true), shape);
  return meshForShape(shape);
}

/**
 * Visits the world-space corners of a single undeformed shape without putting a mesh of it in place: the plain kinds, whose
 * mesh is quicker written down than built, by their outer corners (held to the mesh by a test), any other by its kept mesh.
 * Returns false when the shape needs the full framingMeshForShape pipeline (deforms, groups, imports, cutter pads).
 */
export function visitFramingShapeVertices(shape: WorkplaneShape, visit: (x: number, y: number, z: number) => void): boolean {
  if (
    (shape.importedMesh?.positions && (shape.kind === "mesh" || shape.importedMesh.positions.length > 0))
    || shape.groupedShapes?.length
    || cutterMeshPads.has(shape)
    || shapeHasExtrudeDeform(shape)
    || shapeHasAlongDeform(shape)
    || shapeHasTaper(shape)
  ) {
    return false;
  }

  const centerY = shape.height / 2;
  const matrix = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
  const m = matrix.elements;
  const m00 = m[0], m01 = m[4], m02 = m[8];
  const m10 = m[1], m11 = m[5], m12 = m[9];
  const m20 = m[2], m21 = m[6], m22 = m[10];
  const tx = shape.x;
  const elev = shape.elevation ?? 0;
  const tz = shape.z;
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);

  const emitLocal = (lx: number, ly: number, lz: number) => {
    const px = lx * mirrorX;
    const py = (ly - centerY) * mirrorY;
    const pz = lz * mirrorZ;
    visit(
      (m00 * px + m01 * py + m02 * pz) + tx,
      (m10 * px + m11 * py + m12 * pz) + elev + centerY,
      (m20 * px + m21 * py + m22 * pz) + tz,
    );
  };

  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;

  // Exact analytical vertex generators for common primitives (matching rawGeometryForShape float32 vertices):
  if (!shapeFlare(shape)) {
    if (shape.kind === "box" && !(shape.radius && shape.radius > 0) && shapeCornerReliefDiameter(shape) <= 0 && !shapeBoxFrame(shape)) {
      const hx = Math.fround(width / 2);
      const hz = Math.fround(depth / 2);
      const topY = Math.fround(height);
      emitLocal(-hx, 0, -hz);
      emitLocal(hx, 0, -hz);
      emitLocal(hx, 0, hz);
      emitLocal(-hx, 0, hz);
      emitLocal(-hx, topY, -hz);
      emitLocal(hx, topY, -hz);
      emitLocal(hx, topY, hz);
      emitLocal(-hx, topY, hz);
      return true;
    }
    if (
      ((shape.kind === "cylinder" || shape.kind === "ellipse") && shapeCylinderSlice(shape) === undefined && shapeDrillPointLength(shape) <= 0)
      || (shape.kind === "polygon" && !(shape.cornerFillet && shape.cornerFillet > 0))
    ) {
      const safeWidth = Math.max(0.001, Number.isFinite(width) ? width : 10);
      const safeHeight = Math.max(0.001, Number.isFinite(height) ? height : 10);
      const safeDepth = Math.max(0.001, Number.isFinite(depth) ? depth : 10);
      const rawSides = shape.kind === "polygon" ? (shape.sides ?? 6) : roundSideCount(shape.sides, width, depth);
      const count = Math.max(3, Math.round(Number.isFinite(rawSides) ? rawSides : 6));
      const angleOffset = shape.kind === "polygon" ? polygonFlatAngle(shape.sides, shape.polygonFlat) : 0;
      const fit = regularPolygonFootprintScale(safeWidth, safeDepth, count, angleOffset);
      const halfH = safeHeight / 2;
      const botY = Math.fround(Math.fround(-halfH) + halfH);
      const topY = Math.fround(Math.fround(halfH) + halfH);
      const shiftY = Math.abs(botY) > 0.000001 ? -botY : 0;
      const y0 = shiftY === 0 ? botY : Math.fround(botY + shiftY);
      const y1 = shiftY === 0 ? topY : Math.fround(topY + shiftY);
      const step = (Math.PI * 2) / count;
      for (let i = 0; i < count; i += 1) {
        const theta = i * step + angleOffset;
        const lx = Math.fround(Math.fround(Math.fround(Math.sin(theta)) * fit.x) + fit.offsetX);
        const lz = Math.fround(Math.fround(Math.fround(Math.cos(theta)) * fit.z) + fit.offsetZ);
        emitLocal(lx, y0, lz);
        emitLocal(lx, y1, lz);
      }
      return true;
    }
    if (shape.kind === "cone" && height > 0) {
      const baseRadius = shape.baseRadius ?? width / 2;
      const topRadius = shape.topRadius ?? 0;
      const zScale = depth / Math.max(0.001, width);
      const count = Math.max(3, Math.round(roundSideCount(shape.sides, width, depth)));
      const halfH = height / 2;
      const botY = Math.fround(-halfH);
      const topY = Math.fround(halfH);
      const shiftY = Math.abs(botY) > 0.000001 ? -botY : 0;
      const y0 = shiftY === 0 ? botY : Math.fround(botY + shiftY);
      const y1 = shiftY === 0 ? topY : Math.fround(topY + shiftY);
      const step = (Math.PI * 2) / count;
      for (let i = 0; i < count; i += 1) {
        const theta = i * step;
        const s = Math.sin(theta);
        const c = Math.cos(theta);
        emitLocal(Math.fround(baseRadius * s), y0, Math.fround(Math.fround(baseRadius * c) * zScale));
        emitLocal(Math.fround(topRadius * s), y1, Math.fround(Math.fround(topRadius * c) * zScale));
      }
      return true;
    }
    if ((shape.kind === "tube" || shape.kind === "ring") && !tubeUsesProfiledGeometry(shape) && !shape.bellCut && !tubeHasActiveBell(shape)) {
      const safeHeight = Math.max(0.001, Number.isFinite(height) ? height : 0.001);
      const outerX = Math.max(0.02, (Number.isFinite(width) ? width : 0.04) / 2);
      const outerZ = Math.max(0.02, (Number.isFinite(depth) ? depth : 0.04) / 2);
      const count = Math.max(12, Math.round(roundSideCount(shape.sides, width, depth)));
      const topY = Math.fround(safeHeight);
      const step = (Math.PI * 2) / count;
      for (let i = 0; i < count; i += 1) {
        const angle = i * step;
        const lx = Math.fround(Math.cos(angle) * outerX);
        const lz = Math.fround(Math.sin(angle) * outerZ);
        emitLocal(lx, 0, lz);
        emitLocal(lx, topY, lz);
      }
      return true;
    }
    if (shape.kind === "corrugatedSheet") {
      const safeDepth = Math.max(0.01, Number.isFinite(depth) ? depth : 60);
      const halfD = safeDepth / 2;
      const loop = corrugatedLoop({ ...shape, width, height });
      if (loop.length === 0) return true;
      let minY = Number.POSITIVE_INFINITY;
      for (let i = 0; i < loop.length; i += 1) {
        const y = Math.fround(loop[i].y);
        minY = Math.min(minY, y);
      }
      const shiftY = Number.isFinite(minY) && Math.abs(minY) > 0.000001 ? -minY : 0;
      const zFront = Math.fround(halfD);
      const zBack = Math.fround(-halfD);
      for (let i = 0; i < loop.length; i += 1) {
        const p = loop[i];
        const lx = Math.fround(p.x);
        const rawY = Math.fround(p.y);
        const ly = shiftY === 0 ? rawY : Math.fround(rawY + shiftY);
        emitLocal(lx, ly, zFront);
        emitLocal(lx, ly, zBack);
      }
      return true;
    }
    if (shape.kind === "profileBar") {
      const safeDepth = Math.max(0.01, Number.isFinite(depth) ? depth : 60);
      const halfD = safeDepth / 2;
      const loops = profileBarLoops({ ...shape, width, height });
      const outer = loops[0];
      if (!outer || outer.length === 0) return true;
      let minY = Number.POSITIVE_INFINITY;
      for (let i = 0; i < outer.length; i += 1) {
        const y = Math.fround(outer[i].y);
        minY = Math.min(minY, y);
      }
      const shiftY = !shape.hole && Number.isFinite(minY) && Math.abs(minY) > 0.000001 ? -minY : 0;
      const zFront = Math.fround(halfD);
      const zBack = Math.fround(-halfD);
      for (let i = 0; i < outer.length; i += 1) {
        const p = outer[i];
        const lx = Math.fround(p.x);
        const rawY = Math.fround(p.y);
        const ly = shiftY === 0 ? rawY : Math.fround(rawY + shiftY);
        emitLocal(lx, ly, zFront);
        emitLocal(lx, ly, zBack);
      }
      return true;
    }
    if (shape.kind === "shapedCylinder") {
      const plan = shapedCylinderPlan({ width, depth, height }, shape);
      if (plan.top === 0 && plan.bottom === 0 && plan.topRim === 0 && plan.bottomRim === 0) {
        const y0 = Math.fround(plan.foot);
        const y1 = Math.fround(plan.edge);
        const shiftY = Math.abs(y0) > 0.000001 ? -y0 : 0;
        const botY = shiftY === 0 ? y0 : Math.fround(y0 + shiftY);
        const topY = shiftY === 0 ? y1 : Math.fround(y1 + shiftY);
        for (let i = 0; i < plan.outer.length; i += 1) {
          const p = plan.outer[i];
          const lx = Math.fround(p.x);
          const lz = Math.fround(p.z);
          emitLocal(lx, botY, lz);
          emitLocal(lx, topY, lz);
        }
        return true;
      }
    }
  }

  // Any other body by its kept or built mesh, as meshForShape takes it: a body turned step by step is built once.
  const { vertices } = measuringForView() ? drawnWithManifold(() => bodyKey(shape), () => unplacedMesh(shape, false)) : madeWhole(() => unplacedMesh(shape, false));
  for (let i = 0; i < vertices.length; i += 1) {
    const vertex = vertices[i];
    emitLocal(vertex[0], vertex[1], vertex[2]);
  }
  return true;
}

/** What a body's mesh is made of, by content, for manifoldGaveUpOn; kept per object, as it is asked for at every measure. */
const bodyKeys = new WeakMap<WorkplaneShape, string>();
/** Large, and not read while the mesh of a body without one of its own is built. */
const NOT_BUILT_FROM = new Set(["cadBrep", "cadBrepFrame", "cadDisplayEdges", "edgeTreatments", "edgeTreatmentHistory", "importedMesh", "formulas", "paint"]);

function bodyKey(shape: WorkplaneShape) {
  let key = bodyKeys.get(shape);
  if (key === undefined) {
    const made = Object.entries(shape).filter(([field, value]) => value !== undefined && !PLACEMENT_FIELDS.has(field) && !NOT_BUILT_FROM.has(field)).sort(([a], [b]) => (a < b ? -1 : 1));
    key = signatureFromSerialized(JSON.stringify(made)).fingerprint;
    bodyKeys.set(shape, key);
  }
  return `measured ${key} ${fontChangeCount()}`;
}

/** The parts groupedContentMesh takes: the visible ones, a solid bundle's holes left out unless `withHoles`. */
function groupedContentChildren(shape: WorkplaneShape, withHoles: boolean) {
  const leaveOutHoles = !withHoles && bundleLeavesOutHoles(shape);
  return (shape.groupedShapes ?? []).filter((child) => !child.hidden && !(leaveOutHoles && child.hole));
}

/**
 * Where each part's vertices lie in groupedContentMesh (and so in the group's own mesh, which keeps their order): the
 * parts in that order, threads last, each with its range. A sketch shows each part's outline from it (#778).
 */
export function groupedContentRanges(shape: WorkplaneShape): { child: WorkplaneShape; start: number; end: number }[] {
  const stretch = groupedContentScale(shape, localGroupBounds(shape.groupedShapes ?? []));
  const children = groupedContentChildren(shape, false);
  const ordered = [...children.filter((child) => child.kind !== "thread"), ...children.filter((child) => child.kind === "thread")];
  let start = 0;
  return ordered.map((child) => {
    const count = meshForShape(child.kind === "thread" ? groupedThreadAtStretch(child, stretch) : child).vertices.length;
    const range = { child, start, end: start + count };
    start += count;
    return range;
  });
}

/**
 * A group's parts in its own frame, stretched to its size, before its own taper, twist and placement (transformMesh).
 * A solid bundle's holes are left out, unless `withHoles` asks for the whole frame (its box, its taper's extent).
 * `meshOf` builds a part, `placed` hears where each part's corners begin, in the order they lie in.
 */
export function groupedContentMesh(
  shape: WorkplaneShape,
  withHoles = false,
  meshOf: (child: WorkplaneShape) => MeshData = withHoles ? framingMeshForShape : meshForShape,
  placed?: (mesh: MeshData, start: number) => void,
): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const children = shape.groupedShapes ?? [];
  const stretch = groupedContentScale(shape, localGroupBounds(children));
  // A thread is not stretched with the group: it is built again at the size the stretch gives it, as Ungroup builds
  // it, so its turns keep their shape instead of coming out squeezed or pulled (Discussion #1066).
  const rebuilt: MeshData[] = [];
  groupedContentChildren(shape, withHoles).forEach((child) => {
    if (child.kind === "thread") {
      rebuilt.push(meshOf(groupedThreadAtStretch(child, stretch)));
      return;
    }
    const mesh = meshOf(child);
    placed?.(mesh, vertices.length);
    appendMeshData(vertices, faces, mesh);
  });
  // Without the stretch, split, export and alignment would see a resized
  // group at the size it had when it was grouped.
  const scaled = scaleGroupedVertices(vertices, stretch);
  rebuilt.forEach((mesh) => {
    placed?.(mesh, scaled.length);
    appendMeshData(scaled, faces, mesh);
  });
  return { name: sanitizeName(shape.name), vertices: scaled, faces };
}

// Moving or turning a spring built it again from scratch, about 300 ms each time it was aligned,
// exported or split. The mesh before transformMesh does not depend on where the shape stands, so
// the last ones are kept and found by the other fields. A text is kept once the fonts are there, with the
// state its letters were built in (fontState). Paint (paint.ts) lies on the mesh and does not change it.
// With them, the marks and switches that leave the body's own mesh as it is: hiding, locking or marking a large mesh
// does not build it again (none of them is read while the mesh is built).
const PLACEMENT_FIELDS = new Set(["id", "name", "nameTyped", "defaultNameOf", "color", "gridfinityLabelColor", "paint", "x", "z", "elevation", "rotation", "rotationX", "rotationZ",
  "breakawayBase", "stencilBridge", "supportRibFor", "moldOf", "locked", "shapeLocked", "hidden", "transparent", "finish", "multicolor", "multicolorFromPaint", "listFolder"]);
// Gone through body after body, a design with one more than are kept finds none of them again: with 24 at most, every look at
// the bounds of 40 bricks built all 40 anew. So the last 24 are kept however large, and more of them while they are small.
const MAX_UNPLACED_MESHES = 2000;
const MAX_LARGE_UNPLACED_MESHES = 24;
const MAX_UNPLACED_MESH_VERTICES = 1_500_000;
const MAX_SMALL_UNPLACED_MESH_VERTICES = 600_000;
/** Kind and size once more beside the body: read off hundreds of bodies with a few hundred fields each, they are slow to find. */
type UnplacedMesh = { kind: string; width: number; depth: number; height: number; shape: WorkplaneShape; mesh: MeshData; fontState: string; forView: boolean };
const unplacedMeshCache: UnplacedMesh[] = [];
let unplacedMeshVertices = 0;

/** Putting a group in a folder of the object list writes the name into its parts too, which leaves the body as it is. */
function sameApartFromListFolder(a: readonly WorkplaneShape[] | undefined, b: readonly WorkplaneShape[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((part, index) => {
    const other = b[index];
    if (part === other) return true;
    const left = part as unknown as Record<string, unknown>;
    const right = other as unknown as Record<string, unknown>;
    return [...new Set([...Object.keys(left), ...Object.keys(right)])].every((key) => key === "listFolder"
      || left[key] === right[key]
      || (key === "groupedShapes" && sameApartFromListFolder(part.groupedShapes, other.groupedShapes)));
  });
}

/** Whether two shapes differ only in where they stand and how they are turned, named and coloured. */
export function sameShapeApartFromPlacement(a: WorkplaneShape, b: WorkplaneShape) {
  if (a === b) return true;
  const left = a as unknown as Record<string, unknown>;
  const right = b as unknown as Record<string, unknown>;
  for (const key in left) {
    if (!PLACEMENT_FIELDS.has(key) && left[key] !== right[key] && !(key === "groupedShapes" && sameApartFromListFolder(a.groupedShapes, b.groupedShapes))) return false;
  }
  for (const key in right) {
    if (!PLACEMENT_FIELDS.has(key) && !(key in left) && right[key] !== undefined) return false;
  }
  return true;
}

/** A bin with letters on its shelves (#1308): built without them until the fonts are there, and anew when its font's letters change (the Japanese face arriving). */
function lettered(shape: WorkplaneShape) {
  return shape.kind === "gridfinity" && gridfinityLabelTextGiven(shape);
}

/**
 * What a body's mesh was built from besides its fields. A bin with letters: the revision of its font's letters.
 * A text (Antigravity round 31; before, it was built again at every move): any font change - its own font, a back
 * text's, the Japanese face arriving all count in fontChangeCount - and whether the kernel was there, as a filled
 * or joined text draws plain letters until it is (textDisplayGeometry).
 */
function unplacedFontState(shape: WorkplaneShape) {
  if (shape.kind === "text") return `${fontChangeCount()}:${loadedManifoldRuntime() ? 1 : 0}`;
  if (shape.kind === "panelScale") return `${textFontsLoaded() ? fontChangeCount() : -1}:${loadedManifoldRuntime() ? 1 : 0}`;
  // A tyre (Discussion #2875): its writing waits for the fonts, its tread for the kernel. A rim: its windows and holes for the kernel.
  if (shape.kind === "tyre") return `${tyreTextState(shape)}:${loadedManifoldRuntime() ? 1 : 0}`;
  if (shape.kind === "rim") return `${loadedManifoldRuntime() ? 1 : 0}`;
  if (shape.kind === "pictureFrame") return `${loadedManifoldRuntime() ? 1 : 0}`;
  if (shape.kind === "braille") return `${loadedManifoldRuntime() ? 1 : 0}:${shape.brailleGrade === "grade2" && typeof shape.brailleCells !== "string" ? (isLiblouisLoaded() ? 1 : 0) : 1}`;
  return lettered(shape) ? String(customFontRevision(shape.gridfinityLabelFont)) : "";
}

function cachedUnplacedMesh(shape: WorkplaneShape) {
  // A text, or a bin with letters, is only kept once the fonts are there (rememberUnplacedMesh), with the state of its letters.
  if (shape.kind === "text" && !textFontsLoaded()) return null;
  if (shape.kind === "panelScale" && shape.panelScaleNumbers !== "none" && !textFontsLoaded()) return null;
  if (shape.kind === "tyre" && tyreTextState(shape) < 0) return null;
  // What was kept while the kernel was away or for the view may be a stand-in, no answer to who asks for the body itself:
  // built anew it says so (madeWhole).
  const forView = measuringForView();
  if (!forView && manifoldFaults() > 0 && !loadedManifoldRuntime()) return null;
  const fontState = unplacedFontState(shape);
  const { kind, width, depth, height } = shape;
  const index = unplacedMeshCache.findIndex((entry) => entry.width === width && entry.depth === depth && entry.height === height && entry.kind === kind
    && (forView || !entry.forView) && entry.fontState === fontState && sameShapeApartFromPlacement(entry.shape, shape));
  if (index < 0) return null;
  const [entry] = unplacedMeshCache.splice(index, 1);
  unplacedMeshCache.push(entry);
  return entry.mesh;
}

function rememberUnplacedMesh(shape: WorkplaneShape, mesh: MeshData, forView: boolean) {
  // A kernel that broke while the body was made left a plain stand-in: seen here, it counts as made without one.
  dropBrokenManifoldRuntime();
  // A building part built before the kernel arrived is its pieces as they are, not yet one body: built again then.
  if (shape.kind === "archPart" && !loadedManifoldRuntime()) return;
  // So are entry stairs (Discussion #2602): their steps, planks, posts and rails overlap until the kernel joins them.
  if (shape.kind === "entryStairs" && !loadedManifoldRuntime()) return;
  // And a grating platform (Discussion #2637): its frame, bars, posts and rails overlap until the kernel joins them.
  if (shape.kind === "gratingPlatform" && !loadedManifoldRuntime()) return;
  // And a caged ladder: its pieces stay unjoined until the kernel joins them.
  if (shape.kind === "cagedLadder" && !loadedManifoldRuntime()) return;
  // And a lattice tower part (Discussion #3211): its rods overlap and its holes are missing until then.
  if (shape.kind === "latticeTower" && !loadedManifoldRuntime()) return;
  // Panel scale (Discussion #2731): needs fonts for numbers and Manifold when the connecting arc is on.
  if (shape.kind === "panelScale" && ((shape.panelScaleArc && !loadedManifoldRuntime()) || (shape.panelScaleNumbers !== "none" && !textFontsLoaded()))) return;
  // And a tyre and a rim (Discussion #2875): before the kernel the tyre is smooth and the rim has no windows; a tyre's writing needs the fonts.
  if ((shape.kind === "tyre" || shape.kind === "rim") && !loadedManifoldRuntime()) return;
  if (shape.kind === "tyre" && tyreTextState(shape) < 0) return;
  // And a hinged or open-wall egg (Discussion #3161): its knuckles/cells need the kernel before caching.
  if (shape.kind === "egg" && (shape.eggParts === "hinge" || eggHasOpenWall(shape)) && !loadedManifoldRuntime()) return;
  // And a double pipe clamp (Discussion #2613): before the kernel only the first ring is drawn.
  if (shape.kind === "pipeClamp" && pipeClampNeedsKernel(shape) && !loadedManifoldRuntime()) return;
  // And a building brick: before the kernel it is a plain block without studs, tubes or hollow.
  if (shape.kind === "brick" && !loadedManifoldRuntime()) return;
  // And a braille plate: before Manifold loads, dots sit on the plate box without a boolean union.
  if (shape.kind === "braille" && !loadedManifoldRuntime()) return;
  // So are a Skadis part, a Gridfinity bin and a box with a frame: before the kernel they are a plain stand-in (no slots,
  // shelves, dividers or round ends), which every later reader of the mesh would have kept (Antigravity round 33).
  if ((shape.kind === "skadis" || shape.kind === "gridfinity" || shape.kind === "box" || shape.kind === "roundedBox") && !loadedManifoldRuntime()) return;
  if (((shape.kind === "text" || lettered(shape)) && !textFontsLoaded()) || mesh.vertices.length > MAX_UNPLACED_MESH_VERTICES) return;
  const cachedShape: WorkplaneShape = { ...shape };
  delete cachedShape.paint;
  const { kind, width, depth, height } = shape;
  unplacedMeshCache.push({ kind, width, depth, height, shape: cachedShape, mesh: { name: mesh.name, vertices: mesh.vertices, faces: mesh.faces.map(([a, b, c]) => [a, b, c]) }, fontState: unplacedFontState(shape), forView });
  unplacedMeshVertices += mesh.vertices.length;
  while (unplacedMeshCache.length > MAX_UNPLACED_MESHES || unplacedMeshVertices > MAX_UNPLACED_MESH_VERTICES
    || (unplacedMeshCache.length > MAX_LARGE_UNPLACED_MESHES && unplacedMeshVertices > MAX_SMALL_UNPLACED_MESH_VERTICES)) {
    unplacedMeshVertices -= unplacedMeshCache.shift()!.mesh.vertices.length;
  }
}

/** For tests: forget the kept meshes. */
export function clearUnplacedMeshCache() {
  unplacedMeshCache.length = 0;
  unplacedMeshVertices = 0;
}

export function appendMeshData(vertices: Vec3[], faces: [number, number, number][], mesh: MeshData) {
  const offset = vertices.length;
  for (let i = 0; i < mesh.vertices.length; i += 1) {
    vertices.push(mesh.vertices[i]);
  }
  for (let i = 0; i < mesh.faces.length; i += 1) {
    const [a, b, c] = mesh.faces[i];
    faces.push([a + offset, b + offset, c + offset]);
  }
}

/**
 * How far from the plate's middle an imported mesh reaches, seen from above, read off its positions in one
 * pass with nothing made per corner, or null for a body this short way does not know: one with a taper, a
 * twist or a slope, which move its corners first (transformMesh). meshForShape gives the same number, but
 * makes an array for every corner and every triangle on the way - ten million small arrays for a million
 * triangles - only for the round plate to read one number off them (printBed.ts roundBedReach). The steps
 * are those of importedMeshForShape and the end of transformMesh; printBed.test.ts holds the two together.
 */
export function importedMeshPlateReach(shape: WorkplaneShape): number | null {
  const mesh = shape.importedMesh;
  if (shape.kind !== "mesh" || !mesh || mesh.positions.length < 9) return null;
  if (shapeHasTaper(shape) || shapeHasExtrudeDeform(shape) || shapeHasAlongDeform(shape)) return null;
  // Stretched to the body's size corner by corner, as forEachImportedMeshWorldPoint does: the array of every stretched
  // corner (36 MB for half a million triangles) is only made where the edges keep their size.
  const preserve = preservesEdgeTreatmentSize(shape);
  const positions = preserve ? resizedImportedMeshPositions(shape) : mesh.positions;
  const scaleWidth = shapeWidth(shape);
  const scaleDepth = shapeDepth(shape);
  const baseWidth = Math.max(0.001, mesh.baseWidth);
  const baseHeight = Math.max(0.001, mesh.baseHeight);
  const baseDepth = Math.max(0.001, mesh.baseDepth);
  const e = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  ).elements;
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  const centerY = shape.height / 2;
  let reach = 0;
  for (let index = 0; index + 2 < positions.length; index += 3) {
    const x = (preserve ? positions[index] : positions[index] * scaleWidth / baseWidth) * mirrorX;
    const y = ((preserve ? positions[index + 1] : positions[index + 1] * shape.height / baseHeight) - centerY) * mirrorY;
    const z = (preserve ? positions[index + 2] : positions[index + 2] * scaleDepth / baseDepth) * mirrorZ;
    const worldX = e[0] * x + e[4] * y + e[8] * z + shape.x;
    const worldZ = e[2] * x + e[6] * y + e[10] * z + shape.z;
    const distance = worldX * worldX + worldZ * worldZ;
    if (distance > reach) reach = distance;
  }
  return Math.sqrt(reach);
}

/**
 * An imported mesh's corners where they stand in the world, one after the other (x, y, z, ...), three corners a
 * triangle, or null for a body this short way does not know (see importedMeshPlateReach). The same numbers as
 * meshForShape's vertices, without an array for every corner and every triangle; a mirrored body's triangles keep
 * their order here, which only matters to who reads which way they face.
 */
export function importedMeshWorldPositions(shape: WorkplaneShape): Float64Array | null {
  const mesh = shape.importedMesh;
  if (shape.kind !== "mesh" || !mesh || mesh.positions.length < 9) return null;
  if (shapeHasTaper(shape) || shapeHasExtrudeDeform(shape) || shapeHasAlongDeform(shape)) return null;
  // Stretched to the body's size corner by corner, as forEachImportedMeshWorldPoint does: the array of every stretched
  // corner (36 MB for half a million triangles) is only made where the edges keep their size.
  const preserve = preservesEdgeTreatmentSize(shape);
  const positions = preserve ? resizedImportedMeshPositions(shape) : mesh.positions;
  const scaleWidth = shapeWidth(shape);
  const scaleDepth = shapeDepth(shape);
  const baseWidth = Math.max(0.001, mesh.baseWidth);
  const baseHeight = Math.max(0.001, mesh.baseHeight);
  const baseDepth = Math.max(0.001, mesh.baseDepth);
  const matrix = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  const centerY = shape.height / 2;
  const count = Math.floor(positions.length / 9) * 9;
  const world = new Float64Array(count);
  const vertex = new THREE.Vector3();
  for (let index = 0; index < count; index += 3) {
    // The very steps of transformMesh, so the numbers are the same to the last bit.
    const x = preserve ? positions[index] : positions[index] * scaleWidth / baseWidth;
    const y = preserve ? positions[index + 1] : positions[index + 1] * shape.height / baseHeight;
    const z = preserve ? positions[index + 2] : positions[index + 2] * scaleDepth / baseDepth;
    vertex.set(x * mirrorX, (y - centerY) * mirrorY, z * mirrorZ).applyMatrix4(matrix);
    world[index] = vertex.x + shape.x;
    world[index + 1] = vertex.y + (shape.elevation ?? 0) + centerY;
    world[index + 2] = vertex.z + shape.z;
  }
  return world;
}

/**
 * Every corner of an imported mesh where it stands in the world, handed to `visit` one after the other with nothing
 * made per corner; false, and nothing visited, for a body this short way does not know (importedMeshWorldPositions).
 * The numbers are meshForShape's to the last bit.
 */
export function forEachImportedMeshWorldPoint(shape: WorkplaneShape, visit: (x: number, y: number, z: number) => void): boolean {
  const mesh = shape.importedMesh;
  if (shape.kind !== "mesh" || !mesh || mesh.positions.length < 9) return false;
  if (shapeHasTaper(shape) || shapeHasExtrudeDeform(shape) || shapeHasAlongDeform(shape)) return false;
  // Stretched to the body's size corner by corner, with resizedImportedCoordinates' own sums: its array of every
  // corner (72 MB for a million triangles) is only made where the edges keep their size, which moves corners otherwise.
  const preserve = preservesEdgeTreatmentSize(shape);
  const positions = preserve ? resizedImportedMeshPositions(shape) : mesh.positions;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const baseWidth = Math.max(0.001, mesh.baseWidth);
  const baseHeight = Math.max(0.001, mesh.baseHeight);
  const baseDepth = Math.max(0.001, mesh.baseDepth);
  const matrix = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(
      THREE.MathUtils.degToRad(shape.rotationX ?? 0),
      THREE.MathUtils.degToRad(meshYawDegrees(shape)),
      THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
      "XYZ",
    ),
  );
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  const centerY = shape.height / 2;
  const count = Math.floor(positions.length / 9) * 9;
  const vertex = new THREE.Vector3();
  for (let index = 0; index < count; index += 3) {
    const x = preserve ? positions[index] : positions[index] * width / baseWidth;
    const y = preserve ? positions[index + 1] : positions[index + 1] * height / baseHeight;
    const z = preserve ? positions[index + 2] : positions[index + 2] * depth / baseDepth;
    vertex.set(x * mirrorX, (y - centerY) * mirrorY, z * mirrorZ).applyMatrix4(matrix);
    visit(vertex.x + shape.x, vertex.y + (shape.elevation ?? 0) + centerY, vertex.z + shape.z);
  }
  return true;
}

/** The box round an import's corners, stretched, mirrored and turned but not yet put in its place, and what it was read for. */
type ImportedTurnedBox = {
  width: number; depth: number; height: number;
  rotationX: number; yaw: number; rotationZ: number;
  mirrorX: number; mirrorY: number; mirrorZ: number;
  box: Cuboid;
};

/**
 * The last such boxes of every imported mesh, newest last: a body that is only moved, lifted or recoloured keeps
 * its box. A list, as copies of one import share its mesh: a left and a mirrored right part, or four parts turned
 * round a circle, took each other's single box and measured every corner again at each look (Antigravity round 31).
 */
const importedTurnedBoxes = new WeakMap<object, ImportedTurnedBox[]>();
// Room for a box per copy of one import: past this, copies turned each their own way read every corner at each look again.
const MAX_TURNED_BOXES_PER_MESH = 64;

/** The box round an import's stored corners themselves, read once per mesh (Antigravity round 40). */
const importedRawBoxes = new WeakMap<object, Cuboid>();

function importedRawBox(positions: ArrayLike<number>, count: number, mesh: object): Cuboid {
  const kept = importedRawBoxes.get(mesh);
  if (kept) return kept;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < count; index += 3) {
    minX = Math.min(minX, positions[index]);
    minY = Math.min(minY, positions[index + 1]);
    minZ = Math.min(minZ, positions[index + 2]);
    maxX = Math.max(maxX, positions[index]);
    maxY = Math.max(maxY, positions[index + 1]);
    maxZ = Math.max(maxZ, positions[index + 2]);
  }
  const box = { minX, maxX, minY, maxY, minZ, maxZ };
  importedRawBoxes.set(mesh, box);
  return box;
}

/**
 * The box round an import's corners before the body's place is added to them (forEachImportedMeshWorldPoint without
 * its last sums), or null for a body that short way does not know or whose edges keep their size. Adding the place
 * to its six numbers gives the box of the placed corners to the last bit, a sum being no smaller for a larger number;
 * so one pass over the corners serves until the body is stretched, mirrored or turned: a million triangles took
 * 160 ms for every step of a lift, with the body's position shown beside it.
 */
function importedMeshTurnedBox(shape: WorkplaneShape): Cuboid | null {
  const mesh = shape.importedMesh;
  if (shape.kind !== "mesh" || !mesh || mesh.positions.length < 9) return null;
  if (shapeHasTaper(shape) || shapeHasExtrudeDeform(shape) || shapeHasAlongDeform(shape) || preservesEdgeTreatmentSize(shape)) return null;
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const rotationX = shape.rotationX ?? 0;
  const yaw = meshYawDegrees(shape);
  const rotationZ = shape.rotationZ ?? 0;
  const mirrorX = mirrorSign(shape.mirrorX);
  const mirrorY = mirrorSign(shape.mirrorY);
  const mirrorZ = mirrorSign(shape.mirrorZ);
  let keptList = importedTurnedBoxes.get(mesh);
  if (!keptList) {
    keptList = [];
    importedTurnedBoxes.set(mesh, keptList);
  }
  for (let index = keptList.length - 1; index >= 0; index -= 1) {
    const kept = keptList[index];
    if (
      kept.width === width && kept.depth === depth && kept.height === height
      && kept.rotationX === rotationX && kept.yaw === yaw && kept.rotationZ === rotationZ
      && kept.mirrorX === mirrorX && kept.mirrorY === mirrorY && kept.mirrorZ === mirrorZ
    ) {
      if (index !== keptList.length - 1) keptList.push(...keptList.splice(index, 1));
      return kept.box;
    }
  }
  const positions = mesh.positions;
  const baseWidth = Math.max(0.001, mesh.baseWidth);
  const baseHeight = Math.max(0.001, mesh.baseHeight);
  const baseDepth = Math.max(0.001, mesh.baseDepth);
  const centerY = height / 2;
  const count = Math.floor(positions.length / 9) * 9;
  // Not turned: stretching and mirroring keep the order of the corners along each axis, each step below rounding the
  // same way for every corner, so the box of the stored corners, stretched and mirrored with the very same sums, is the
  // box the loop below reads (Antigravity round 40). A million triangles read every corner at each step of a resize.
  if (rotationX === 0 && yaw === 0 && rotationZ === 0 && width > 0 && height > 0 && depth > 0) {
    const raw = importedRawBox(positions, count, mesh);
    const alongX = (value: number) => value * width / baseWidth;
    const alongY = (value: number) => value * height / baseHeight - centerY;
    const alongZ = (value: number) => value * depth / baseDepth;
    return {
      minX: mirrorX > 0 ? alongX(raw.minX) : alongX(raw.maxX) * mirrorX,
      maxX: mirrorX > 0 ? alongX(raw.maxX) : alongX(raw.minX) * mirrorX,
      minY: mirrorY > 0 ? alongY(raw.minY) : alongY(raw.maxY) * mirrorY,
      maxY: mirrorY > 0 ? alongY(raw.maxY) : alongY(raw.minY) * mirrorY,
      minZ: mirrorZ > 0 ? alongZ(raw.minZ) : alongZ(raw.maxZ) * mirrorZ,
      maxZ: mirrorZ > 0 ? alongZ(raw.maxZ) : alongZ(raw.minZ) * mirrorZ,
    };
  }
  const matrix = new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(THREE.MathUtils.degToRad(rotationX), THREE.MathUtils.degToRad(yaw), THREE.MathUtils.degToRad(rotationZ), "XYZ"),
  );
  const vertex = new THREE.Vector3();
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < count; index += 3) {
    // The very steps of forEachImportedMeshWorldPoint.
    vertex.set(positions[index] * width / baseWidth * mirrorX, (positions[index + 1] * height / baseHeight - centerY) * mirrorY, positions[index + 2] * depth / baseDepth * mirrorZ).applyMatrix4(matrix);
    minX = Math.min(minX, vertex.x);
    minY = Math.min(minY, vertex.y);
    minZ = Math.min(minZ, vertex.z);
    maxX = Math.max(maxX, vertex.x);
    maxY = Math.max(maxY, vertex.y);
    maxZ = Math.max(maxZ, vertex.z);
  }
  const box = { minX, maxX, minY, maxY, minZ, maxZ };
  keptList.push({ width, depth, height, rotationX, yaw, rotationZ, mirrorX, mirrorY, mirrorZ, box });
  if (keptList.length > MAX_TURNED_BOXES_PER_MESH) keptList.shift();
  return box;
}

/** Every corner of a body's mesh in the world: an import read in place, every other body through meshForShape. */
export function forEachShapeWorldPoint(shape: WorkplaneShape, visit: (x: number, y: number, z: number) => void) {
  if (forEachImportedMeshWorldPoint(shape, visit)) return;
  const vertices = meshForShape(shape).vertices;
  for (let index = 0; index < vertices.length; index += 1) visit(vertices[index][0], vertices[index][1], vertices[index][2]);
}

function importedMeshForShape(shape: WorkplaneShape, frame?: DeformFrame): MeshData {
  const mesh = shape.importedMesh;
  if (!mesh || mesh.positions.length < 9) {
    return transformMesh(boxMesh(shape), shape);
  }

  const resizedPositions = resizedImportedMeshPositions(shape);
  const vertices: Vec3[] = [];
  for (let i = 0; i < resizedPositions.length; i += 3) {
    vertices.push([resizedPositions[i], resizedPositions[i + 1], resizedPositions[i + 2]]);
  }

  const faces: [number, number, number][] = [];
  for (let i = 0; i + 2 < vertices.length; i += 3) {
    faces.push([i, i + 1, i + 2]);
  }

  return transformMesh({ name: sanitizeName(shape.name), vertices, faces }, shape, frame);
}

type TwistedFaceCountEntry = { width: number; depth: number; height: number; twist: number; preserve: boolean; count: number | null };
const twistedFaceCounts = new WeakMap<object, TwistedFaceCountEntry[]>();
const MAX_TWISTED_COUNTS_PER_MESH = 16;

function cachedTwistedFaceCount(shape: WorkplaneShape): { hit: boolean; count: number | null } {
  const mesh = shape.importedMesh;
  if (!mesh) return { hit: false, count: null };
  const list = twistedFaceCounts.get(mesh);
  if (!list) return { hit: false, count: null };
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const twist = shape.extrudeTwist ?? 0;
  const preserve = preservesEdgeTreatmentSize(shape);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const entry = list[i];
    if (entry.width === width && entry.depth === depth && entry.height === height && entry.twist === twist && entry.preserve === preserve) {
      if (i !== list.length - 1) list.push(...list.splice(i, 1));
      return { hit: true, count: entry.count };
    }
  }
  return { hit: false, count: null };
}

function storeTwistedFaceCount(shape: WorkplaneShape, count: number | null) {
  const mesh = shape.importedMesh;
  if (!mesh) return;
  let list = twistedFaceCounts.get(mesh);
  if (!list) {
    list = [];
    twistedFaceCounts.set(mesh, list);
  }
  const width = shapeWidth(shape);
  const depth = shapeDepth(shape);
  const height = shape.height;
  const twist = shape.extrudeTwist ?? 0;
  const preserve = preservesEdgeTreatmentSize(shape);
  const existing = list.findIndex((entry) => entry.width === width && entry.depth === depth && entry.height === height && entry.twist === twist && entry.preserve === preserve);
  if (existing >= 0) list.splice(existing, 1);
  list.push({ width, depth, height, twist, preserve, count });
  if (list.length > MAX_TWISTED_COUNTS_PER_MESH) list.shift();
}

/**
 * A twisted body of one mesh is cut into bands before it is turned (transformMesh): the triangle of its mesh each face of
 * meshForShape comes from, in their order. Null for a body that is not twisted, whose faces are its triangles.
 */
export function twistedFaceSources(shape: WorkplaneShape): number[] | null {
  if (!shape.importedMesh || !shapeHasExtrudeDeform(shape) || twistBandCount(shape.extrudeTwist ?? 0) <= 1) return null;
  const positions = resizedImportedMeshPositions(shape);
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i + 2 < positions.length; i += 3) vertices.push([positions[i], positions[i + 1], positions[i + 2]]);
  for (let i = 0; i + 2 < vertices.length; i += 3) faces.push([i, i + 1, i + 2]);
  const extent = deformFrameOf(vertices);
  const sources = extent ? meshForTwist(vertices, faces, extent.minY, extent.maxY, shape.extrudeTwist ?? 0).sources : null;
  storeTwistedFaceCount(shape, sources?.length ?? null);
  return sources;
}

/**
 * Number of faces `twistedFaceSources(shape)` produces, cached per imported mesh + size + twist so repeated
 * `showsForeignPaint` checks take O(1) and large twisted meshes skip allocating the sliced mesh.
 */
export function twistedFaceCount(shape: WorkplaneShape): number | null {
  const mesh = shape.importedMesh;
  if (!mesh || !shapeHasExtrudeDeform(shape) || twistBandCount(shape.extrudeTwist ?? 0) <= 1) return null;
  const cached = cachedTwistedFaceCount(shape);
  if (cached.hit) return cached.count;
  const preserve = preservesEdgeTreatmentSize(shape);
  const posLen = Math.floor(mesh.positions.length / 9) * 9;
  if (!preserve && posLen >= 9 && (posLen / 9) * 4 > TWIST_MAX_SUBDIVIDE_FACES) {
    const scaleX = shapeWidth(shape) / Math.max(0.001, mesh.baseWidth);
    const scaleY = shape.height / Math.max(0.001, mesh.baseHeight);
    const scaleZ = shapeDepth(shape) / Math.max(0.001, mesh.baseDepth);
    const raw = importedRawBox(mesh.positions, posLen, mesh);
    const y0 = raw.minY * scaleY;
    const y1 = raw.maxY * scaleY;
    const count = countSlicedFacesForTwist(
      mesh.positions,
      scaleX,
      scaleY,
      scaleZ,
      Math.min(y0, y1),
      Math.max(y0, y1),
      shape.extrudeTwist ?? 0,
    );
    if (count * 4 > TWIST_MAX_SUBDIVIDE_FACES) {
      storeTwistedFaceCount(shape, count);
      return count;
    }
  }
  const count = twistedFaceSources(shape)?.length ?? null;
  storeTwistedFaceCount(shape, count);
  return count;
}

/** An imported mesh that is one piece of a whole, deformed in the frame of that whole (see importedMeshDeformFrame). */
export function importedPieceMesh(shape: WorkplaneShape, frame?: DeformFrame): MeshData {
  return importedMeshForShape(shape, frame);
}

/** The frame taper and twist work in for an imported mesh as it lies (before the deformation). */
export function importedMeshDeformFrame(shape: WorkplaneShape): DeformFrame | undefined {
  if (!shape.importedMesh || shape.importedMesh.positions.length < 9) return undefined;
  const positions = resizedImportedMeshPositions(shape);
  const vertices: Vec3[] = [];
  for (let i = 0; i < positions.length; i += 3) vertices.push([positions[i], positions[i + 1], positions[i + 2]]);
  return deformFrameOf(vertices);
}

/** Tausender trennen, in der gerade eingestellten Sprache. */
export function formatTriangleCount(count: number) {
  return count.toLocaleString(numberLocale());
}

export function shapeAabb(shape: WorkplaneShape): Cuboid {
  const halfWidth = shapeWidth(shape) / 2;
  const halfDepth = shapeDepth(shape) / 2;
  return {
    minX: shape.x - halfWidth,
    maxX: shape.x + halfWidth,
    minY: shape.elevation ?? 0,
    maxY: (shape.elevation ?? 0) + shape.height,
    minZ: shape.z - halfDepth,
    maxZ: shape.z + halfDepth,
  };
}

export function boundsForShapes(shapes: WorkplaneShape[]): Cuboid {
  const bounds = shapes.map(meshAabb);
  return boundsForCuboids(bounds);
}

export function boundsForCuboids(bounds: Cuboid[]): Cuboid {
  return {
    minX: Math.min(...bounds.map((box) => box.minX)),
    maxX: Math.max(...bounds.map((box) => box.maxX)),
    minY: Math.min(...bounds.map((box) => box.minY)),
    maxY: Math.max(...bounds.map((box) => box.maxY)),
    minZ: Math.min(...bounds.map((box) => box.minZ)),
    maxZ: Math.max(...bounds.map((box) => box.maxZ)),
  };
}

/**
 * The box around the real vertices of every shape, also of a wrapped body, which meshAabb measures by its
 * cylinder. A group is shown stretched to its size over the vertices it holds, so it has to be sized by them (#667).
 */
export function boundsForShapesOfVertices(shapes: WorkplaneShape[]): Cuboid {
  return boundsForCuboids(shapes.map((shape) => aabbOfShape(shape, true)));
}

export function meshAabb(shape: WorkplaneShape): Cuboid {
  return aabbOfShape(shape, false);
}

function aabbOfShape(shape: WorkplaneShape, ofVertices: boolean): Cuboid {
  // A wrapped body covers only an arc; its box around the cylinder's axis is what
  // makes "centre on the cylinder" put it on that cylinder's wall (#106). Tipped over, that box no longer stands as the
  // body does, so its corners are turned like any other body's (Antigravity round 39, point 24.1).
  if (shape.cylinderWrap && shape.importedMesh && !ofVertices && !shape.rotationX && !shape.rotationZ) return shapeAabb(shape);

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  const widen = (x: number, y: number, z: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  };
  // An import is read in place: as a mesh of corners and triangles, a million triangles made ten million small
  // arrays for the six numbers of its box, at every alignment, drop and snap. Its box before it is put in its place
  // is kept, and the place added with the sums the corners themselves take.
  const turned = importedMeshTurnedBox(shape);
  if (turned) {
    const centerY = shape.height / 2;
    minX = turned.minX + shape.x;
    maxX = turned.maxX + shape.x;
    minY = turned.minY + (shape.elevation ?? 0) + centerY;
    maxY = turned.maxY + (shape.elevation ?? 0) + centerY;
    minZ = turned.minZ + shape.z;
    maxZ = turned.maxZ + shape.z;
  } else if (!forEachImportedMeshWorldPoint(shape, widen) && !visitFramingShapeVertices(shape, widen)) {
    const mesh = framingMeshForShape(shape);
    if (mesh.vertices.length === 0) {
      return shapeAabb(shape);
    }
    mesh.vertices.forEach(([x, y, z]) => widen(x, y, z));
  }

  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) {
    return shapeAabb(shape);
  }

  return { minX, maxX, minY, maxY, minZ, maxZ };
}

/** Every corner of a body in the world, as its box is measured (boundsForShapesOfVertices): a bundle with its holes. */
export function forEachFramingWorldPoint(shape: WorkplaneShape, visit: (x: number, y: number, z: number) => void) {
  if (forEachImportedMeshWorldPoint(shape, visit)) return;
  for (const [x, y, z] of framingMeshForShape(shape).vertices) visit(x, y, z);
}

export function geometryFromMeshData(mesh: MeshData) {
  const positions: number[] = [];
  mesh.faces.forEach(([ai, bi, ci]) => {
    [mesh.vertices[ai], mesh.vertices[bi], mesh.vertices[ci]].forEach(([x, y, z]) => {
      positions.push(x, y, z);
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function positionsFromGeometryDrawRange(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  if (!position) {
    return [];
  }

  const positions: number[] = [];
  const drawStart = Math.max(0, Math.floor(geometry.drawRange.start || 0));
  if (geometry.index) {
    const index = geometry.index;
    const drawCount = Number.isFinite(geometry.drawRange.count) ? Math.max(0, Math.floor(geometry.drawRange.count)) : index.count - drawStart;
    const end = Math.min(index.count, drawStart + drawCount);
    for (let i = drawStart; i + 2 < end; i += 3) {
      for (let offset = 0; offset < 3; offset += 1) {
        const vertexIndex = index.getX(i + offset);
        positions.push(position.getX(vertexIndex), position.getY(vertexIndex), position.getZ(vertexIndex));
      }
    }
    return positions;
  }

  const drawCount = Number.isFinite(geometry.drawRange.count) ? Math.max(0, Math.floor(geometry.drawRange.count)) : position.count - drawStart;
  const end = Math.min(position.count, drawStart + drawCount);
  for (let i = drawStart; i + 2 < end; i += 3) {
    positions.push(
      position.getX(i),
      position.getY(i),
      position.getZ(i),
      position.getX(i + 1),
      position.getY(i + 1),
      position.getZ(i + 1),
      position.getX(i + 2),
      position.getY(i + 2),
      position.getZ(i + 2),
    );
  }
  return positions;
}

export function boundsForPositions(positions: number[]): Cuboid | null {
  if (positions.length < 9) {
    return null;
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }

  return [minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite) ? { minX, maxX, minY, maxY, minZ, maxZ } : null;
}

export function quantizedPointKey([x, y, z]: Vec3, tolerance: number) {
  return [x, y, z].map((value) => Math.round(value / tolerance)).join(",");
}

function triangleSignature(points: Vec3[], tolerance: number) {
  return points.map((point) => quantizedPointKey(point, tolerance)).sort().join("|");
}

function addSignature(signatures: Map<string, number>, signature: string) {
  signatures.set(signature, (signatures.get(signature) ?? 0) + 1);
}

function meshSignatureMap(mesh: MeshData, tolerance: number) {
  const signatures = new Map<string, number>();
  mesh.faces.forEach(([ai, bi, ci]) => {
    addSignature(signatures, triangleSignature([mesh.vertices[ai], mesh.vertices[bi], mesh.vertices[ci]], tolerance));
  });
  return signatures;
}

function positionsSignatureMap(positions: number[], tolerance: number) {
  const signatures = new Map<string, number>();
  for (let i = 0; i + 8 < positions.length; i += 9) {
    addSignature(
      signatures,
      triangleSignature(
        [
          [positions[i], positions[i + 1], positions[i + 2]],
          [positions[i + 3], positions[i + 4], positions[i + 5]],
          [positions[i + 6], positions[i + 7], positions[i + 8]],
        ],
        tolerance,
      ),
    );
  }
  return signatures;
}

function signatureMapsDiffer(a: Map<string, number>, b: Map<string, number>) {
  if (a.size !== b.size) {
    return true;
  }
  for (const [signature, count] of a) {
    if (b.get(signature) !== count) {
      return true;
    }
  }
  return false;
}

/**
 * The triangles on the grid of `tolerance`, each with its three corners in one order, nine numbers a triangle, and the
 * triangles in one order too: two lists of the same triangles, in any order and starting at any corner, come out alike.
 * Null where a corner is not a finite number, which the texts below compare as they always did.
 */
function sortedGridTriangles(count: number, corner: (triangle: number, index: number) => number, tolerance: number) {
  const grid = new Float64Array(count * 9);
  const point = (at: number, a: number, b: number) => grid[at + a] - grid[at + b] || grid[at + a + 1] - grid[at + b + 1] || grid[at + a + 2] - grid[at + b + 2];
  const swap = (at: number, a: number, b: number) => {
    for (let k = 0; k < 3; k += 1) {
      const kept = grid[at + a + k];
      grid[at + a + k] = grid[at + b + k];
      grid[at + b + k] = kept;
    }
  };
  for (let triangle = 0; triangle < count; triangle += 1) {
    const at = triangle * 9;
    for (let index = 0; index < 9; index += 1) {
      // As quantizedPointKey: `+ 0` makes -0 the 0 its text was.
      const value = Math.round(corner(triangle, index) / tolerance) + 0;
      if (!Number.isFinite(value)) return null;
      grid[at + index] = value;
    }
    if (point(at, 0, 3) > 0) swap(at, 0, 3);
    if (point(at, 3, 6) > 0) swap(at, 3, 6);
    if (point(at, 0, 3) > 0) swap(at, 0, 3);
  }
  const order = new Uint32Array(count);
  for (let triangle = 0; triangle < count; triangle += 1) order[triangle] = triangle;
  order.sort((a, b) => {
    const at = a * 9, bt = b * 9;
    for (let index = 0; index < 9; index += 1) {
      const step = grid[at + index] - grid[bt + index];
      if (step !== 0) return step;
    }
    return 0;
  });
  return { grid, order };
}

export function positionsDifferFromMeshData(positions: number[], mesh: MeshData, tolerance = 0.0005) {
  if (Math.floor(positions.length / 9) !== mesh.faces.length) {
    return true;
  }
  // Numbers on the grid, sorted, instead of a text per corner and per triangle in two maps: the same answer, without
  // four texts and three lists for every triangle.
  const count = mesh.faces.length;
  const ours = sortedGridTriangles(count, (triangle, index) => positions[triangle * 9 + index], tolerance);
  const theirs = sortedGridTriangles(count, (triangle, index) => mesh.vertices[mesh.faces[triangle][Math.floor(index / 3)]][index % 3], tolerance);
  if (!ours || !theirs) return signatureMapsDiffer(positionsSignatureMap(positions, tolerance), meshSignatureMap(mesh, tolerance));
  for (let rank = 0; rank < count; rank += 1) {
    const a = ours.order[rank] * 9, b = theirs.order[rank] * 9;
    for (let index = 0; index < 9; index += 1) if (ours.grid[a + index] !== theirs.grid[b + index]) return true;
  }
  return false;
}

/** The comparison as it was, by a text per triangle; kept for a list with a corner that is not a number, and for the tests. */
export function positionsDifferFromMeshDataByText(positions: number[], mesh: MeshData, tolerance = 0.0005) {
  if (Math.floor(positions.length / 9) !== mesh.faces.length) {
    return true;
  }
  return signatureMapsDiffer(positionsSignatureMap(positions, tolerance), meshSignatureMap(mesh, tolerance));
}

export function geometryDiffersFromMeshData(geometry: THREE.BufferGeometry, mesh: MeshData, tolerance = 0.0005) {
  return positionsDifferFromMeshData(positionsFromGeometryDrawRange(geometry), mesh, tolerance);
}

/**
 * The edges only one triangle uses, each with its middle, in the order they first come: the open rim of a mesh given
 * as triangle corners one after the other. Corners count as one point where `quantizedPointKey` gives them one text.
 * The corners are numbered on the grid and the edges counted in flat lists; a text per corner and an entry per edge
 * took 1.2 s for 300,000 triangles.
 */
export function positionsBoundaryEdges(positions: ArrayLike<number>, tolerance = 0.0005) {
  const triangles = Math.floor(positions.length / 9);
  const { ids } = weldFlatOnGrid(positions, tolerance);
  const table = new EdgeTable(triangles * 3);
  const uses = new Uint8Array(table.capacity);
  // The two corners the edge had when it first came, and the edges in the order they came.
  const from = new Int32Array(table.capacity);
  const to = new Int32Array(table.capacity);
  const order = new Int32Array(triangles * 3);
  let edges = 0;
  for (let triangle = 0; triangle < triangles; triangle += 1) {
    const first = triangle * 3;
    const a = ids[first], b = ids[first + 1], c = ids[first + 2];
    // A triangle with two corners on one point covers nothing and closes nothing (Issue #2195): the kernel leaves one
    // where three fillets meet in a corner, and its edge of no length counted as a gap, so the fillet was refused.
    if (a === b || b === c || c === a) continue;
    for (let corner = 0; corner < 3; corner += 1) {
      const start = first + corner;
      const end = first + (corner + 1) % 3;
      const slot = table.slot(ids[start], ids[end]);
      if (table.added) {
        from[slot] = start;
        to[slot] = end;
        order[edges] = slot;
        edges += 1;
        uses[slot] = 1;
      } else if (uses[slot] === 1) {
        uses[slot] = 2;
      }
    }
  }
  const open: Array<{ count: number; midpoint: Vec3 }> = [];
  for (let edge = 0; edge < edges; edge += 1) {
    const slot = order[edge];
    if (uses[slot] !== 1) continue;
    const a = from[slot] * 3;
    const b = to[slot] * 3;
    open.push({ count: 1, midpoint: [(positions[a] + positions[b]) / 2, (positions[a + 1] + positions[b + 1]) / 2, (positions[a + 2] + positions[b + 2]) / 2] });
  }
  return open;
}

export function meshDataPositions(mesh: MeshData) {
  const positions: number[] = [];
  mesh.faces.forEach(([ai, bi, ci]) => {
    [mesh.vertices[ai], mesh.vertices[bi], mesh.vertices[ci]].forEach(([x, y, z]) => {
      positions.push(x, y, z);
    });
  });
  return positions;
}

export function midpoint(a: Vec3, b: Vec3): Vec3 {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
}

/** Whether a group was resized after it was made, so that it stretches its parts' meshes. */
export function groupIsResized(group: WorkplaneShape): boolean {
  const scale = groupedContentScale(group, localGroupBounds(group.groupedShapes ?? []));
  return scale.some((value) => Math.abs(value - 1) > 1e-6);
}

export function localGroupBounds(children: WorkplaneShape[]): Cuboid {
  return boundsForShapes(children);
}
