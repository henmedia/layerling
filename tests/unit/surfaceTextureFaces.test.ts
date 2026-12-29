import { describe, expect, it } from "vitest";
import {
  applySurfaceTexture,
  insideToScreenPositions,
  normalizeSurfaceTexture,
  SURFACE_TEXTURE_MAX_FACES,
  surfaceTextureChosenTriangles,
  surfaceTextureFacePick,
  surfaceTexturePickedFaceIds,
  toggleSurfaceTexturePickedFace,
} from "@/lib/surfaceTexture";
import { prepareSurfaceBase } from "@/lib/surfaceTextureMesh";
import { box, boxMoves, closed, cylinder, filletedCylinder, revolve, usedPoints } from "./helpers/surfaceTextureFacesHarness";

/*
 * Surface texture picked faces.
 * Smooth-face coarseness and round-cap ring suites live in surfaceTextureFacesCaps.test.ts
 * so CI runs them in parallel.
 */

describe("picked faces", () => {
  it("read faces by name or as a point with its normal, each once, and drop the rest", () => {
    const s = normalizeSurfaceTexture({
      faces: ["top", "front", "top", "nowhere", 7, { at: [0.5, 2, 0.5], normal: [0, 3, 0] }, { at: [0.5, 0.5], normal: [1, 0, 0] }, { at: [0.2, 0.5, 0.5], normal: [0, 0, 0] }],
    });
    expect(s.faces).toEqual([
      { at: [0.5, 1, 0.5], normal: [0, 1, 0] },
      { at: [0.5, 0.5, 1], normal: [0, 0, 1] },
      { at: [0.5, 1.05, 0.5], normal: [0, 1, 0] },
    ]);
    expect(normalizeSurfaceTexture({}).faces).toEqual([]);
    expect(normalizeSurfaceTexture({ faces: Array.from({ length: 100 }, (_, k) => ({ at: [k / 100, 0.5, 0.5], normal: [1, 0, 0] })) }).faces).toHaveLength(SURFACE_TEXTURE_MAX_FACES);
  });

  it("find a face as the region within the sharp edges round its point", () => {
    const base = prepareSurfaceBase(insideToScreenPositions(cylinder(15, 30)));
    const count = (faces: unknown) => surfaceTextureChosenTriangles(base, normalizeSurfaceTexture({ faces }).faces, 30).reduce((sum, c) => sum + c, 0);
    // 96 triangles in the top's fan, 192 round the mantle.
    expect(count(["top"])).toBe(96);
    expect(count([{ at: [1, 0.5, 0.5], normal: [1, 0, 0] }])).toBe(192);
    expect(count(["top", "bottom", "left"])).toBe(384);
  });

  it("end a face at a fillet, though it bends softly (#1043)", () => {
    const mantle = { at: [1, 0.5, 0.5], normal: [1, 0, 0] };
    // A 2 mm round on a body 80 high is an edge: the mantle is its 192 triangles, the round and the top apart.
    const filleted = prepareSurfaceBase(insideToScreenPositions(filletedCylinder(2)));
    const chosen = (base: typeof filleted, faces: unknown) => surfaceTextureChosenTriangles(base, normalizeSurfaceTexture({ faces }).faces, 30).reduce((sum, c) => sum + c, 0);
    expect(chosen(filleted, [mantle])).toBe(192);
    expect(chosen(filleted, ["top"])).toBe(96);
    // A wide round (a quarter of the body) is part of the face, as a sphere is one face.
    const wide = prepareSurfaceBase(insideToScreenPositions(filletedCylinder(20)));
    expect(chosen(wide, [mantle])).toBe(wide.indices.length / 3);
    const ball = surfaceTextureFacePick(revolve(Array.from({ length: 33 }, (_, k): [number, number] => [20 * Math.sin((k * Math.PI) / 32), 20 - 20 * Math.cos((k * Math.PI) / 32)])));
    expect(new Set(ball.triangleFaces).size).toBe(1);
  });

  it("toggle a face with a click: in, out again, and another one beside it", () => {
    const pick = surfaceTextureFacePick(box(40, 40, 40));
    // The face of the triangles facing a way (the pick's normals in the screen frame: z up).
    const facing = (axis: number) => pick.triangleFaces[Array.from(pick.triangleFaces.keys()).find((t) => pick.normals[t * 3 + axis] > 0.99)!];
    const top = facing(2), right = facing(0);
    expect(top).not.toBe(right);
    const once = toggleSurfaceTexturePickedFace(pick, [], top);
    expect(surfaceTexturePickedFaceIds(pick, once)).toEqual([top]);
    // The same face as given by name.
    expect(surfaceTexturePickedFaceIds(pick, normalizeSurfaceTexture({ faces: ["top", "right"] }).faces)).toEqual([top, right]);
    expect(toggleSurfaceTexturePickedFace(pick, once, top)).toEqual([]);
    const two = toggleSurfaceTexturePickedFace(pick, once, right);
    expect(surfaceTexturePickedFaceIds(pick, two)).toEqual([top, right]);
    expect(toggleSurfaceTexturePickedFace(pick, two, top)).toEqual([two[1]]);
  });

  it("texture only the top of a box, the other faces stay as they were", () => {
    const result = applySurfaceTexture(box(40, 40, 40), { faces: ["top"] });
    expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    const moved = boxMoves(result);
    expect(moved.top).toBeGreaterThan(100);
    expect([moved.bottom, moved.front, moved.back, moved.left, moved.right]).toEqual([0, 0, 0, 0, 0]);
    // The sides were not refined for nothing.
    expect(result.stats.triangles).toBeLessThan(10_000);
  }, 60_000);

  it("texture the top and the front of a box together", () => {
    const result = applySurfaceTexture(box(40, 40, 40), { pattern: "rope", faces: ["top", "front"] });
    expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    const moved = boxMoves(result);
    expect(moved.top).toBeGreaterThan(100);
    expect(moved.front).toBeGreaterThan(100);
    expect([moved.bottom, moved.back, moved.left, moved.right]).toEqual([0, 0, 0, 0]);
  }, 60_000);

  it("texture a cylinder's mantle alone: top and bottom stay flat", () => {
    const result = applySurfaceTexture(cylinder(15, 30), { pattern: "bumps", faces: [{ at: [1, 0.5, 0.5], normal: [1, 0, 0] }] });
    expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    let mantle = 0;
    for (const [x, y, z] of usedPoints(result)) {
      const r = Math.hypot(x, z);
      if (r < 13) expect(Math.min(Math.abs(y), Math.abs(y - 30))).toBeLessThan(1e-6);
      else if (y > 3 && y < 27 && Math.abs(r - 15) > 0.05) mantle += 1;
    }
    expect(mantle).toBeGreaterThan(1000);
  }, 60_000);

  it("texture a cylinder's top flat or in rings, not in rays round the axis, with a clean rim", () => {
    for (const pattern of ["knurl", "grooves", "honeycomb", "bumps"]) {
      const result = applySurfaceTexture(cylinder(15, 30), { pattern, faces: ["top"] });
      expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
      let top = 0;
      for (const [x, y, z] of usedPoints(result)) {
        const r = Math.hypot(x, z);
        // The mantle stays as it was.
        if (y > 1 && y < 29) expect(Math.abs(r - 15)).toBeLessThan(1e-6);
        // Inside the fade at the rim the top stays at its height; further in the pattern goes down to its depth.
        if (y > 25 && r > 14.2 + 1e-6) expect(y).toBeCloseTo(30, 6);
        if (y > 25 && y < 30 - 1e-6) top += 1;
        if (y > 25) expect(y).toBeGreaterThan(30 - 0.6 - 1e-6);
      }
      expect(top, pattern).toBeGreaterThan(100);
      // Nothing goes round the axis: the status line does not count grooves round.
      expect(result.stats.around).toBeNull();
    }
  }, 120_000);

  it("give a picked bottom the pattern, also a raised one", () => {
    // Rope stands out of the body: on a picked bottom it reaches below the bed on purpose, as with the bottom not kept
    // smooth (before, it was pressed flat onto the bed again and the bottom stayed plain).
    const onBox = applySurfaceTexture(box(40, 40, 40), { pattern: "rope", faces: ["bottom"] });
    expect(closed(onBox)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    expect(onBox.stats.bedClamped).toBe(0);
    expect(usedPoints(onBox).filter(([, y]) => y < -0.1).length).toBeGreaterThan(1000);
    const moved = boxMoves(onBox);
    expect([moved.top, moved.front, moved.back, moved.left, moved.right]).toEqual([0, 0, 0, 0, 0]);
    const onCylinder = applySurfaceTexture(cylinder(15, 30), { pattern: "rope", faces: ["bottom"] });
    expect(closed(onCylinder)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    expect(usedPoints(onCylinder).filter(([, y]) => y < -0.1).length).toBeGreaterThan(1000);
    // The top stays as it was.
    for (const [x, y, z] of usedPoints(onCylinder)) if (y > 15 && Math.hypot(x, z) < 13) expect(y).toBeCloseTo(30, 9);
  }, 60_000);

  it("texture a cylinder's top and mantle together", () => {
    const result = applySurfaceTexture(cylinder(15, 30), { pattern: "bumps", faces: ["top", { at: [1, 0.5, 0.5], normal: [1, 0, 0] }] });
    expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    let top = 0, mantle = 0;
    for (const [x, y, z] of usedPoints(result)) {
      const r = Math.hypot(x, z);
      if (r < 13 && y > 15 && Math.abs(y - 30) > 0.05) top += 1;
      if (y > 3 && y < 27 && Math.abs(r - 15) > 0.05) mantle += 1;
    }
    expect(top).toBeGreaterThan(500);
    expect(mantle).toBeGreaterThan(1000);
  }, 60_000);

  it("end cells on a cylinder's mantle in a short wall at the rims too, with the top picked", () => {
    // Faded out over the mantle's long triangles from the rim down, the joints' ends crumpled there.
    const result = applySurfaceTexture(cylinder(15, 20), { pattern: "cells", fade: 1, margin: 0, faces: ["top", { at: [1, 0.5, 0.5], normal: [1, 0, 0] }] });
    expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    let still = 0;
    for (const [x, y, z] of usedPoints(result)) {
      const r = Math.hypot(x, z);
      // On the mantle (the top's own wall stays further in than 14.2).
      if (r < 14.2 || y < 1e-6 || y > 19.95) continue;
      if (Math.min(y, 20 - y) < 0.84) {
        still += 1;
        expect(15 - r, `${x} ${y} ${z}`).toBeLessThan(0.01);
      }
    }
    expect(still).toBeGreaterThan(3);
  }, 60_000);

  it("end knurling on a cylinder's mantle in a short wall at both rims, with the top picked too", () => {
    // A coin: knurled on its top and round its side. The side faded out in splinters at its rims, not in the wall it
    // ends in alone (see endsInWall).
    const result = applySurfaceTexture(cylinder(15, 6), { pattern: "knurl", depth: 0.6, fade: 1, margin: 0, faces: ["top", { at: [1, 0.5, 0.5], normal: [1, 0, 0] }] });
    expect(closed(result)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    let still = 0, full = 0;
    for (const [x, y, z] of usedPoints(result)) {
      const r = Math.hypot(x, z);
      // On the mantle (the top's cut stays a fade's width inside the rim).
      if (r < 14.3 || y < 1e-6 || y > 6 - 1e-6) continue;
      const fromRim = Math.min(y, 6 - y);
      // Within the wall's foot of either rim nothing is cut in (the segments' chords lie up to 0.01 inside); at its
      // top, a fade's width from the rim, full deep.
      if (fromRim < 0.84) {
        still += 1;
        expect(15 - r, `${x} ${y} ${z}`).toBeLessThan(0.01);
      }
      if (Math.abs(fromRim - 1) < 0.01 && 15 - r > 0.5) full += 1;
    }
    // Next to nothing in between: the smooth strip needs no points of its own (PR #2758).
    expect(still).toBeLessThan(100);
    expect(full).toBeGreaterThan(20);
  }, 60_000);
});
