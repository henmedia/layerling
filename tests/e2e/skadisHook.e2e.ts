import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { createSkadisGeometry, skadisBoxes, skadisFillets } from "@/lib/skadisGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function volume(shape: WorkplaneShape) {
  const positions = shape.importedMesh!.positions;
  let total = 0;
  for (let index = 0; index + 8 < positions.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(index, index + 9);
    total += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return Math.abs(total / 6);
}

// A rounded corner fills its square less the fan of 8 straight pieces drawn from the quarter circle's middle.
const filletArea = (r: number) => r * r - 4 * r * r * Math.sin(Math.PI / 16);
const hookVolume = (shape: WorkplaneShape) => skadisBoxes(shape).reduce((sum, box) => sum + (box.x1 - box.x0) * (box.y1 - box.y0) * (box.z1 - box.z0), 0)
  + skadisFillets(shape).reduce((sum, fillet) => sum + (fillet.x1 - fillet.x0) * filletArea(fillet.r), 0);

describe("a Skådis hook in the editor's kernel (Discussion #1427)", () => {
  it("is a closed body the kernel cuts: a screw hole through the plate takes the plate's material and nothing else", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const hook = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "hook", elevation: 0, width: 80, height: 50 } as WorkplaneShape;
    // Two hooks at the top and, 40 mm below, two pegs.
    expect(skadisBoxes(hook)).toHaveLength(1 + 2 * 3);
    const plateFront = hook.depth! / 2;
    // A hole 6 x 10 mm through the 4 mm plate, between the two columns of hooks, well clear of the pegs.
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: plateFront - 2, elevation: 15, size: 6, width: 6, depth: 10, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([hook, hole], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    expect(volume(result.group!)).toBeCloseTo(hookVolume(hook) - 6 * 10 * 4, 0);
  });

  it("keeps its rounded inner corners through the kernel, as sharp ones", async () => {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    const base = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), elevation: 0, width: 80, height: 50 } as WorkplaneShape;
    // A new hook rounds its corners; one per hook and peg: two columns of a hook and a peg.
    expect(skadisFillets(base)).toHaveLength(4);
    for (const skadisFillet of [0, 1, 2]) {
      const hook = { ...base, id: `hook-${skadisFillet}`, skadisFillet } as WorkplaneShape;
      // The same hole through the plate as above, between the columns, so the kernel takes the whole hook in.
      const hole = { id: `hole-${skadisFillet}`, name: "hole", kind: "box", color: "#999999", x: 0, z: hook.depth! / 2 - 2, elevation: 15, size: 6, width: 6, depth: 10, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
      const result = await buildGroupedShapeFromSelection([hook, hole], 250_000);
      expect(result.group?.importedMesh, `r ${skadisFillet}`).toBeTruthy();
      expect(volume(result.group!), `r ${skadisFillet}`).toBeCloseTo(hookVolume(hook) - 6 * 10 * 4, 0);
    }
  });
});

describe("a Skådis bin in the editor's kernel", () => {
  it("is the round-cornered bin Manifold builds, and a hole through its front takes only the wall", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const bin = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "bin", elevation: 0 } as WorkplaneShape;
    const front = bin.depth! / 2;
    // 10 x 10 mm through the 2 mm front wall, in its flat middle, above the floor.
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: front - 1, elevation: 20, size: 10, width: 10, depth: 10, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([bin, hole], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    // The bin as drawn once Manifold is there: its front corners round, not the plain square one.
    const positions = createSkadisGeometry(bin).getAttribute("position").array as Float32Array;
    let drawn = 0;
    for (let i = 0; i < positions.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
      drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    expect(volume(result.group!)).toBeCloseTo(drawn / 6 - 10 * 10 * 2, 0);
  });

  it("keeps the snap lock's tongues through the kernel, on the bin and on the cup (Discussion #2921)", async () => {
    for (const id of ["skadisBin", "skadisCup"]) {
      const asset = libraryShapeAssets.find((entry) => entry.id === id)!;
      const part = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisSnapLock: true }), id, elevation: 0 } as WorkplaneShape;
      // A cutter beside the part, so that the kernel takes the whole part in and removes nothing.
      const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 200, z: 0, elevation: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0, hole: true } as unknown as WorkplaneShape;
      const result = await buildGroupedShapeFromSelection([part, away], 250_000);
      expect(result.group?.importedMesh, id).toBeTruthy();
      const drawnVolume = (shape: WorkplaneShape) => {
        const positions = createSkadisGeometry(shape).getAttribute("position").array as Float32Array;
        let drawn = 0;
        for (let i = 0; i < positions.length; i += 9) {
          const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
          drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
        }
        return drawn / 6;
      };
      expect(volume(result.group!), id).toBeCloseTo(drawnVolume(part), 0);
      expect(Math.abs(drawnVolume(part) - drawnVolume({ ...part, skadisSnapLock: undefined })), id).toBeGreaterThan(100);
    }
  });
});

