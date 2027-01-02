import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { Manifold } from "manifold-3d";
import { DRAWER_CABINET_DEFAULTS, DRAWER_CABINET_LIMITS, drawerCabinetCounts, drawerCabinetMeasures, drawerCabinetPlan, normalizeDrawerCabinetSettings } from "@/lib/drawerCabinet";
import type { DrawerCabinetSettings, WorkplaneShape } from "@/types/layerling";

/*
 * The drawer cabinet (Discussion #3322) through the REAL mesh kernel (Manifold) and the REAL STEP exporter on OpenCascade:
 * every part is one solid body, put together they do not reach into each other, and the joints hold.
 */

// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let manifoldFromMeshData: typeof import("@/lib/editorBooleans").manifoldFromMeshData;
let exportSolidVolume: typeof import("@/lib/editorBooleans").exportSolidVolume;
let meshCore: typeof import("@/lib/editorMeshCore");
let cabinet: typeof import("@/lib/editorDrawerCabinet");

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ manifoldFromMeshData, exportSolidVolume } = await import("@/lib/editorBooleans"));
  meshCore = await import("@/lib/editorMeshCore");
  cabinet = await import("@/lib/editorDrawerCabinet");
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

const settingsOf = (patch: Partial<DrawerCabinetSettings>) => normalizeDrawerCabinetSettings({ ...DRAWER_CABINET_DEFAULTS, ...patch })!;

/** The smallest and the largest of everything, thick walls with no play, and thin walls with much of it. */
const { min, max } = Object.fromEntries((["min", "max"] as const).map((end) => [end, Object.fromEntries(Object.entries(DRAWER_CABINET_LIMITS).map(([key, limits]) => [key, limits[end]]))])) as Record<"min" | "max", Partial<DrawerCabinetSettings>>;
const CASES: Array<[string, Partial<DrawerCabinetSettings>]> = [
  ["the default", {}],
  ["the smallest", min],
  ["thick walls in a small cabinet", { ...max, width: 100, height: 70, depth: 40, handle: "notch" }],
  ["one compartment, no play", { columns: 1, rows: 1, play: 0, handle: "none" }],
  ["a tall one with a single column", { width: 80, height: 240, columns: 1, rows: 7, wall: 3, divider: 1.2, play: 0.5 }],
];

/** The cabinet's parts as solids, by name. */
async function solids(settings: DrawerCabinetSettings) {
  const runtime = await meshCore.getManifoldRuntime();
  const shape = await cabinet.drawerCabinetShape(settings);
  const parts = shape.groupedShapes ?? [];
  return parts.map((part: WorkplaneShape) => ({ name: part.name, part, solid: joined(manifoldFromMeshData(runtime, meshCore.meshForShape(part)) as Manifold) }));

  // A part without grooves is kept as its pieces; an export joins them, and so does this.
  function joined(solid: Manifold) {
    return runtime.Manifold.union(solid.decompose());
  }
}

