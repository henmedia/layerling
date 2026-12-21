import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { syncFlushHatchOverlay } from "@/components/workplane/viewportShapeObjects";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

function makeBoxRecord(id: string, x: number, height = 20) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(40, height, 40), new THREE.MeshStandardMaterial());
  mesh.userData.shapeSurface = true;
  mesh.position.y = height / 2;
  group.add(mesh);
  group.position.set(x, 0, 0);
  group.updateMatrixWorld(true);
  const shape = { id, kind: "box", x, z: 0, elevation: 0, width: 40, depth: 40, height } as WorkplaneShape;
  return { shape, object: group };
}

function makeMockThreeState(records: Array<[string, ReturnType<typeof makeBoxRecord>]>) {
  const flushHatchLayer = new THREE.Group();
  flushHatchLayer.name = "FlushHatch";
  return {
    flushHatchLayer,
    shapeRecords: new Map(records),
    officialShapeLayerActive: false,
    sectionPlane: null,
    needsRender: false,
    flushHatchLastSyncMs: 0,
    flushHatchLastDurationMs: 0,
  } as unknown as ThreeState;
}

describe("audit gp24-02: flush hatch stays in sync across drags, cancels, releases, and edge modifier", () => {
  it("clears hatch during preview drag away and restores immediately unthrottled on cancel or release", () => {
    const recA = makeBoxRecord("a", -10, 20);
    const recB = makeBoxRecord("b", 10, 20);
    const state = makeMockThreeState([["a", recA], ["b", recB]]);

    // Initially overlapping at x in [-10, 10], flush on top/front/back/bottom
    syncFlushHatchOverlay(state, true, ["b"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // Move B away via drag preview (past throttle window) -> hatch must clear
    recB.object.position.x = 60;
    state.flushHatchLastSyncMs = 0;
    syncFlushHatchOverlay(state, true, ["b"], true);
    expect(state.flushHatchLayer.children).toHaveLength(0);

    // Cancel drag immediately (< 90ms after last sync): B snaps back to x = 10 -> unthrottled call restores hatch
    recB.object.position.x = 10;
    syncFlushHatchOverlay(state, true, ["b"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);

    // Throttled update within 90ms after a geometry move is skipped, then unthrottled release refreshes
    recB.object.position.x = 60;
    syncFlushHatchOverlay(state, true, ["b"], true);
    expect(state.flushHatchLayer.children).toHaveLength(1); // skipped by 90ms throttle
    syncFlushHatchOverlay(state, true, ["b"], false);
    expect(state.flushHatchLayer.children).toHaveLength(0); // refreshed on release

    // Official modifier layer hides hatch, leaving it restores hatch when resynced
    recB.object.position.x = 10;
    syncFlushHatchOverlay(state, true, ["b"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);
    state.officialShapeLayerActive = true;
    syncFlushHatchOverlay(state, true, ["b"], false);
    expect(state.flushHatchLayer.children).toHaveLength(0);
    state.officialShapeLayerActive = false;
    syncFlushHatchOverlay(state, true, ["b"], false);
    expect(state.flushHatchLayer.children).toHaveLength(1);
  });

  it("WorkplaneViewport syncs flush hatch on body drag, handle release, cancel, camera gesture, drag end, and edge modifier", () => {
    const src = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");

    const dragAnchor = src.indexOf("updateSelectedGroundFootprintPreviews(threeRef.current, drag);");
    expect(dragAnchor).toBeGreaterThan(-1);
    expect(src.slice(dragAnchor, dragAnchor + 300)).toContain(
      'syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current, true)',
    );

    const finishTransformAnchor = src.indexOf("const finishTransform = useCallback(");
    expect(finishTransformAnchor).toBeGreaterThan(-1);
    const finishTransformEnd = src.indexOf("const finishTransformRef =", finishTransformAnchor);
    expect(finishTransformEnd).toBeGreaterThan(finishTransformAnchor);
    expect(src.slice(finishTransformAnchor, finishTransformEnd)).toContain(
      'syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current)',
    );

    const cancelCamAnchor = src.indexOf("const cancelGestureForCamera = useCallback(");
    expect(cancelCamAnchor).toBeGreaterThan(-1);
    const cancelCamEnd = src.indexOf("const cancelGestureForCameraRef =", cancelCamAnchor);
    expect(cancelCamEnd).toBeGreaterThan(cancelCamAnchor);
    expect(src.slice(cancelCamAnchor, cancelCamEnd)).toContain(
      'syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current)',
    );

    const cancelDragAnchor = src.indexOf("const cancelActiveDrag = useCallback(");
    expect(cancelDragAnchor).toBeGreaterThan(-1);
    const cancelDragTransformEnd = src.indexOf("const moldDrag = moldDragRef.current;", cancelDragAnchor);
    expect(cancelDragTransformEnd).toBeGreaterThan(cancelDragAnchor);
    expect(src.slice(cancelDragAnchor, cancelDragTransformEnd)).toContain(
      'syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current)',
    );

    const finishDragAnchor = src.indexOf("const finishDrag = useCallback(");
    expect(finishDragAnchor).toBeGreaterThan(-1);
    const bodyDragEndAnchor = src.indexOf("setBodyDragAxisLock(null);", finishDragAnchor);
    expect(bodyDragEndAnchor).toBeGreaterThan(finishDragAnchor);
    expect(src.slice(bodyDragEndAnchor, bodyDragEndAnchor + 550)).toContain(
      'syncFlushHatchOverlay(state, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current)',
    );

    const modAnchor = src.indexOf("modifierActiveRef.current = modifierActive;");
    expect(modAnchor).toBeGreaterThan(-1);
    expect(src.slice(modAnchor, modAnchor + 500)).toContain(
      'syncFlushHatchOverlay(threeRef.current, workspaceRef.current.flushFaces === "hatch", selectedIdsRef.current)',
    );
  });
});