describe("a Nordic Box with hooks in every row in the editor's kernel (Discussion #2533)", () => {
  it("keeps the lips of the lower rows when the kernel cuts it", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const bin = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisHookEveryRow: true }), id: "bin", elevation: 0, height: 120 } as WorkplaneShape;
    expect(bin.skadisHookEveryRow).toBe(true);
    const front = bin.depth! / 2;
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: front - 1, elevation: 20, size: 10, width: 10, depth: 10, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([bin, hole], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const drawnVolume = (shape: WorkplaneShape) => {
      const positions = createSkadisGeometry(shape).getAttribute("position").array as Float32Array;
      let drawn = 0;
      for (let i = 0; i < positions.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
        drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      }
      return drawn / 6;
    };
    // The kernel takes the box with all its lips: more than the same box with pegs below the top row.
    expect(volume(result.group!)).toBeCloseTo(drawnVolume(bin) - 10 * 10 * 2, 0);
    expect(drawnVolume(bin)).toBeGreaterThan(drawnVolume({ ...bin, skadisHookEveryRow: undefined }) + 1);
  });
});

describe("a Nordic Box with hooks placed by hand in the editor's kernel", () => {
  it("keeps the hooks where they were set and leaves the empty places empty when the kernel cuts it", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const bin = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisHookMarks: "-H/H-/P-" }), id: "bin", elevation: 0, width: 70, height: 120 } as WorkplaneShape;
    expect(bin.skadisHookMarks).toBe("-H/H-/P-");
    const front = bin.depth! / 2;
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: front - 1, elevation: 20, size: 10, width: 10, depth: 10, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([bin, hole], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const drawnVolume = (shape: WorkplaneShape) => {
      const positions = createSkadisGeometry(shape).getAttribute("position").array as Float32Array;
      let drawn = 0;
      for (let i = 0; i < positions.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
        drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      }
      return drawn / 6;
    };
    // The kernel takes the box as it is drawn with the hand-placed hooks, not as the part would place them itself.
    expect(volume(result.group!)).toBeCloseTo(drawnVolume(bin) - 10 * 10 * 2, 0);
    expect(Math.abs(drawnVolume(bin) - drawnVolume({ ...bin, skadisHookMarks: undefined }))).toBeGreaterThan(1);
  });
});