describe("the drawer cabinet in the kernels (Discussion #3322)", () => {
  it.each(CASES)("%s: every part is one body and lies on the plate, beside the others", async (_, patch) => {
    const settings = settingsOf({ ...patch, part: "all" });
    const made = await solids(settings);
    const counts = drawerCabinetCounts(settings);
    expect(made).toHaveLength(counts.deck + counts.side + counts.back + counts.shelf + counts.divider + 1);
    for (const { name, solid } of made) {
      expect(solid.decompose(), name).toHaveLength(1);
      expect(solid.boundingBox().min[1], name).toBeCloseTo(0, 4);
    }
    for (let a = 0; a < made.length; a += 1) for (let b = a + 1; b < made.length; b += 1) expect(made[a].solid.minGap(made[b].solid, 6)).toBeGreaterThan(4.9);
  });

  it.each(CASES)("%s: put together, no part reaches into another, and the whole has the size asked for", async (_, patch) => {
    const settings = settingsOf({ ...patch, part: "assembled", handle: "none" });
    const made = await solids(settings);
    for (let a = 0; a < made.length; a += 1) {
      for (let b = a + 1; b < made.length; b += 1) expect(made[a].solid.intersect(made[b].solid).volume(), `${made[a].name} in ${made[b].name}`).toBeLessThan(0.05);
    }
    const boxes = made.map(({ solid }) => solid.boundingBox());
    const size = [0, 1, 2].map((axis) => Math.max(...boxes.map((box) => box.max[axis])) - Math.min(...boxes.map((box) => box.min[axis])));
    [settings.width, settings.height, settings.depth].forEach((wanted, axis) => expect(size[axis]).toBeCloseTo(wanted, 3));
  });

  it.each(CASES)("%s: the joints hold in every direction but the one they are put together in", async (_, patch) => {
    const settings = settingsOf({ ...patch, part: "assembled", handle: "none" });
    const made = await solids(settings);
    const all = (name: string) => made.filter((entry) => entry.name === name).map((entry) => entry.solid);
    const [base, top] = all("Top or base");
    const [left, right] = all("Side");
    const hits = (moved: Manifold, by: [number, number, number], others: Manifold[]) => others.some((other) => moved.translate(by).intersect(other).volume() > 0.05);
    // Further than the play on both sides of a joint.
    const far = 2 * settings.play + 0.2;
    for (const side of [left, right]) {
      expect(hits(side, [far, 0, 0], [base])).toBe(true);
      expect(hits(side, [-far, 0, 0], [base])).toBe(true);
      // Lifted off, also when it leans away from the slope by all its play.
      for (const aside of [-settings.play, 0, settings.play]) expect(hits(side, [aside, far, 0], [base])).toBe(true);
      expect(hits(side, [0, 0, far], [base])).toBe(true);
    }
    for (const aside of [-settings.play, 0, settings.play]) expect(hits(top, [aside, far, 0], [left, right])).toBe(true);
    expect(hits(top, [0, 0, -far], [left, right])).toBe(true);
    // The way they go together is free: the sides from behind onto the base, the back from above, the top over them from the front.
    const inner = made.filter((entry) => !["Top or base", "Side", "Back", "Drawer"].includes(entry.name)).map((entry) => entry.solid);
    const [back] = all("Back");
    for (const step of [1, 7, settings.depth / 2, settings.depth - 1]) {
      expect(hits(left, [0, 0, -step], [base])).toBe(false);
      for (const part of inner) expect(hits(part, [0, 0, -step], [base, left, right])).toBe(false);
      expect(hits(top, [0, 0, step], [base, left, right, back, ...inner])).toBe(false);
      expect(hits(back, [0, step, 0], [base, left, right, ...inner])).toBe(false);
    }
    // Shelves and dividers cannot come out in front, nor behind once the back stands there.
    for (const part of inner) {
      expect(hits(part, [0, 0, far], [base, left, right])).toBe(true);
      expect(hits(part, [0, 0, -far], [back])).toBe(true);
    }
    // A drawer comes out in front, and is stopped by the back.
    const [drawer] = all("Drawer");
    for (const step of [1, settings.depth / 2, settings.depth]) expect(hits(drawer, [0, 0, step], [base, top, left, right, ...inner])).toBe(false);
    expect(hits(drawer, [0, 0, -settings.gap - far], [back])).toBe(true);
  });

  it("the pull stands out in front with its slope below, and the drawer stays open", async () => {
    const runtime = await meshCore.getManifoldRuntime();
    const settings = settingsOf({ part: "drawer" });
    const shape = await cabinet.drawerCabinetShape(settings);
    const solid = manifoldFromMeshData(runtime, meshCore.meshForShape(shape)) as Manifold;
    const { drawer, room } = drawerCabinetMeasures(settings);
    const { min: low, max: high } = solid.boundingBox();
    expect(high[1] - low[1]).toBeCloseTo(drawer.height, 3);
    expect(high[2] - low[2]).toBeCloseTo(drawer.depth + 10, 3);
    const front = high[2] - 10;
    const pullAt = (y: number) => solid.intersect(runtime.Manifold.cube([200, 0.02, 200], true).translate([0, y, front + 100.01])).boundingBox().max[2] - front;
    expect(pullAt(drawer.height - 1)).toBeCloseTo(10, 1);
    expect(pullAt(drawer.height - 7)).toBeCloseTo(5, 1);
    const box = drawer.width * drawer.height * drawer.depth - room.width * room.height * room.depth;
    const pull = drawer.width / 2 * (10 * 2 + 50);
    expect(Math.abs(solid.volume() - box - pull) / (box + pull)).toBeLessThan(0.001);
  });

  it.each(["all", "assembled"] as const)("goes out as exact bodies in a STEP file: %s", async (part) => {
    const settings = settingsOf({ part, columns: 2, rows: 2 });
    const shape = await cabinet.drawerCabinetShape(settings);
    const printed = await exportSolidVolume([shape]);
    expect(printed.unionFailed).toBe(0);
    const { blob, skipped } = await exportShapesToStep([shape]);
    expect(skipped).toEqual([]);
    expect(await blob.text()).toContain("PLANE(");
    const read = await brep.importSTEP(blob);
    if (!read.ok) throw new Error("reimport failed");
    const volume = brep.measureVolume(read.value);
    if (!volume.ok) throw new Error("measureVolume failed");
    expect(Math.abs(volume.value - printed.volumeMm3) / printed.volumeMm3).toBeLessThan(0.0005);
    if (part === "all") expect(brep.getSolids(read.value)).toHaveLength(drawerCabinetPlan(settings).places.length);
  });
});
