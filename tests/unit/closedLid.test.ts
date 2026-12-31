import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { clearanceMarkFor, clearanceRowIds, clearanceRows } from "@/components/workplane/ClearancePanel";
import { checkClearance, reclassifyClearance, type ClearanceOptions } from "@/lib/clearanceCheck";
import { closedLidFit, closedLidLeastGap, isBoxOfLid, lidMates } from "@/lib/closedLid";
import { buildGroupedShapeFromSelection, groupedShape, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { setLanguage } from "@/lib/i18n";
import { lidBodyUp, lidClosedOnBox } from "@/lib/lidGroup";
import { groupedWithMagnets, lidForShapes, normalizeLidOptions, type LidOptions } from "@/lib/lidTool";
import { derivedLocalId } from "@/lib/localIds";
import { freeManifold } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { sceneShape } from "@/lib/shapeCatalog";
import { canonicalizeShape, cloneWorkplaneShapesWithFreshIds } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Check clearance measures a lid as it closes its box, wherever it lies (Discussion #3126): beside the box it was near
 * nothing, and on it the rim it rests on hid the gap at the side.
 */

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  setLanguage("en");
});

type Form = { kind?: "box" | "cylinder" | "polygon"; width?: number; depth?: number; sides?: number; rotation?: number };

async function openBox({ kind = "box", width = 80, depth = 60, sides, rotation = 0 }: Form = {}): Promise<WorkplaneShape> {
  const part = { name: "Box", color: "#c00", kind, x: 0, z: 0, rotation: 0, ...(sides ? { sides } : {}) };
  const made = await buildGroupedShapeFromSelection([
    sceneShape({ ...part, id: "outside", elevation: 0, width, depth, height: 30 }),
    sceneShape({ ...part, id: "inside", elevation: 2, width: width - 4, depth: depth - 4, height: 30, hole: true }),
  ], 1_000_000);
  return canonicalizeShape({ ...made.group!, groupOperation: "group", id: "box", name: "Box", rotation });
}

/** The box and its lid as Make lid leaves them. */
async function withLid(given: Partial<LidOptions>, form?: Form) {
  const options = normalizeLidOptions(given);
  let box = await openBox(form);
  const made = await lidForShapes([box], options);
  if (!made.lid) throw new Error(made.error);
  const pockets = [...(made.magnets?.pockets ?? []), ...(made.clickBumps ? [made.clickBumps.dimples] : [])];
  if (pockets.length) {
    const grouped = await groupedWithMagnets([box], { posts: made.magnets?.posts ?? [], pockets }, (shapes) => buildGroupedShapeFromSelection(shapes, 1_000_000));
    box = canonicalizeShape({ ...grouped.group!, groupOperation: "group", name: "Box" });
  }
  const lid: WorkplaneShape = { ...(options.placeOnBox ? lidClosedOnBox(made.lid, made.closed!) : made.lid), name: "Lid", lidFor: { body: box.id, options: { ...options }, up: lidBodyUp(box) } };
  return { box, lid };
}

const fit = async (shapes: WorkplaneShape[], options: Partial<ClearanceOptions> = {}) => (await checkClearance(shapes, options)).lids;