describe("a Nordic Hook with the snap lock in the editor's kernel (Discussion #2921)", () => {
  it("keeps its tongue and catch when a holder is grouped to the plate and a hole is cut", async () => {
    const drawnVolume = (shape: WorkplaneShape) => {
      const positions = createSkadisGeometry(shape).getAttribute("position").array as Float32Array;
      let drawn = 0;
      for (let i = 0; i < positions.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
        drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      }
      return drawn / 6;
    };
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "skadis")!;
    for (const settings of [{ width: 80, height: 50 }, { width: 11, height: 26 }, { width: 30, height: 60, skadisHookStyle: "j" as const, skadisRound: 1 }]) {
      const label = JSON.stringify(settings);
      const hook = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisSnapLock: true }), id: "hook", elevation: 0, ...settings } as WorkplaneShape);
      expect(hook.skadisSnapLock, label).toBe(true);
      const drawn = drawnVolume(hook);
      // The room round the tongue is missing from the plate, so it holds less than the same hook without the lock.
      expect(drawn, label).toBeLessThan(drawnVolume({ ...hook, skadisSnapLock: undefined }) - 50);
      // A cube well away from the hook joins it, a hole well away from both cuts nothing.
      const cube = { id: "cube", name: "cube", kind: "box", color: "#999999", x: 100, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as unknown as WorkplaneShape;
      const away = { ...cube, id: "away", x: -100, hole: true } as WorkplaneShape;
      const whole = await buildGroupedShapeFromSelection([hook, cube, away], 250_000);
      expect(whole.group?.importedMesh, label).toBeTruthy();
      expect(volume(whole.group!), label).toBeCloseTo(drawn + 1000, 0);
    }
  });
});

describe("a Wall-System slot back in the editor's kernel (Discussion #2449)", () => {
  it("is the slotted plate Manifold builds, and a recess in its front takes only the material in front of the slots", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisRail")!;
    const rail = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "rail", elevation: 0 } as WorkplaneShape;
    const front = rail.depth! / 2;
    // A recess 10 x 10 mm, 1 mm into the front; 1.5 mm stand in front of the slots, so it does not reach them.
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: front, elevation: 40, size: 10, width: 10, depth: 2, height: 10, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([rail, hole], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const positions = createSkadisGeometry(rail).getAttribute("position").array as Float32Array;
    let drawn = 0;
    for (let i = 0; i < positions.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
      drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    // The slots are cut: the plate holds far less than its box.
    expect(drawn / 6).toBeLessThan(rail.width * rail.height * rail.depth! * 0.6);
    expect(volume(result.group!)).toBeCloseTo(drawn / 6 - 10 * 10 * 1, 0);
  });
});

