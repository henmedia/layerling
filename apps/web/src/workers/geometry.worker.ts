/// <reference lib="webworker" />

import "@/lib/allEnglishSentences";
import type { StretchOptions } from "@/lib/stretchPattern";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";
import { splitBoltForShape, type BoltSplitOptions } from "@/lib/boltSplit";
import { buildMessage } from "@/lib/buildStamp";
import type { AdapterOptions } from "@/lib/adapterOptions";
import { checkClearance, type ClearanceOptions } from "@/lib/clearanceCheck";
import { fitPiece, type FitPair } from "@/lib/fitPiece";
import { adapterForShapes } from "@/lib/adapterBody";
import { articulateShapes, type FlexiLengthWorkspace, type FlexiOptions } from "@/lib/flexiJoints";
import { jigsawOutline, jigsawShapes, type JigsawOptions, type JigsawOutline } from "@/lib/jigsawPuzzle";
import { lidForShapes, lidRoomsForShapes, lidTopForShapes, type LidOptions } from "@/lib/lidTool";
import type { LightLettersSettings, LightOutline } from "@/lib/lightLetters";
import { lightLettersPlan, type LightLayer, type LightTextLine } from "@/lib/lightLettersPlan";
import { lightStackMesh } from "@/lib/lightLettersStack";
import { analyseKeptMoldMaster, analyseMoldForShapes, forgetMoldMaster, moldForShapes, type MoldOptions } from "@/lib/moldTool";
import { checkPrint, type PrintCheckOptions } from "@/lib/printCheck";
import { overhangFigures } from "@/lib/overhangFigures";
import { checkLayers, type LayerCheckOptions } from "@/lib/layerCheck";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { buildBlendShapeFromSelection, buildGroupedShapeFromSelection, type BlendBuildOptions, exportSolidVolume, faceReadPositions, previewSplitConnectors, splitShapeIfCrossed, splitShapeIntoHeightBands } from "@/lib/editorBooleans";
import { analyzeCutGroupLoosePieces, buildLoosePieceHoleShapes, punchPlanWithFilledLooseForGroup, verifyCutLooseCandidate, type VerifyCutLooseCandidateInput } from "@/lib/cutLoosePieces";
import type { SectionPlaneAxis } from "@/lib/sectionView";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { dropBrokenManifoldRuntime, makeOnlyToKeep, manifoldFaults, noteManifoldFault } from "@/lib/manifoldHandle";
import { packValue, packedTransfer, unpackValue, viewTransfer } from "@/lib/geometryTransfer";
import { resultMeshes, type GeometryWorkerRequest, type GeometryWorkerResponse } from "@/lib/geometryWorkerTypes";
import type { HeightColourPlan } from "@/lib/threemfImport";
import { meshExportFile, type MeshExportFormat, type MeshExportOptions } from "@/lib/meshExportFile";
import { prepareImportedMeshDisplay } from "@/lib/importedMeshDisplay";
import { meshHollowPositions, type MeshHollowHow } from "@/lib/meshHollow";
import { meshOffsetPositions } from "@/lib/meshOffset";
import { partColorFaces, type PartColorInput } from "@/lib/partColorFaces";
import { buildSectionMeshes, packSectionMeshes } from "@/lib/sectionMeshes";
import { sectionShellPositions } from "@/lib/sectionShell";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { openWallPositions, type PackedOpenWallMesh, type ShellOpenWall } from "@/lib/shellOpenWall";
import { forgetSimplifySources, simplifyKeptSource, simplifyTrianglePositions, type SimplifyOptions } from "@/lib/meshSimplify";
import { importedShapesFromObj } from "@/lib/objImport";
import { importedShapeFromStl, type MeshPlacement, type StlReadOptions } from "@/lib/stlImport";
import { importedShapesFromStepFile } from "@/lib/stepFileImport";
import { setLanguage } from "@/lib/i18n";
import { loadRepairing } from "@/lib/programFileRepair";
import type { ModelSplitPlane } from "@/lib/modelSplit";
import type { SplitConnectorOptions } from "@/lib/splitConnectors";
import type { SurfaceTextureSettings } from "@/lib/surfaceTexture";
import { looseBricks } from "@/lib/surfaceTextureLooseBricks";
import { ruinedBricks, type RuinBrick, type RuinSettings } from "@/lib/brickRuin";
import { ensureVasePatternMapsForValue } from "@/lib/vasePatternMaps";
import type { ShellEdges, ShellSide, WorkplaneShape } from "@/types/layerling";