describe("a lid in the clearance check", () => {
  it.each([
    ["push-in", { type: "plug", gap: 0.2 }], ["push-in, tight", { type: "plug", gap: 0.05 }], ["cap", { type: "cap", gap: 0.15 }], ["both", { type: "both", gap: 0.1 }],
    ["stacking top", { type: "plug", gap: 0.2, stackTop: true }], ["magnets", { type: "plug", gap: 0.2, magnets: true, thickness: 3 }],
  ] as [string, Partial<LidOptions>][])("%s: the same gap beside the box and on it", async (_name, options) => {
    for (const placeOnBox of [false, true]) {
      const { box, lid } = await withLid({ ...options, placeOnBox });
      const [found, ...more] = await fit([box, lid]);
      expect(more).toEqual([]);
      expect(found).toMatchObject({ lid: lid.id, body: box.id, unchecked: null, overlap: null, tight: options.gap! < 0.1 });
      expect(Math.abs(found.gapMm! - options.gap!)).toBeLessThan(0.002);
      // The place is on the box, wherever the lid lies.
      expect(Math.abs(found.pointBody![0])).toBeLessThanOrEqual(40.001);
      expect(found.pointBody![1]).toBeGreaterThan(20);
      expect(Math.hypot(...found.pointBody!.map((value, axis) => value - found.pointLid![axis]))).toBeCloseTo(found.gapMm!, 5);
    }
  });

  it("finds nothing beside a flat lid", async () => {
    const { box, lid } = await withLid({ type: "flat" });
    expect(await fit([box, lid])).toMatchObject([{ unchecked: null, overlap: null, gapMm: null, tight: false }]);
  });

  it("leaves what it found before as it was, and finds no lid where there is none", async () => {
    const { box, lid } = await withLid({ type: "plug", placeOnBox: true });
    const plain = { ...lid, lidFor: undefined };
    const { lids, ...rest } = await checkClearance([box, lid]);
    const { lids: none, ...before } = await checkClearance([box, plain]);
    expect(lids).toHaveLength(1);
    expect(none).toEqual([]);
    expect(rest).toEqual(before);
    expect(rest.touching).toHaveLength(1);
  });

  it("follows a lid and a box that were moved, turned and turned over", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.12, handle: "tab" });
    const lying = { ...lid, x: 200, z: -90, rotation: 40, rotationX: 180, elevation: 7 };
    for (const standing of [box, { ...box, x: -30, z: 12, rotation: 65 }, { ...box, rotationX: 180 }, { ...box, rotationZ: 90, elevation: 40 }]) {
      const [found] = await fit([standing, lying]);
      expect(found).toMatchObject({ unchecked: null, overlap: null });
      expect(found.gapMm).toBeCloseTo(0.12, 2);
    }
  });

  it("finds how a lid lies on a box that is no rectangle, turned after the lid was made", async () => {
    const pentagon: Form = { kind: "polygon", sides: 5, width: 70, depth: 70 };
    for (const [options, rotation] of [[{ handle: "tab" }, 0], [{}, 25], [{ handle: "tab" }, 25]] as [Partial<LidOptions>, number][]) {
      const { box, lid } = await withLid({ type: "plug", gap: 0.2, ...options }, { ...pentagon, rotation });
      const [found] = await fit([{ ...box, rotation: 118 }, { ...lid, rotation: 17 }]);
      expect(found).toMatchObject({ unchecked: null, overlap: null });
      expect(found.gapMm).toBeCloseTo(0.2, 2);
    }
  }, 60_000);

  it("finds the way a lid goes on past the magnet posts of a box with eight sides", async () => {
    // Which four of the eight corners get a magnet hangs on where the box stands, so made again it can be the other four.
    const { box, lid } = await withLid({ type: "both", gap: 0.4, magnets: true, thickness: 4 }, { kind: "polygon", sides: 8, width: 110, depth: 110 });
    for (const rotation of [0, 45, 90, 135]) {
      const [found] = await fit([{ ...box, x: 21, elevation: 9 }, { ...lid, rotation }]);
      expect(found).toMatchObject({ unchecked: null, overlap: null });
      expect(found.gapMm).toBeCloseTo(0.4, 1);
    }
  }, 60_000);

  it("says when a lid does not go on, and shows what is in the way", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.1 });
    // 1 mm wider: the lip runs 0.4 mm into the wall on both sides.
    const result = await checkClearance([box, { ...lid, width: lid.width! + 1 }]);
    const [found] = result.lids;
    expect(found.gapMm).toBeNull();
    expect(found.overlap!.volumeMm3).toBeGreaterThan(50);
    expect(Math.max(...found.overlap!.box.max)).toBeLessThanOrEqual(40.001);
    expect(clearanceRows(result, DEFAULT_WORKPLANE_WORKSPACE)).toMatchObject([{ kind: "overlap", a: "Lid", b: "Box" }]);
    expect(clearanceMarkFor(result, found.key, DEFAULT_WORKPLANE_WORKSPACE, 1)).toMatchObject({ kind: "overlap", box: found.overlap!.box });
  });

  it("measures a lid made a little wider or narrower by hand", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.2 });
    expect((await fit([box, { ...lid, width: lid.width! + 0.2 }]))[0].gapMm).toBeCloseTo(0.1, 1);
    // However wide the gap: the search length is for the pairs only.
    expect((await fit([box, { ...lid, width: lid.width! - 4, depth: lid.depth! - 4 }], { searchLength: 1 }))[0].gapMm).toBeGreaterThan(1.9);
  });

  it("measures a lid and its box within a bundle, and lids scaled with their box not at all", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.2 });
    const bundle = { ...groupedShape([box, lid])!, groupOperation: "bundle" as const };
    const [found] = await fit([bundle]);
    expect(found).toMatchObject({ unchecked: null, lid: bundle.id, body: bundle.id });
    expect(found.gapMm).toBeCloseTo(0.2, 2);
    for (const by of [0.5, 1.1, 2]) {
      const scaled = [box, lid].map((shape) => ({ ...shape, width: shape.width! * by, depth: shape.depth! * by, height: shape.height * by }));
      expect(await fit(scaled)).toMatchObject([{ unchecked: "changed", overlap: null }]);
    }
  });

  it("says when the fit was not checked", async () => {
    const { box, lid } = await withLid({ type: "plug" });
    const as = (options: Partial<LidOptions>) => ({ ...lid, lidFor: { ...lid.lidFor!, options: { ...lid.lidFor!.options, ...options } } });
    for (const options of [{ type: "screw" }, { type: "bayonet" }, { type: "bayonetIn" }, { type: "slide" }, { hinge: true }, { latches: 1 }, { split: "each" }] as Partial<LidOptions>[]) {
      expect(await fit([box, as(options)])).toMatchObject([{ unchecked: "kind", gapMm: null }]);
    }
    expect(await fit([box, { ...lid, width: 40 }])).toMatchObject([{ unchecked: "changed" }]);
    expect(await fit([box, lid], { triangleLimit: 1000 })).toMatchObject([{ unchecked: null }]);
    // No lid tool made this one, and a hidden or missing box leaves nothing to close.
    expect(await fit([{ ...box, hidden: true }, lid])).toEqual([]);
    expect(await fit([lid])).toEqual([]);
  });

  it("does not take click bumps in their dimples for a tight lid", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.25, clickBumps: true });
    expect(await fit([box, lid], { leastLidGap: 0.25 })).toMatchObject([{ unchecked: null, overlap: null, tight: false }]);
  });

  it("goes by the printer's play, not by the minimum gap for parts printed together", async () => {
    expect(closedLidLeastGap(null)).toBe(0.1);
    expect(closedLidLeastGap(0.25)).toBe(0.25);
    const { box, lid } = await withLid({ type: "plug", gap: 0.2 });
    const result = await checkClearance([box, lid], { threshold: 0.3 });
    expect(result.lids[0].tight).toBe(false);
    expect(reclassifyClearance(result, 2).lids).toEqual(result.lids);
    expect((await fit([box, lid], { leastLidGap: closedLidLeastGap(0.25) }))[0].tight).toBe(true);
  });

  it("measures the lid also when only it or only its box is checked", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.05 });
    const other = sceneShape({ id: "other", name: "Other", kind: "box", color: "#0c0", x: 0, z: 200, elevation: 0, width: 10, depth: 10, height: 10 });
    const design = [box, lid, other];
    expect(lidMates([lid], design)).toEqual([box]);
    expect(lidMates([box], design)).toEqual([lid]);
    expect(lidMates([other], design)).toEqual([]);
    expect(lidMates(design, design)).toEqual([]);
    expect(lidMates([lid], [{ ...box, hidden: true }, lid])).toEqual([]);
    // A loose hole through the box that is not checked itself is cut out of it as well: it takes the wall beside the lid's rim away.
    const bore = { ...box, id: "bore", kind: "box", groupedShapes: undefined, groupOperation: undefined, importedMesh: undefined, hole: true, width: box.width + 2, depth: box.depth + 2 } as WorkplaneShape;
    expect((await checkClearance([lid], { lidMates: [box], looseHoles: [{ ...bore, elevation: 10 }] })).lids[0].gapMm).toBeNull();
    const result = await checkClearance([lid], { lidMates: [box] });
    expect(result.parts).toHaveLength(1);
    expect(result.lids).toMatchObject([{ body: "box", tight: true }]);
  });

  it("measures the lid of a copied bundle as well", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.2 });
    const bundle = { ...groupedShape([box, lid]), groupOperation: "bundle" as const };
    const [copy] = cloneWorkplaneShapesWithFreshIds([bundle], "copy");
    const found = await fit([bundle, { ...copy, x: 300 }]);
    expect(found.map((entry) => entry.unchecked)).toEqual([null, null]);
    expect(new Set(found.map((entry) => entry.body))).toEqual(new Set([bundle.id, copy.id]));
    // A hollowed or rounded box remembers how it was, under the id it had before the bundle.
    const rounded = { ...box, edgeTreatmentHistory: [{ before: { ...box } }] } as unknown as WorkplaneShape;
    const [other] = cloneWorkplaneShapesWithFreshIds([{ ...groupedShape([lid, rounded])!, groupOperation: "bundle" }], "copy");
    const [lidCopy, boxCopy] = other.groupedShapes!;
    expect(lidCopy.lidFor?.body).toBe(boxCopy.id);
  });

  it("knows the box from the lid and its loose parts where all come from one that was in a group", () => {
    const part = (id: string, extra: Partial<WorkplaneShape> = {}) => ({ ...sceneShape({ id, name: id, kind: "box", color: "#c00", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 }), ...extra });
    const boxId = derivedLocalId("box-1", "ungroup");
    const [box, gasket] = [part(boxId), part(`${boxId}-gasket-7`)];
    const lid = part(`${boxId}-lid-7`, { lidFor: { body: boxId, options: {}, parts: [gasket.id] } });
    expect([box, gasket, lid].map((shape) => isBoxOfLid(shape, lid))).toEqual([true, false, false]);
    const copyOf = (...shapes: WorkplaneShape[]) => cloneWorkplaneShapesWithFreshIds(shapes, "copy");
    expect(copyOf(lid)[0].lidFor).toBeUndefined();
    expect(copyOf(gasket, lid)[1].lidFor).toBeUndefined();
    const [boxCopy, lidCopy] = copyOf(box, lid);
    expect(lidCopy.lidFor).toEqual({ body: boxCopy.id, options: {} });
    const [bundle] = copyOf({ ...groupedShape([lid, box])!, groupOperation: "bundle" });
    expect(bundle.groupedShapes![0].lidFor?.body).toBe(bundle.groupedShapes![1].id);
  });

  it("keeps what belongs together within the state a copied group remembers, and leads nothing outside into it", () => {
    const part = (id: string, extra: Partial<WorkplaneShape> = {}) => ({ ...sceneShape({ id, name: id, kind: "box", color: "#c00", x: 0, z: 0, elevation: 0, width: 10, depth: 10, height: 10 }), ...extra });
    const lidFor = { body: "box-1", options: {} };
    const before = part("group-1", { groupedShapes: [part("box-1"), part("lid-1", { lidFor }), part("pin-1", { insertFor: { body: "box-1" } } as Partial<WorkplaneShape>)] });
    const rounded = part("group-1", { edgeTreatmentHistory: [{ before }] } as unknown as Partial<WorkplaneShape>);
    const [copy, outside] = cloneWorkplaneShapesWithFreshIds([rounded, part("lid-2", { lidFor })], "copy");
    const [box, lid, pin] = copy.edgeTreatmentHistory![0].before.groupedShapes!;
    expect(copy.edgeTreatmentHistory![0].before.id).toBe(copy.id);
    expect([lid.lidFor?.body, pin.insertFor?.body]).toEqual([box.id, box.id]);
    expect(outside.lidFor).toBeUndefined();
    // A lid's own memory follows the box that is there.
    const [boxNow, lidNow] = cloneWorkplaneShapesWithFreshIds([part("box-1"), part("lid-1", { lidFor, edgeTreatmentHistory: [{ before: part("lid-1", { lidFor }) }] } as unknown as Partial<WorkplaneShape>)], "copy");
    expect(lidNow.edgeTreatmentHistory![0].before.lidFor?.body).toBe(boxNow.id);
  });

  it("gives the lid a row of its own, with its place in the view", async () => {
    const { box, lid } = await withLid({ type: "plug", gap: 0.05 });
    const result = await checkClearance([box, lid]);
    const [row, ...more] = clearanceRows(result, DEFAULT_WORKPLANE_WORKSPACE);
    expect(more).toEqual([]);
    expect(row).toMatchObject({ kind: "tight", a: "Lid", b: "Box", detail: "closed: only 0.05 mm at the side, it may not go on" });
    expect(clearanceRowIds(result, row.key)).toEqual([lid.id, "box"]);
    expect(clearanceMarkFor(result, row.key, DEFAULT_WORKPLANE_WORKSPACE, 1)).toMatchObject({ kind: "tight", a: result.lids[0].pointLid, b: result.lids[0].pointBody, label: "0.05 mm" });
  });

  it("tracks each Manifold handle immediately in created and frees gapBeside slices via freeManifold", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { box, lid } = await withLid({ type: "plug", gap: 0.2 });

    // 1. Failing inside closedAs after lying is created still leaves lying in created.
    {
      const created: ManifoldSolid[] = [];
      try {
        const lidSolid = targetsToManifoldSolid(runtime, [lid], created)!;
        const bodySolid = targetsToManifoldSolid(runtime, [box], created)!;
        let readyForClosedAs = false;
        let trackedLying: ManifoldSolid | null = null;
        const wrappedBody = Object.create(bodySolid) as ManifoldSolid;
        wrappedBody.transform = (matrix) => {
          readyForClosedAs = true;
          return bodySolid.transform(matrix);
        };
        const wrappedLid = Object.create(lidSolid) as ManifoldSolid;
        wrappedLid.transform = (matrix) => {
          const straight = lidSolid.transform(matrix);
          const wrappedStraight = Object.create(straight) as ManifoldSolid;
          wrappedStraight.transform = (move) => {
            const transformed = straight.transform(move);
            if (!readyForClosedAs) return transformed;
            trackedLying = transformed;
            const wrappedLying = Object.create(transformed) as ManifoldSolid;
            wrappedLying.translate = () => {
              throw new Error("translate failed");
            };
            return wrappedLying;
          };
          return wrappedStraight;
        };
        await expect(closedLidFit(runtime, { lid, body: box }, wrappedLid, wrappedBody, 0.1, created)).rejects.toThrow("translate failed");
        expect(trackedLying).not.toBeNull();
        expect(created.some((handle) => handle === trackedLying || Object.getPrototypeOf(handle) === trackedLying)).toBe(true);
      } finally {
        new Set(created).forEach(freeManifold);
      }
    }

    // 2. Failing on the second transform in gapBeside leaves the first upright handle in created.
    {
      const created: ManifoldSolid[] = [];
      try {
        const lidSolid = targetsToManifoldSolid(runtime, [lid], created)!;
        const bodySolid = targetsToManifoldSolid(runtime, [box], created)!;
        let countBeforeGapBeside = 0;
        const wrappedBody = Object.create(bodySolid) as ManifoldSolid;
        wrappedBody.transform = (matrix) => {
          const around = bodySolid.transform(matrix);
          const wrappedAround = Object.create(around) as ManifoldSolid;
          wrappedAround.transform = () => {
            countBeforeGapBeside = created.length;
            throw new Error("upright body failed");
          };
          return wrappedAround;
        };
        await expect(closedLidFit(runtime, { lid, body: box }, lidSolid, wrappedBody, 0.1, created)).rejects.toThrow("upright body failed");
        // lid's upright handle was pushed right before body.transform threw.
        expect(countBeforeGapBeside).toBeGreaterThan(0);
        expect(created.length).toBe(countBeforeGapBeside);
        const uprightLid = created[created.length - 1];
        expect(uprightLid).not.toBe(lidSolid);
        expect(uprightLid).not.toBe(bodySolid);
      } finally {
        new Set(created).forEach(freeManifold);
      }
    }

    // 3. A kernel memory fault from slice.delete() in gapBeside's finally does not mask the original error.
    {
      const created: ManifoldSolid[] = [];
      try {
        const lidSolid = targetsToManifoldSolid(runtime, [lid], created)!;
        const bodySolid = targetsToManifoldSolid(runtime, [box], created)!;
        const wrappedBody = Object.create(bodySolid) as ManifoldSolid;
        wrappedBody.transform = (matrix) => {
          const around = bodySolid.transform(matrix);
          const wrappedAround = Object.create(around) as ManifoldSolid;
          wrappedAround.transform = (up) => {
            const upright = around.transform(up);
            const wrappedUpright = Object.create(upright) as ManifoldSolid;
            wrappedUpright.slice = (level) => {
              const slice = upright.slice(level);
              const wrappedSlice = Object.create(slice) as ReturnType<ManifoldSolid["slice"]>;
              wrappedSlice.delete = () => {
                slice.delete();
                throw new WebAssembly.RuntimeError("memory access out of bounds");
              };
              return wrappedSlice;
            };
            return wrappedUpright;
          };
          return wrappedAround;
        };
        // Even if slice.delete() throws a WebAssembly.RuntimeError, freeManifold absorbs it and the fit succeeds.
        const result = await closedLidFit(runtime, { lid, body: box }, lidSolid, wrappedBody, 0.1, created);
        expect(result.unchecked).toBeNull();
        expect(result.gapMm).toBeCloseTo(0.2, 2);
      } finally {
        new Set(created).forEach(freeManifold);
      }
    }
  });
});
