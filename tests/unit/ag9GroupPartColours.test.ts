import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { createShapeObject, flushGroupDisplayMerges } from "@/components/workplane/viewportShapeObjects";
import { groupShowsPartColors } from "@/lib/groupColors";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A group saved before Multicolor became a switch of its own (#1029) says nothing about it and shows its parts'
 * colours. Drawn as one merged body, it lost them: the merged body was handed on as the group's mesh, and a group
 * with a mesh and no choice counts as one colour. The colours worked out for it were thrown away.
 */

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function solid(id: string, x: number, z: number, color: string): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as unknown as WorkplaneShape;
}

const surfaceOf = (object: THREE.Object3D) => object.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && Boolean(child.userData.shapeSurface));
const partsOf = (object: THREE.Object3D) => object.children.find((child) => child.userData.groupedShapeContent);

async function groupOf(id: string, multicolor: boolean | undefined) {
  const result = await buildGroupedShapeFromSelection([solid(`${id}-a`, 0, 0, "#ff0000"), solid(`${id}-b`, 5, 5, "#0000ff")], 100_000);
  const group: WorkplaneShape = { ...result.group!, id };
  if (multicolor === undefined) delete group.multicolor;
  else group.multicolor = multicolor;
  return group;
}

/** The group drawn once it rests: as its merged body. */
function drawnMerged(group: WorkplaneShape) {
  createShapeObject(group, false, undefined, false);
  flushGroupDisplayMerges();
  const object = createShapeObject(group, false, undefined, false);
  expect(partsOf(object)).toBeFalsy();
  return surfaceOf(object);
}

describe("a merged group's part colours", () => {
  it("keeps the parts' colours of a group saved without a choice", async () => {
    const group = await groupOf("ag9-saved-group", undefined);
    expect(groupShowsPartColors(group)).toBe(true);
    const surface = drawnMerged(group);
    const colours = surface?.geometry.getAttribute("color");
    expect(colours).toBeTruthy();
    // Both parts' colours are on the body: red and blue corners.
    let red = 0;
    let blue = 0;
    for (let index = 0; index < colours!.count; index += 1) {
      if (colours!.getX(index) > 0.9 && colours!.getZ(index) < 0.1) red += 1;
      if (colours!.getZ(index) > 0.9 && colours!.getX(index) < 0.1) blue += 1;
    }
    expect(red).toBeGreaterThan(0);
    expect(blue).toBeGreaterThan(0);
  });

  it("shows a group with Multicolor on in its parts' colours and one with it off in one colour, as before", async () => {
    expect(drawnMerged(await groupOf("ag9-coloured-group", true))?.geometry.getAttribute("color")).toBeTruthy();
    expect(drawnMerged(await groupOf("ag9-plain-group", false))?.geometry.getAttribute("color")).toBeFalsy();
  });
});