/**
 * Groups, cuts, splits, makes flexi links and lids and reads STL and OBJ files off the page, so the editor keeps moving while Manifold works
 * (lib/geometryWorker.ts). The same functions as on the page, with the same arguments.
 */

function post(message: GeometryWorkerResponse, transfer: Transferable[] = []) {
  self.postMessage(message, { transfer });
}

// The first thing the page hears: which build this worker is from (lib/buildStamp.ts).
self.postMessage(buildMessage());

/*
 * One request after the other. The handler awaits (a runtime that loads, the STEP kernel), and a second request run in
 * between would share the kernel's arena with the first: a STEP export's checkpoint and release could take the import's
 * shapes along, and forgetting a kept mould master could delete it under a check still reading it.
 */
let queue: Promise<void> = Promise.resolve();

/** Tasks that read files or forget kept work: they build no body's display mesh, so they need not wait for Manifold. */
const MANIFOLD_FREE_TASKS = new Set<GeometryWorkerRequest["task"]>(["stl", "obj", "step", "simplifyForget", "moldCheckForget", "partColors"]);
makeOnlyToKeep();
self.onmessage = (event: MessageEvent<GeometryWorkerRequest>) => {
  // A request that fails past its own catch (an answer that cannot be sent) must not stop the ones after it.
  queue = queue.then(() => handleRequest(event)).catch(() => undefined);
};