describe("an openGrid snap in the editor's kernel (Discussion #2492)", () => {
  it("is the snap Manifold builds, and a holder drawn on its front joins it without overlap", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisOpenGridSnap")!;
    const snap = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "snap", elevation: 0 } as WorkplaneShape;
    const front = snap.depth! / 2;
    // A 10 mm cube standing on the snap's front, in its middle.
    const holder = { id: "holder", name: "holder", kind: "box", color: "#999999", x: 0, z: front + 5, elevation: 8, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as unknown as WorkplaneShape;
    // A hole well away from both, so that the group is built by the kernel as one body.
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 80, z: 0, elevation: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([snap, holder, away], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const positions = createSkadisGeometry(snap).getAttribute("position").array as Float32Array;
    let drawn = 0;
    for (let i = 0; i < positions.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
      drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    // The slots behind the springing sides are cut: less than the 24.8 mm block, but most of it.
    expect(drawn / 6).toBeLessThan(24.8 * 24.8 * 6.8);
    expect(drawn / 6).toBeGreaterThan(24.8 * 24.8 * 6.8 * 0.8);
    expect(volume(result.group!)).toBeCloseTo(drawn / 6 + 1000, 0);
  });

  it("builds the lite board as a closed body the kernel takes whole", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisOpenGrid")!;
    const board = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "board", elevation: 0, depth: 4 } as WorkplaneShape;
    // A box beside the board and a hole well away from both: the group holds the board and the box unchanged.
    const box = { id: "box", name: "box", kind: "box", color: "#999999", x: 100, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as unknown as WorkplaneShape;
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: -120, z: 0, elevation: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([board, box, away], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    const positions = createSkadisGeometry(board).getAttribute("position").array as Float32Array;
    let drawn = 0;
    for (let i = 0; i < positions.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
      drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    expect(volume(result.group!)).toBeCloseTo(drawn / 6 + 1000, 0);
  });
});

describe("a T-Clip seat in a part, in the editor's kernel (Discussion #2482)", () => {
  /** The volume of a shape as Layerling draws it. */
  const drawnVolume = (shape: WorkplaneShape) => {
    const positions = createSkadisGeometry(shape).getAttribute("position").array as Float32Array;
    let drawn = 0;
    for (let i = 0; i < positions.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
      drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    }
    return drawn / 6;
  };

  it("sits in the hole of a plate grouped first, and is cut away when part, hole and seat are grouped at once", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisTClipSeat")!;
    const made = makeShapeFromAsset(asset, { x: 0, z: 0 });
    const size = made.width;
    const thick = made.depth!;
    // A plate 40 x 40 x 8 mm standing upright, its back at z = -4, with a square hole 28.3 mm wide through it.
    const plate = { id: "plate", name: "plate", kind: "box", color: "#999999", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 8, height: 40, rotation: 0 } as unknown as WorkplaneShape;
    const opening = 28.3;
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: 0, elevation: 20 - opening / 2, size: opening, width: opening, depth: 10, height: opening, rotation: 0, hole: true } as unknown as WorkplaneShape;
    // The seat at the bottom of the hole, its back on the plate's back.
    const seat = { ...made, id: "seat", z: -4 + thick / 2, elevation: 20 - size / 2 } as WorkplaneShape;
    // The plate alone as the kernel builds it, with a hole well away from it.
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 80, z: 0, elevation: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const solid = volume((await buildGroupedShapeFromSelection([plate, away], 250_000)).group!);
    // The kernel's cut comes within a cubic millimetre or so of the box sums.
    const plateWithHole = await buildGroupedShapeFromSelection([plate, hole], 250_000);
    expect(plateWithHole.group?.importedMesh).toBeTruthy();
    expect(Math.abs(volume(plateWithHole.group!) - (solid - opening * opening * 8))).toBeLessThan(2);
    const seatVolume = drawnVolume(seat);
    expect(seatVolume).toBeGreaterThan(Math.PI * (size / 2) ** 2 * thick * 0.6);
    const held = await buildGroupedShapeFromSelection([{ ...plateWithHole.group!, id: "plateWithHole" }, seat], 250_000);
    expect(held.group?.importedMesh).toBeTruthy();
    expect(Math.abs(volume(held.group!) - (solid - opening * opening * 8 + seatVolume))).toBeLessThan(2);
    // All three at once: the hole takes the seat too, which is why the guide groups in two steps.
    const atOnce = await buildGroupedShapeFromSelection([plate, hole, seat], 250_000);
    expect(Math.abs(volume(atOnce.group!) - (solid - opening * opening * 8))).toBeLessThan(2);
  });

  it("builds the clip as one closed body the kernel takes whole", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisTClip")!;
    const clip = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "clip", elevation: 0 } as WorkplaneShape;
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 80, z: 0, elevation: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([clip, away], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    expect(volume(result.group!)).toBeCloseTo(drawnVolume(clip), 0);
  });
});

describe("a Nordic Board split for a print bed in the editor (Discussion #2478)", () => {
  it("comes apart into its pieces with Separate Parts, each fitting the bed", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const { requestManifoldRuntime, loadedManifoldRuntime } = await import("@/lib/manifoldHandle");
    requestManifoldRuntime();
    for (let wait = 0; wait < 200 && !loadedManifoldRuntime(); wait += 1) await new Promise((done) => setTimeout(done, 50));
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const board = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisSplitBed: 256, skadisSlotChamfer: 0.6 }), id: "board", elevation: 0, width: 500, height: 300 } as WorkplaneShape;
    // Two pieces across and two up: 500 mm and 300 mm each need a cut on a 256 mm bed.
    expect(meshPartCount(meshForShape(board), 0.0005)).toBe(4);
    const whole = { ...board, skadisSplitBed: undefined } as WorkplaneShape;
    expect(meshPartCount(meshForShape(whole), 0.0005)).toBe(1);
  });
});

