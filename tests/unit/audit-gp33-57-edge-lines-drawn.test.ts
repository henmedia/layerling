import * as THREE from "three";
import { beforeEach, describe, expect, it } from "vitest";
import type { ThreeState } from "@/components/workplane/ViewportOverlays";
import { rebuildModifierEdges, setModifierEdgeHover } from "@/components/workplane/viewportShapeObjects";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

/*
 * The edge tool's lines were in the scene but not drawn before the pointer moved over the view: the edges come from the
 * worker after the tool's own redraw, and building their lines asked for no new frame (since the hover's early return
 * of 14.12.2026).
 */
const EDGES = [
  { id: 1, points: [0, 0, 0, 10, 0, 0] },
  { id: 2, points: [10, 0, 0, 10, 0, 10] },
] as unknown as CadModifierEdge[];

let state: ThreeState;
beforeEach(() => {
  state = { modifierLayer: new THREE.Group(), needsRender: false } as unknown as ThreeState;
});
/** Whether a frame was asked for since the last call; the loop takes the request with the frame it draws. */
function frameAsked() {
  const asked = state.needsRender;
  state.needsRender = false;
  return asked;
}

describe("Audit gp33-57: the edge tool's lines are drawn without the pointer moving", () => {
  it("asks for a frame when the edges arrive, and when they go", () => {
    rebuildModifierEdges(state, EDGES, [], false, null, [1, 2]);
    expect(state.modifierLayer.children).toHaveLength(2);
    expect(frameAsked()).toBe(true);
    rebuildModifierEdges(state, [], []);
    expect(state.modifierLayer.children).toHaveLength(0);
    expect(frameAsked()).toBe(true);
  });

  it("asks for a frame when edges are picked in the panel", () => {
    rebuildModifierEdges(state, EDGES, [], false, null, [1, 2]);
    frameAsked();
    rebuildModifierEdges(state, EDGES, [1, 2], false, null, [1, 2]);
    expect(frameAsked()).toBe(true);
  });

  it("still asks for none when the pointer is on no edge and was on none", () => {
    rebuildModifierEdges(state, EDGES, [], false, null, [1, 2]);
    frameAsked();
    setModifierEdgeHover(state, EDGES, null, []);
    expect(frameAsked()).toBe(false);
  });
});