async function handleRequest(event: MessageEvent<GeometryWorkerRequest>) {
  const request = event.data;
  const faultsBefore = manifoldFaults();
  /**
   * Whether Manifold's memory gave out in this task, whatever became of the error: a task may answer in words of its own or
   * with a stand-in. What the worker keeps lies in that memory, so the page replaces it (geometryWorker.ts).
   */
  const kernelLost = () => {
    dropBrokenManifoldRuntime();
    return manifoldFaults() !== faultsBefore;
  };
  try {
    setManifoldAssetBase(request.assetBase);
    await setLanguage(request.language, false);
    const received = new Map<unknown[], number>();
    const args = unpackValue(request.payload, request.buffers, [], received);
    await ensureVasePatternMapsForValue(args);
    // A body's display mesh is built in full (Skadis holes, Gridfinity dividers, frames' round ends) only once
    // Manifold has loaded, and a fresh worker - after a timeout or a called-off request - has not loaded it yet:
    // without this an export, estimate, face read or overhang figure could take the stand-in mesh, and a STEP
    // export would leave a Gridfinity bin out (report round 34, 19). Loaded once per worker; a failed load leaves
    // the task as it was.
    if (!MANIFOLD_FREE_TASKS.has(request.task)) await getManifoldRuntime().catch(() => null);
    let result: unknown;
    if (request.task === "group") {
      const { selected, triangleLimit, checkLoose } = args as { selected: WorkplaneShape[]; triangleLimit: number; checkLoose?: "summary" | "verify" };
      const built = await buildGroupedShapeFromSelection(selected, triangleLimit);
      if (checkLoose && built.group && selected.length >= 2) {
        try {
          result = { ...built, looseSummary: await analyzeCutGroupLoosePieces(selected[0], built.group, selected.slice(1), checkLoose === "verify") };
        } catch (error) {
          // Never let loose-piece analysis break or refuse the cut itself; note any kernel fault so the worker restarts cleanly.
          noteManifoldFault(error);
          result = built;
        }
      } else {
        result = built;
      }
    } else if (request.task === "looseHoles") {
      const { host, group, cutters, singleName, indexedNameTemplate } = args as { host: WorkplaneShape; group: WorkplaneShape; cutters: WorkplaneShape[]; singleName: string; indexedNameTemplate: string };
      result = await buildLoosePieceHoleShapes(host, group, cutters, {
        single: singleName,
        indexed: (index) => indexedNameTemplate.replace("{index}", String(index)),
      });
    } else if (request.task === "punchFillLoose") {
      const { punch, target, group, hole, axis, clearance } = args as { punch: WorkplaneShape; target: WorkplaneShape; group: WorkplaneShape; hole: WorkplaneShape; axis: SectionPlaneAxis; clearance: number };
      result = await punchPlanWithFilledLooseForGroup(punch, target, group, hole, axis, clearance);
    } else if (request.task === "verifyLoose") {
      try {
        result = await verifyCutLooseCandidate(args as VerifyCutLooseCandidateInput);
      } catch (error) {
        noteManifoldFault(error);
        result = false;
      }
    } else if (request.task === "split") {
      const { shape, plane, connectors, stretch, stretchOptions } = args as { shape: WorkplaneShape; plane: Pick<ModelSplitPlane, "axis" | "normal" | "position">; connectors?: SplitConnectorOptions; stretch?: number; stretchOptions?: StretchOptions };
      result = await splitShapeIfCrossed(shape, plane, connectors, stretch, stretchOptions);
    } else if (request.task === "splitConnectors") {
      const { targets, plane, connectors } = args as { targets: WorkplaneShape[]; plane: Pick<ModelSplitPlane, "axis" | "normal" | "position">; connectors: SplitConnectorOptions };
      result = await previewSplitConnectors(targets, plane, connectors);
    } else if (request.task === "flexi") {
      const { targets, options, workspace } = args as { targets: WorkplaneShape[]; options: FlexiOptions; workspace?: FlexiLengthWorkspace };
      result = await articulateShapes(targets, options, workspace);
    } else if (request.task === "jigsaw") {
      const { targets, options, outline, workspace, exactTargets } = args as { targets: WorkplaneShape[]; options: JigsawOptions; outline?: JigsawOutline | null; workspace?: FlexiLengthWorkspace; exactTargets?: WorkplaneShape[] };
      result = await jigsawShapes(targets, options, outline, workspace, exactTargets);
    } else if (request.task === "jigsawOutline") {
      const { targets } = args as { targets: WorkplaneShape[] };
      result = await jigsawOutline(targets);
    } else if (request.task === "sectionShell") {
      const { shape, thickness, open, edges, floor } = args as { shape: WorkplaneShape; thickness: number; open: ShellSide[]; edges: ShellEdges; floor: number | null };
      result = await sectionShellPositions(shape, thickness, open, edges, floor);
    } else if (request.task === "blend") {
      const { selected, triangleLimit, options } = args as { selected: WorkplaneShape[]; triangleLimit: number; options: BlendBuildOptions };
      result = await buildBlendShapeFromSelection(selected, triangleLimit, options);
    } else if (request.task === "adapter") {
      const { targets, options } = args as { targets: WorkplaneShape[]; options: AdapterOptions };
      result = await adapterForShapes(targets, options);
    } else if (request.task === "looseBricks") {
      const { positions, settings } = args as { positions: Float64Array; settings: SurfaceTextureSettings };
      result = looseBricks(await getManifoldRuntime(), positions, settings);
    } else if (request.task === "brickRuin") {
      const { body, bricks, shape, settings } = args as { body: Float64Array; bricks: RuinBrick[]; shape: Float64Array; settings: RuinSettings };
      result = ruinedBricks(await getManifoldRuntime(), body, bricks, shape, settings);
    } else if (request.task === "clearance") {
      const { source, options } = args as { source: WorkplaneShape[]; options: Partial<ClearanceOptions> };
      result = await checkClearance(source, options);
    } else if (request.task === "fitPiece") {
      const { source, pair, options } = args as { source: WorkplaneShape[]; pair: FitPair; options: { size?: number; make?: boolean } };
      result = await fitPiece(source, pair, options);
    } else if (request.task === "printCheck") {
      const { source, options } = args as { source: WorkplaneShape[]; options: Partial<PrintCheckOptions> };
      result = await checkPrint(source, options);
    } else if (request.task === "layerCheck") {
      // Says how far it got, at most every 100 ms, so the panel's bar moves.
      const { source, options } = args as { source: WorkplaneShape[]; options: Partial<LayerCheckOptions> };
      let told = 0;
      result = await checkLayers(source, options, {
        progress: (fraction) => {
          const now = Date.now();
          if (now - told < 100 && fraction < 1) return;
          told = now;
          post({ requestId: request.requestId, progress: fraction });
        },
      });
    } else if (request.task === "lid") {
      const { targets, options, workspace } = args as { targets: WorkplaneShape[]; options: LidOptions; workspace?: WorkplaneWorkspaceSettings };
      result = await lidForShapes(targets, options, workspace);
    } else if (request.task === "mold") {
      const { targets, options, workspace } = args as { targets: WorkplaneShape[]; options: MoldOptions; workspace?: WorkplaneWorkspaceSettings };
      result = await moldForShapes(targets, options, workspace);
    } else if (request.task === "moldCheck") {
      const { targets, masterKey, options } = args as { targets?: WorkplaneShape[]; masterKey?: number; options: MoldOptions };
      // The panel's master is built once and kept under its key: the next check comes without the shapes.
      result = masterKey !== undefined ? await analyseKeptMoldMaster(masterKey, targets, options) : await analyseMoldForShapes(targets ?? [], options);
    } else if (request.task === "moldCheckForget") {
      forgetMoldMaster();
      result = null;
    } else if (request.task === "heightBands") {
      const { shape, plan } = args as { shape: WorkplaneShape; plan: HeightColourPlan };
      result = { parts: await splitShapeIntoHeightBands(shape, plan) };
    } else if (request.task === "colorSplit") {
      const { targets, depth } = args as { targets: WorkplaneShape[]; depth: number };
      result = await splitShapesByColors(targets, depth);
    } else if (request.task === "boltSplit") {
      const { shape, options } = args as { shape: WorkplaneShape; options: Partial<BoltSplitOptions> };
      result = await splitBoltForShape(shape, options);
    } else if (request.task === "overhangFigures") {
      const { shapes, angle } = args as { shapes: WorkplaneShape[]; angle: number };
      result = overhangFigures(shapes, angle);
    } else if (request.task === "lidTop") {
      const { targets } = args as { targets: WorkplaneShape[] };
      result = await lidTopForShapes(targets);
    } else if (request.task === "lidRooms") {
      const { targets } = args as { targets: WorkplaneShape[] };
      result = await lidRoomsForShapes(targets);
    } else if (request.task === "stl") {
      const { fileName, buffer, options } = args as { fileName: string; buffer: ArrayBuffer; options?: StlReadOptions };
      result = importedShapeFromStl(fileName, buffer, options);
    } else if (request.task === "obj") {
      const { fileName, text, mtlSources, placement } = args as { fileName: string; text: string; mtlSources: string[]; placement?: MeshPlacement };
      result = importedShapesFromObj(fileName, text, mtlSources, placement);
    } else if (request.task === "step") {
      // The CAD kernel loads here the first time a STEP file comes; reading a file of 390 parts held the page for 4 s.
      const { fileName, buffer } = args as { fileName: string; buffer: ArrayBuffer };
      result = await importedShapesFromStepFile(fileName, buffer);
    } else if (request.task === "stepExport") {
      // The text, not the Blob: the page hands it on as text anyway.
      const { shapes } = args as { shapes: WorkplaneShape[] };
      const { exportShapesToStep, StepExportEmptyError } = await loadRepairing(() => import("@/lib/stepExport"));
      try {
        const { blob, exportedCount, skipped } = await exportShapesToStep(shapes);
        result = { text: await blob.text(), exportedCount, skipped };
      } catch (error) {
        // An error reaches the page as its name and its words alone: with nothing written, what was left out goes
        // over as an answer, and the page makes the error of it (exportShapesToStepOffThread).
        if (!(error instanceof StepExportEmptyError)) throw error;
        result = { text: "", exportedCount: 0, skipped: error.skipped };
      }
    } else if (request.task === "meshExport") {
      const { shapes, format, title, thumbnail, options } = args as { shapes: WorkplaneShape[]; format: MeshExportFormat; title: string; thumbnail?: Uint8Array; options?: MeshExportOptions };
      result = await meshExportFile(shapes, format, title, thumbnail, options);
    } else if (request.task === "sectionMeshes") {
      const { shapes } = args as { shapes: WorkplaneShape[] };
      result = packSectionMeshes(await buildSectionMeshes(shapes));
    } else if (request.task === "estimate") {
      const { source } = args as { source: WorkplaneShape[] };
      result = await exportSolidVolume(source);
    } else if (request.task === "simplify") {
      const { positions, sourceKey, target, options } = args as { positions?: number[]; sourceKey?: number; target: number; options?: SimplifyOptions };
      // The panel's mesh is read once and kept under its key: the next count comes without the positions.
      result = sourceKey !== undefined ? await simplifyKeptSource(sourceKey, positions, target, options) : await simplifyTrianglePositions(positions ?? [], target, options);
    } else if (request.task === "meshOffset") {
      const { shape, distance, shrink } = args as { shape: WorkplaneShape; distance: number; shrink: boolean };
      result = await meshOffsetPositions(shape, distance, shrink);
    } else if (request.task === "meshHollow") {
      const { shape, wall, openSides, how } = args as { shape: WorkplaneShape; wall: number; openSides: ShellSide[]; how: MeshHollowHow };
      result = await meshHollowPositions(shape, wall, openSides, how);
    } else if (request.task === "openWall") {
      const { outer, outerMesh, hollowed, settings, wall, openSides } = args as { outer: WorkplaneShape | null; outerMesh?: PackedOpenWallMesh; hollowed: WorkplaneShape; settings: ShellOpenWall; wall: number; openSides: ShellSide[] };
      result = await openWallPositions(outer, hollowed, settings, wall, openSides, undefined, outerMesh);
    } else if (request.task === "simplifyPainted") {
      const { shape, positions } = args as { shape: WorkplaneShape; positions: number[] };
      result = simplifiedMeshShape(shape, positions);
    } else if (request.task === "partColors") {
      result = partColorFaces(args as PartColorInput);
    } else if (request.task === "simplifyForget") {
      forgetSimplifySources();
      result = null;
    } else if (request.task === "face") {
      const { shape } = args as { shape: WorkplaneShape };
      result = await faceReadPositions(shape);
    } else if (request.task === "lightLettersPlan") {
      const { settings, outline, textLines } = args as { settings: LightLettersSettings; outline: LightOutline | null; textLines: LightTextLine[] | null };
      result = lightLettersPlan(await getManifoldRuntime(), settings, outline, textLines);
    } else if (request.task === "lightStack") {
      result = lightStackMesh(await getManifoldRuntime(), (args as { layers: LightLayer[] }).layers);
    } else if (request.task === "warm") {
      await getManifoldRuntime();
      result = null;
    } else {
      throw new Error(`Unknown geometry task ${String(request.task)}`);
    }
    // Lists the result took over unchanged go back as references to the page's own arrays.
    const packed = packValue(result, received);
    // The view's geometry of what was made, so the page does not work it out after the answer.
    const transfer: Transferable[] = packedTransfer(packed);
    const displays = resultMeshes(request.task, result).map((mesh) => {
      if (!mesh || mesh.positions.length < 9) return null;
      const prepared = prepareImportedMeshDisplay(mesh);
      transfer.push(...prepared.transfer);
      return prepared.display;
    });
    // A file's bytes or a face read's positions are handed over, not copied: made for this answer and kept nowhere here,
    // unlike what other tasks give back (a simplified mesh stays kept under its key for the next count).
    if (request.task === "meshExport" || request.task === "sectionMeshes" || request.task === "face" || request.task === "partColors") transfer.push(...viewTransfer(result, transfer));
    post({ requestId: request.requestId, ok: true, payload: packed.value, buffers: packed.buffers, displays, ...(kernelLost() ? { kernelLost: true } : {}) }, transfer);
  } catch (error) {
    noteManifoldFault(error);
    post({
      requestId: request.requestId,
      ok: false,
      ...(kernelLost() ? { kernelLost: true } : {}),
      message: error instanceof Error ? error.message : String(error ?? ""),
      name: error instanceof Error ? error.name : "Error",
    });
  }
}