describe("Nordic Boards with open edges in the editor's kernel (Discussion #1427)", () => {
  it("join edge to edge into one body, their half slots making whole ones on the seam", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const make = (id: string, x: number, open: string) => ({ ...makeShapeFromAsset(asset, { x, z: 0 }, { skadisOpenEdges: open, skadisScrewHoles: false }), id, elevation: 0, width: 160, height: 120, depth: 5 }) as WorkplaneShape;
    const left = make("left", -80, "right");
    const right = make("right", 80, "left");
    expect(meshPartCount(meshForShape(left), 0.0005)).toBe(1);
    // A small hole well away from both makes the group go through the kernel, which merges what touches.
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 600, z: 0, elevation: 0, size: 4, width: 4, depth: 4, height: 4, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([left, right, away], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    // The two touch along the seam and do not overlap: one body, as much material as both apart.
    expect(meshPartCount(meshForShape(result.group!), 0.0005)).toBe(1);
    const apart = await buildGroupedShapeFromSelection([left, { ...right, id: "apart", x: 300 } as WorkplaneShape, away], 250_000);
    expect(meshPartCount(meshForShape(apart.group!), 0.0005)).toBe(2);
    // Within a few cubic millimetres of the kernel's rounding on some 180 cm³.
    expect(volume(result.group!)).toBeCloseTo(volume(apart.group!), -1);
  });
});

describe("a Nordic Joiner in the editor's kernel (Discussion #2533)", () => {
  it("is a closed body the kernel takes in whole, and a screw hole through the plate between the pegs takes only the plate", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisJoiner")!;
    const joiner = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "joiner", elevation: 0 } as WorkplaneShape;
    const plate = joiner.depth! - joiner.skadisBoard!;
    // A hole 4 mm square through the plate at the seam, between the pegs: the plate's material there and nothing else.
    const hole = { id: "hole", name: "hole", kind: "box", color: "#999999", x: 0, z: -joiner.depth! / 2 + plate / 2, elevation: 40, size: 4, width: 4, depth: plate + 2, height: 4, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([joiner, hole], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    // The joiner whole, through the kernel with the same hole moved clear of it.
    const clear = await buildGroupedShapeFromSelection([joiner, { ...hole, id: "clear", x: 200 } as WorkplaneShape], 250_000);
    const whole = volume(clear.group!);
    expect(whole).toBeGreaterThan(joiner.width! * joiner.height! * plate);
    expect(volume(result.group!)).toBeCloseTo(whole - 4 * 4 * plate, 0);
  });
});

describe("a Nordic Edge Joiner in the editor's kernel (Discussion #2533)", () => {
  it("is a closed body the kernel takes in whole, with the gap for the boards left open", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisEdgeJoiner")!;
    const clip = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "clip", elevation: 0 } as WorkplaneShape;
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 200, z: 0, elevation: 0, size: 4, width: 4, depth: 4, height: 4, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([clip, away], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    expect(meshPartCount(meshForShape(result.group!), 0.0005)).toBe(1);
    // Back, bridge and lip, a little less for the chamfers; far less than the box round it, whose gap is the board's.
    const whole = volume(result.group!);
    const box = clip.width * clip.height * clip.depth!;
    expect(whole).toBeGreaterThan(60 * 3 * 25);
    expect(whole).toBeLessThan(box - 60 * 5 * 10);
  });
});

describe("a Nordic Snap Peg in the editor's kernel (Discussion #2921)", () => {
  it("is one closed body the kernel takes in whole, with the slits round its spring left open", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisSnapPeg")!;
    const peg = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id: "peg", elevation: 0 } as WorkplaneShape;
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 200, z: 0, elevation: 0, size: 4, width: 4, depth: 4, height: 4, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([peg, away], 250_000);
    expect(result.group?.importedMesh).toBeTruthy();
    expect(meshPartCount(meshForShape(result.group!), 0.0005)).toBe(1);
    // The block (29 x 15 mm) and the arm (30 x 8 mm) make up most of it; the block's slits take less than a quarter away.
    const whole = volume(result.group!);
    expect(whole).toBeGreaterThan((29 * 15 * 0.75 + 30 * 8) * 4.6);
    expect(whole).toBeLessThan((29 * 15 + 30 * 8 + 14 * 8) * 4.6);
  });
});

describe("the Nordic Board's screw size in the editor's kernel (Discussion #2674)", () => {
  it("cuts larger holes for a larger screw and stays one closed body", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const { requestManifoldRuntime, loadedManifoldRuntime } = await import("@/lib/manifoldHandle");
    requestManifoldRuntime();
    for (let wait = 0; wait < 200 && !loadedManifoldRuntime(); wait += 1) await new Promise((done) => setTimeout(done, 50));
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    const make = (size?: number) => ({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisScrewSize: size }), id: `board-${size ?? "usual"}`, elevation: 0 }) as WorkplaneShape;
    const meshVolume = (shape: WorkplaneShape) => {
      const { vertices, faces } = meshForShape(shape);
      let total = 0;
      for (const [ia, ib, ic] of faces) {
        const [a, b, c] = [vertices[ia], vertices[ib], vertices[ic]];
        total += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
      }
      return Math.abs(total / 6);
    };
    const usual = make();
    const large = make(6);
    expect(large.skadisScrewSize).toBe(6);
    expect(meshPartCount(meshForShape(large), 0.0005)).toBe(1);
    expect(meshVolume(large)).toBeLessThan(meshVolume(usual) - 100);
    expect(meshVolume(make(3))).toBeGreaterThan(meshVolume(usual));
  });
});

describe("openGrid connectors between two boards in the editor's kernel (Discussion #2714)", () => {
  it("sit in the pockets of two boards side by side without touching them", async () => {
    const drawnVolume = (shape: WorkplaneShape) => {
      const positions = createSkadisGeometry(shape).getAttribute("position").array as Float32Array;
      let drawn = 0;
      for (let i = 0; i < positions.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(i, i + 9);
        drawn += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
      }
      return drawn / 6;
    };
    const boardAsset = libraryShapeAssets.find((entry) => entry.id === "skadisOpenGrid")!;
    const connectorAsset = libraryShapeAssets.find((entry) => entry.id === "skadisOpenGridConnector")!;
    // Two full boards of 4 x 4 cells, their edges meeting at x = 0.
    const left = { ...makeShapeFromAsset(boardAsset, { x: -56, z: 0 }), id: "left", elevation: 0 } as WorkplaneShape;
    const right = { ...makeShapeFromAsset(boardAsset, { x: 56, z: 0 }), id: "right", elevation: 0 } as WorkplaneShape;
    // A connector in each of the three pocket pairs along the seam, stood up so that its thickness runs through the
    // boards and its length along the seam: the pockets lie in the full board's middle, between the cells.
    const connectors = [28, 56, 84].map((y, i) => {
      const made = makeShapeFromAsset(connectorAsset, { x: 0, z: 0 });
      return { ...made, id: `connector${i}`, elevation: y - made.height / 2, rotationX: 90 } as WorkplaneShape;
    });
    const away = { id: "away", name: "away", kind: "box", color: "#999999", x: 200, z: 0, elevation: 0, size: 5, width: 5, depth: 5, height: 5, rotation: 0, hole: true } as unknown as WorkplaneShape;
    const result = await buildGroupedShapeFromSelection([left, right, ...connectors, away], 600_000);
    expect(result.group?.importedMesh).toBeTruthy();
    // Nothing overlaps: the group holds both boards and all three connectors whole.
    const expected = 2 * drawnVolume(left) + 3 * drawnVolume(connectors[0]);
    expect(volume(result.group!) / expected).toBeCloseTo(1, 4);
    // Moved 1 mm out of the pockets' middle, a connector would run into the board above them.
    const lifted = connectors.map((connector) => ({ ...connector, z: 1.5 }));
    const tight = await buildGroupedShapeFromSelection([left, right, ...lifted, away], 600_000);
    expect(volume(tight.group!)).toBeLessThan(expected - 1);
  }, 120_000);
});

describe("the Nordic Box's dividers in the editor's kernel (Discussion #2751)", () => {
  it("joins fixed dividers to the box and keeps a loose insert a part of its own", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const { requestManifoldRuntime, loadedManifoldRuntime } = await import("@/lib/manifoldHandle");
    requestManifoldRuntime();
    for (let wait = 0; wait < 200 && !loadedManifoldRuntime(); wait += 1) await new Promise((done) => setTimeout(done, 50));
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const make = (customization: Record<string, unknown>, id: string) => ({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, customization), id, elevation: 0 }) as WorkplaneShape;
    const plain = make({}, "bin-plain");
    const fixed = make({ skadisDividersX: 2, skadisDividersZ: 1 }, "bin-fixed");
    const insert = make({ skadisDividersX: 2, skadisDividersZ: 1, skadisDividerInsert: true }, "bin-insert");
    expect(fixed.skadisDividersX).toBe(2);
    expect(meshPartCount(meshForShape(plain), 0.0005)).toBe(1);
    expect(meshPartCount(meshForShape(fixed), 0.0005)).toBe(1);
    expect(meshPartCount(meshForShape(insert), 0.0005)).toBe(2);
    expect(meshForShape(fixed).faces.length).toBeGreaterThan(meshForShape(plain).faces.length);
  });
});

describe("screw holes in every piece of a split Nordic Board in the editor's kernel (Discussion #2674)", () => {
  it("keeps the pieces apart and whole, solid and with an open pattern, and survives saving", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const { requestManifoldRuntime, loadedManifoldRuntime } = await import("@/lib/manifoldHandle");
    requestManifoldRuntime();
    for (let wait = 0; wait < 200 && !loadedManifoldRuntime(); wait += 1) await new Promise((done) => setTimeout(done, 50));
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    for (const skadisBoardPattern of [undefined, "mesh"] as const) {
      const board = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisSplitBed: 256, skadisPieceScrews: true, skadisBoardPattern }), id: "board", elevation: 0, width: 500, height: 300 } as WorkplaneShape;
      // Two pieces across and two up, as without the setting: every boss sits whole on its own piece and bridges no cut.
      expect(meshPartCount(meshForShape(board), 0.0005)).toBe(4);
      const shared = { ...board, skadisPieceScrews: undefined } as WorkplaneShape;
      expect(meshForShape(board).faces.length).toBeGreaterThan(meshForShape(shared).faces.length);
      expect(canonicalizeShape(board).skadisPieceScrews).toBe(true);
    }
  });
});

describe("hooks on the back of a Nordic Board in the editor's kernel (Discussion #3342)", () => {
  it("keeps them on the board's body, in one piece and split, with a pattern too", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    const { requestManifoldRuntime, loadedManifoldRuntime } = await import("@/lib/manifoldHandle");
    requestManifoldRuntime();
    for (let wait = 0; wait < 200 && !loadedManifoldRuntime(); wait += 1) await new Promise((done) => setTimeout(done, 50));
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    for (const [settings, width, parts] of [[{}, 200, 1], [{ skadisBoardPattern: "voronoi" as const }, 200, 1], [{ skadisSplitBed: 256 }, 400, 2]] as const) {
      const board = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { ...settings, skadisBoardHooks: true }), id: "board", elevation: 0, width } as WorkplaneShape);
      expect(meshPartCount(meshForShape(board), 0.0005)).toBe(parts);
      const vertices = meshForShape(board).vertices;
      const extent = (axis: 0 | 1 | 2) => vertices.reduce((most, vertex) => Math.max(most, vertex[axis]), -Infinity) - vertices.reduce((least, vertex) => Math.min(least, vertex[axis]), Infinity);
      // The board's 5 mm and the hooks' 8.4 mm behind it, the thinnest side of the body.
      expect(Math.min(extent(0), extent(1), extent(2))).toBeCloseTo(13.4, 3);
    }
  });
});
