import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, previewSplitConnectors, splitShapeByPlane, withConnectorsNote } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { MAX_AUTO_LIP_WIDTH, SPLIT_CONNECTOR_DEFAULTS, lipWidthFor, normalizeSplitConnectorOptions } from "@/lib/splitConnectors";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2181: a long hollow part split in two, with a lip round its bore that goes into the other half.

const lip = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "lip" as const };
const across: { axis: "y"; normal: [number, number, number]; position: number } = { axis: "y", normal: [0, 1, 0], position: 20 };

function shape(id: string, kind: string, width: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color: "#2f9bd8", x: 0, z: 0, elevation: 0, size: width, width, depth: width, height, rotation: 0, locked: false, hidden: false, sides: 96, ...extra } as WorkplaneShape;
}

async function tube(outer: number, bore: number) {
  const built = await buildGroupedShapeFromSelection([shape("outer", "cylinder", outer, 40), shape("bore", "cylinder", bore, 60, { elevation: -10, hole: true })], 400_000);
  if (!built.group) throw new Error("no tube");
  return built.group;
}

/** How far the corners of a body at a height lie from the axis: the nearest and the farthest. */
function radii(body: WorkplaneShape, height: number) {
  const found = meshForShape(body).vertices.filter(([, y]) => Math.abs(y - height) < 0.01).map(([x, , z]) => Math.hypot(x, z));
  return [Math.min(...found), Math.max(...found)];
}

describe("how wide a lip gets", () => {
  it("takes half of what the clearance leaves of the wall, at most 3 mm", () => {
    expect(lipWidthFor(4.2, lip)).toBeCloseTo(2, 6);
    expect(lipWidthFor(20, lip)).toBe(MAX_AUTO_LIP_WIDTH);
  });

  it("is nothing where the lip or the wall left beside it would be thinner than 0.8 mm", () => {
    expect(lipWidthFor(1.7, lip)).toBeNull();
    expect(lipWidthFor(1.9, lip)).toBeCloseTo(0.85, 6);
    expect(lipWidthFor(4, { ...lip, lipWidth: 3.5 })).toBeNull();
    expect(lipWidthFor(4, { ...lip, lipWidth: 1.2 })).toBe(1.2);
  });

  it("keeps a width of 0 as the wall's choice and holds one typed within its limits", () => {
    expect(normalizeSplitConnectorOptions({ kind: "lip" }).lipWidth).toBe(0);
    expect(normalizeSplitConnectorOptions({ lipWidth: 0.2 }).lipWidth).toBe(0.8);
    expect(normalizeSplitConnectorOptions({ lipWidth: -1 }).lipWidth).toBe(0);
  });
});

describe("a tube split with a lip", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("stands a ring round the bore on the minus half, into a wider recess in the plus half", async () => {
    // Outer 20, bore 12: a wall of 4 mm, so the lip is (4 - 0.2) / 2 = 1.9 mm wide.
    const result = await splitShapeByPlane(await tube(20, 12), across, lip);
    if (!result.parts) throw new Error(result.error);
    const [plus, minus] = result.parts;
    expect(result.parts).toHaveLength(2);
    expect(result.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    // The minus half reaches the lip's height above the cut: the depth less the end play.
    expect(minus.height).toBeCloseTo(20 + lip.depth - 0.3, 2);
    expect(plus.height).toBeCloseTo(20, 2);
    // Its tip is a step narrower; the bore stays as it was.
    const [tipInner, tipOuter] = radii(minus, 20 + lip.depth - 0.3);
    expect(tipInner).toBeCloseTo(6, 1);
    expect(tipOuter).toBeCloseTo(6 + 1.9 - 0.3, 1);
    // The recess ends the depth into the plus half, 0.2 mm wider than the lip.
    const floor = radii(plus, 20 + lip.depth);
    expect(floor[1]).toBeGreaterThan(8);
  });

  it("makes the two halves fit: put back together they share no material", async () => {
    const result = await splitShapeByPlane(await tube(20, 12), across, lip);
    if (!result.parts) throw new Error(result.error);
    const shared = await buildIntersectionShapeFromSelection(result.parts, 400_000);
    expect(shared.group).toBeNull();
    // The same check finds the overlap once the two are pushed into each other.
    const pushed = await buildIntersectionShapeFromSelection([result.parts[0], { ...result.parts[1], x: result.parts[1].x + 0.6 }], 400_000);
    expect(pushed.group).toBeTruthy();
  });

  // The lip's inner face once lay on the bore's own and left hundreds of slivers, drawn as lines down the bore.
  it("leaves no slivers along the seam", async () => {
    const result = await splitShapeByPlane(await tube(20, 12), across, lip);
    if (!result.parts) throw new Error(result.error);
    for (const half of result.parts) {
      const mesh = meshForShape(half);
      const thin = mesh.faces.filter((face) => {
        const [p, q, r] = face.map((index) => mesh.vertices[index]);
        const u = q.map((value, axis) => value - p[axis]);
        const v = r.map((value, axis) => value - p[axis]);
        const twice = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
        const longest = Math.max(...[[p, q], [q, r], [r, p]].map(([from, to]) => Math.hypot(...from.map((value, axis) => value - to[axis]))));
        return twice / longest < 0.002;
      });
      expect(thin).toHaveLength(0);
    }
  });

  /** The separate shells of a body: faces that share a corner belong together. */
  function shells(body: WorkplaneShape) {
    const mesh = meshForShape(body);
    const keys = mesh.vertices.map((vertex) => vertex.map((value) => Math.round(value * 1e4)).join(" "));
    const parent = new Map<string, string>(keys.map((key) => [key, key]));
    const root = (key: string): string => {
      let at = key;
      while (parent.get(at) !== at) at = parent.get(at)!;
      parent.set(key, at);
      return at;
    };
    for (const [first, ...others] of mesh.faces) for (const other of others) parent.set(root(keys[other]), root(keys[first]));
    return new Set(mesh.faces.map(([first]) => root(keys[first]))).size;
  }

  // The lip is joined to its half over the cut face only: it must be one body, on a tilted cut too.
  it("is one body with its lip, on a straight and on a tilted cut", async () => {
    for (const degrees of [0, 7, 18, 33]) {
      const angle = (degrees * Math.PI) / 180;
      const normal: [number, number, number] = [Math.sin(angle) * 0.6, Math.cos(angle), Math.sin(angle) * 0.8];
      const result = await splitShapeByPlane(await tube(20, 12), { axis: "y", normal, position: 20 * normal[1] }, lip);
      if (!result.parts) throw new Error(result.error);
      expect([degrees, result.connectors?.placed]).toEqual([degrees, 1]);
      expect([degrees, shells(result.parts[0]), shells(result.parts[1])]).toEqual([degrees, 1, 1]);
    }
  });

  it("follows a square tube", async () => {
    const built = await buildGroupedShapeFromSelection([shape("outer", "box", 24, 40), shape("bore", "box", 16, 60, { elevation: -10, hole: true })], 400_000);
    const result = await splitShapeByPlane(built.group!, across, lip);
    if (!result.parts) throw new Error(result.error);
    expect(result.connectors).toMatchObject({ placed: 1 });
    const tip = meshForShape(result.parts[1]).vertices.filter(([, y]) => Math.abs(y - (20 + lip.depth - 0.3)) < 0.01);
    // Square corners stay square: the tip's corners lie 8 + 1.9 - 0.3 from the middle along both sides.
    expect(Math.max(...tip.map(([x]) => x))).toBeCloseTo(9.6, 2);
    expect(Math.max(...tip.map(([, , z]) => z))).toBeCloseTo(9.6, 2);
  });

  it("splits without where the wall is too thin, and a solid rod has no lip", async () => {
    for (const body of [await tube(20, 17), shape("rod", "cylinder", 20, 40)]) {
      const result = await splitShapeByPlane(body, across, lip);
      if (!result.parts) throw new Error(result.error);
      expect(result.connectors).toMatchObject({ placed: 0, faces: 1, tooSmall: 1 });
      expect(result.parts[1].height).toBeCloseTo(20, 2);
    }
  });

  it("makes a lip shallower on a short half, and leaves it out when even 2 mm would go through", async () => {
    const shallow = await splitShapeByPlane(await tube(20, 12), { ...across, position: 36 }, lip);
    if (!shallow.parts) throw new Error(shallow.error);
    expect(shallow.connectors).toMatchObject({ placed: 1, tooThin: 0, lipDepth: 3.4 });
    expect(shallow.parts[1].height).toBeCloseTo(36 + 3.4 - 0.3, 2);

    const tooShort = await splitShapeByPlane(await tube(20, 12), { ...across, position: 38 }, lip);
    if (!tooShort.parts) throw new Error(tooShort.error);
    expect(tooShort.connectors).toMatchObject({ placed: 0, tooThin: 1 });
  });

  it("keeps a hollowed sphere intact when split above its middle, and reports the shallower depth", async () => {
    // 80 mm hollow sphere with 4 mm wall (outer R=40, inner R=36, centre at y=40).
    const built = await buildGroupedShapeFromSelection([
      shape("outer", "sphere", 80, 80),
      shape("bore", "sphere", 72, 72, { elevation: 4, hole: true }),
    ], 400_000);
    if (!built.group) throw new Error("no hollow sphere");

    // First split below the middle (y=28): full depth fits.
    const first = await splitShapeByPlane(built.group, { axis: "y", normal: [0, 1, 0], position: 28 }, lip);
    if (!first.parts) throw new Error(first.error);
    expect(first.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(first.connectors?.lipDepth).toBeUndefined();
    expect([shells(first.parts[0]), shells(first.parts[1])]).toEqual([1, 1]);

    // Second split on the upper part above the middle (y=56): prefers a sturdier >= 1.2 mm lip (>= 3 mm deep) over a thin 0.8 mm lip.
    const second = await splitShapeByPlane(first.parts[0], { axis: "y", normal: [0, 1, 0], position: 56 }, lip);
    if (!second.parts) throw new Error(second.error);
    const [cap, middle] = second.parts;
    expect(second.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(second.connectors?.lipDepth).toBeDefined();
    expect(second.connectors!.lipDepth!).toBeGreaterThanOrEqual(3);
    expect(second.connectors!.lipDepth!).toBeLessThan(4.2);
    // Both halves stay one connected body each.
    expect([shells(cap), shells(middle)]).toEqual([1, 1]);
    // Put back together they share no material.
    const shared = await buildIntersectionShapeFromSelection([cap, middle], 400_000);
    expect(shared.group).toBeNull();
    // Outer wall beside the recess stays at least 0.8 mm thick at the recess floor.
    const recessDepth = second.connectors!.lipDepth!;
    const [recessInner, recessOuter] = radii(cap, 56 + recessDepth);
    expect(recessOuter - recessInner).toBeGreaterThanOrEqual(0.8 - 0.05);

    // Preview reports the same shallower depth and a lip width of at least ~1.2 mm.
    const preview = await previewSplitConnectors([first.parts[0]], { axis: "y", normal: [0, 1, 0], position: 56 }, lip);
    expect(preview.tally).toEqual(second.connectors);
    const lipRadii = preview.lips!.map((ring) => Math.max(...ring.map(([x, , z]) => Math.hypot(x, z)))).sort((a, b) => a - b);
    expect(lipRadii[1] - lipRadii[0]).toBeGreaterThanOrEqual(1.18);
    // Post-split status message mentions the shallower depth.
    expect(withConnectorsNote("Split into 2.", "lip", second.connectors)).toContain(`${recessDepth.toFixed(1)} mm`);

    // On a thinner 3 mm hollow sphere at y=56, >= 1.2 mm cannot reach 3 mm depth, so it falls back to thinner/shallower down to 2 mm.
    const thinner = await buildGroupedShapeFromSelection([
      shape("outer", "sphere", 80, 80),
      shape("bore", "sphere", 74, 74, { elevation: 3, hole: true }),
    ], 400_000);
    const steep = await splitShapeByPlane(thinner.group!, { axis: "y", normal: [0, 1, 0], position: 56 }, lip);
    if (!steep.parts) throw new Error(steep.error);
    expect(steep.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(steep.connectors!.lipDepth!).toBeGreaterThanOrEqual(2);
    expect(steep.connectors!.lipDepth!).toBeLessThan(3);
    expect([shells(steep.parts[0]), shells(steep.parts[1])]).toEqual([1, 1]);
  });

  it("ignores through-openings (windows, round holes, slots, corner windows) instead of shrinking or dropping the lip", async () => {
    // 4x4 mm box window through one wall at x=8, starting 1 mm or 2.5 mm above the cut face.
    for (const startOffset of [1, 2.5]) {
      const built = await buildGroupedShapeFromSelection([
        shape("outer", "cylinder", 20, 40),
        shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
        shape("window", "box", 6, 4, { x: 8, depth: 4, elevation: 20 + startOffset, hole: true }),
      ], 400_000);
      const result = await splitShapeByPlane(built.group!, across, lip);
      if (!result.parts) throw new Error(result.error);
      expect([startOffset, result.connectors]).toEqual([startOffset, { placed: 1, faces: 1, tooSmall: 0, tooThin: 0 }]);
      expect([startOffset, shells(result.parts[0]), shells(result.parts[1])]).toEqual([startOffset, 1, 1]);
      const shared = await buildIntersectionShapeFromSelection(result.parts, 400_000);
      expect(shared.group).toBeNull();
    }

    // Round transverse hole (cylinder along X through one wall).
    const roundHole = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      shape("port", "cylinder", 4, 8, { x: 8, elevation: 21, rotationZ: 90, hole: true }),
    ], 400_000);
    const roundRes = await splitShapeByPlane(roundHole.group!, across, lip);
    if (!roundRes.parts) throw new Error(roundRes.error);
    expect(roundRes.connectors).toEqual({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect([shells(roundRes.parts[0]), shells(roundRes.parts[1])]).toEqual([1, 1]);
    expect((await buildIntersectionShapeFromSelection(roundRes.parts, 400_000)).group).toBeNull();

    // Slot starting just above the cut face going all the way up.
    const slotted = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      shape("slot", "box", 6, 25, { x: 8, depth: 3, elevation: 20.5, hole: true }),
    ], 400_000);
    const slotRes = await splitShapeByPlane(slotted.group!, across, lip);
    if (!slotRes.parts) throw new Error(slotRes.error);
    expect(slotRes.connectors).toEqual({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect([shells(slotRes.parts[0]), shells(slotRes.parts[1])]).toEqual([1, 1]);
    expect((await buildIntersectionShapeFromSelection(slotRes.parts, 400_000)).group).toBeNull();

    // Square tube with a window right next to its corner.
    const squareWin = await buildGroupedShapeFromSelection([
      shape("outer", "box", 24, 40),
      shape("bore", "box", 16, 60, { elevation: -10, hole: true }),
      shape("window", "box", 6, 4, { x: 10, z: 6, depth: 4, elevation: 21.5, hole: true }),
    ], 400_000);
    const sqRes = await splitShapeByPlane(squareWin.group!, across, lip);
    if (!sqRes.parts) throw new Error(sqRes.error);
    expect(sqRes.connectors).toEqual({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect([shells(sqRes.parts[0]), shells(sqRes.parts[1])]).toEqual([1, 1]);
    expect((await buildIntersectionShapeFromSelection(sqRes.parts, 400_000)).group).toBeNull();
  });

  it("ignores off-center windows, oblique round holes, and paired windows while still catching narrowing walls and grooves on open slices", async () => {
    // Off-center parallel box windows (side walls not aimed at the bore center).
    for (const win of [
      shape("h", "box", 12, 4, { x: 8, z: 3, depth: 4, elevation: 22.5, hole: true }),
      shape("h", "box", 14, 4, { x: 7, z: 2.5, depth: 4, elevation: 21, hole: true }),
    ]) {
      const built = await buildGroupedShapeFromSelection([
        shape("outer", "cylinder", 20, 40),
        shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
        win,
      ], 400_000);
      const result = await splitShapeByPlane(built.group!, across, lip);
      if (!result.parts) throw new Error(result.error);
      expect(result.connectors).toEqual({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
      expect([shells(result.parts[0]), shells(result.parts[1])]).toEqual([1, 1]);
      expect((await buildIntersectionShapeFromSelection(result.parts, 400_000)).group).toBeNull();
    }

    // Obliquely drilled round hole (rotated 25 deg around Y in the horizontal plane).
    const obliqueHole = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      shape("oblique", "cylinder", 4, 16, { x: 7, z: 1.5, elevation: 21, rotation: 25, rotationZ: 90, hole: true }),
    ], 400_000);
    const obliqueRes = await splitShapeByPlane(obliqueHole.group!, across, lip);
    if (!obliqueRes.parts) throw new Error(obliqueRes.error);
    expect(obliqueRes.connectors).toEqual({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect([shells(obliqueRes.parts[0]), shells(obliqueRes.parts[1])]).toEqual([1, 1]);
    expect((await buildIntersectionShapeFromSelection(obliqueRes.parts, 400_000)).group).toBeNull();

    // Two windows side by side separated by a narrow pillar.
    const twoWindows = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      shape("w1", "box", 12, 4, { x: 8, z: -3, depth: 4, elevation: 21.5, hole: true }),
      shape("w2", "box", 12, 4, { x: 8, z: 3, depth: 4, elevation: 21.5, hole: true }),
    ], 400_000);
    const twoRes = await splitShapeByPlane(twoWindows.group!, across, lip);
    if (!twoRes.parts) throw new Error(twoRes.error);
    expect(twoRes.connectors).toEqual({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect([shells(twoRes.parts[0]), shells(twoRes.parts[1])]).toEqual([1, 1]);
    expect((await buildIntersectionShapeFromSelection(twoRes.parts, 400_000)).group).toBeNull();

    // Hollow sphere cap WITH a window in the lip band must still shallow and never break through the outer wall.
    const sphereWithWindow = await buildGroupedShapeFromSelection([
      shape("outer", "sphere", 80, 80),
      shape("bore", "sphere", 72, 72, { elevation: 4, hole: true }),
      shape("win", "box", 16, 4, { x: 34, z: 4, depth: 4, elevation: 57, hole: true }),
    ], 400_000);
    const capRes = await splitShapeByPlane(sphereWithWindow.group!, { axis: "y", normal: [0, 1, 0], position: 56 }, lip);
    if (!capRes.parts) throw new Error(capRes.error);
    expect(capRes.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(capRes.connectors!.lipDepth).toBeDefined();
    expect(capRes.connectors!.lipDepth!).toBeGreaterThanOrEqual(3);
    expect(capRes.connectors!.lipDepth!).toBeLessThan(4.2);
    expect([shells(capRes.parts[0]), shells(capRes.parts[1])]).toEqual([1, 1]);
    expect((await buildIntersectionShapeFromSelection(capRes.parts, 400_000)).group).toBeNull();
    const [capRecessIn, capRecessOut] = radii(capRes.parts[0], 56 + capRes.connectors!.lipDepth!);
    expect(capRecessOut - capRecessIn).toBeGreaterThanOrEqual(0.8 - 0.05);

    // Narrow 0.6 mm exterior groove at the same height as an open window must still shallow the lip.
    const grooveRing = await buildGroupedShapeFromSelection([
      shape("gOuter", "cylinder", 22, 0.6, { elevation: 24.2 }),
      shape("gInner", "cylinder", 14, 2, { elevation: 23.5, hole: true }),
    ], 400_000);
    const grooveAndWindow = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      shape("win", "box", 12, 4, { x: 8, z: 3, depth: 4, elevation: 22.5, hole: true }),
      { ...grooveRing.group!, hole: true },
    ], 400_000);
    const gwRes = await splitShapeByPlane(grooveAndWindow.group!, across, lip);
    if (!gwRes.parts) throw new Error(gwRes.error);
    expect(gwRes.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(gwRes.connectors!.lipDepth!).toBeLessThanOrEqual(3.6);
    expect([shells(gwRes.parts[0]), shells(gwRes.parts[1])]).toEqual([1, 1]);

    // Short half (roof at y = 40) with a window in the lip band must still shallow to 3.4 mm.
    const shortWithWindow = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      shape("win", "box", 12, 3, { x: 8, z: 2.5, depth: 4, elevation: 36.5, hole: true }),
    ], 400_000);
    const shortRes = await splitShapeByPlane(shortWithWindow.group!, { ...across, position: 36 }, lip);
    if (!shortRes.parts) throw new Error(shortRes.error);
    expect(shortRes.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0, lipDepth: 3.4 });
    expect([shells(shortRes.parts[0]), shells(shortRes.parts[1])]).toEqual([1, 1]);
  });

  it("catches a narrow 0.6 mm exterior groove between 1 mm grid heights so the recess never cuts through", async () => {
    // Groove at y = 24.2..24.8 (between 4 mm and 5 mm above cut), leaving 1 mm outer wall (R_out = 7 vs R_in = 6).
    const grooveRing = await buildGroupedShapeFromSelection([
      shape("gOuter", "cylinder", 22, 0.6, { elevation: 24.2 }),
      shape("gInner", "cylinder", 14, 2, { elevation: 23.5, hole: true }),
    ], 400_000);
    const tubeWithMidGroove = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      { ...grooveRing.group!, hole: true },
    ], 400_000);
    const midRes = await splitShapeByPlane(tubeWithMidGroove.group!, across, lip);
    if (!midRes.parts) throw new Error(midRes.error);
    expect(midRes.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    // Stops before the groove (4.2 - 0.6 floor skin = 3.6 mm) and keeps the plus half in one piece.
    expect(midRes.connectors!.lipDepth!).toBeLessThanOrEqual(3.6);
    expect([shells(midRes.parts[0]), shells(midRes.parts[1])]).toEqual([1, 1]);

    // Same 0.6 mm groove at y = 22.2..22.8 (only 2.2 mm above cut): even a 2 mm lip + 0.6 mm floor reaches it -> tooThin.
    const lowGrooveRing = await buildGroupedShapeFromSelection([
      shape("gOuter", "cylinder", 22, 0.6, { elevation: 22.2 }),
      shape("gInner", "cylinder", 14, 2, { elevation: 21.5, hole: true }),
    ], 400_000);
    const tubeWithLowGroove = await buildGroupedShapeFromSelection([
      shape("outer", "cylinder", 20, 40),
      shape("bore", "cylinder", 12, 60, { elevation: -10, hole: true }),
      { ...lowGrooveRing.group!, hole: true },
    ], 400_000);
    const lowRes = await splitShapeByPlane(tubeWithLowGroove.group!, across, lip);
    if (!lowRes.parts) throw new Error(lowRes.error);
    expect(lowRes.connectors).toMatchObject({ placed: 0, faces: 1, tooSmall: 0, tooThin: 1 });
    expect([shells(lowRes.parts[0]), shells(lowRes.parts[1])]).toEqual([1, 1]);
  });

  it("keeps a user-specified lipWidth and adjusts depth first, counting tooThin when even 2 mm cannot fit", async () => {
    const built = await buildGroupedShapeFromSelection([
      shape("outer", "sphere", 80, 80),
      shape("bore", "sphere", 72, 72, { elevation: 4, hole: true }),
    ], 400_000);
    if (!built.group) throw new Error("no hollow sphere");
    const plane = { axis: "y" as const, normal: [0, 1, 0] as [number, number, number], position: 56 };

    // lipWidth 1.5 fits in the cut face (4.41 mm wall) and at a shallower depth (~3.7 mm).
    const fixed = await splitShapeByPlane(built.group, plane, { ...lip, lipWidth: 1.5 });
    if (!fixed.parts) throw new Error(fixed.error);
    expect(fixed.connectors).toMatchObject({ placed: 1, tooSmall: 0, tooThin: 0 });
    expect(fixed.connectors!.lipDepth).toBeGreaterThanOrEqual(2);
    expect(fixed.connectors!.lipDepth).toBeLessThan(lip.depth);
    expect([shells(fixed.parts[0]), shells(fixed.parts[1])]).toEqual([1, 1]);
    // Preview ring outer radius reflects the requested 1.5 mm width (bore R ~ 32.25 -> ~33.75).
    const preview = await previewSplitConnectors([built.group], plane, { ...lip, lipWidth: 1.5 });
    const reach = preview.lips!.map((ring) => Math.max(...ring.map(([x, , z]) => Math.hypot(x, z)))).sort((a, b) => a - b);
    expect(reach[1] - reach[0]).toBeCloseTo(1.5, 1);

    // lipWidth 3.0 fits in the cut face (3.0 + 0.2 + 0.8 = 4.0 <= 4.41), but narrows out before 2 mm depth -> tooThin, not tooSmall.
    const impossible = await splitShapeByPlane(built.group, plane, { ...lip, lipWidth: 3 });
    if (!impossible.parts) throw new Error(impossible.error);
    expect(impossible.connectors).toMatchObject({ placed: 0, faces: 1, tooSmall: 0, tooThin: 1 });
  });

  it("handles a tilted cut through a hollow sphere above its middle without breaking the outer wall", async () => {
    const built = await buildGroupedShapeFromSelection([
      shape("outer", "sphere", 80, 80),
      shape("bore", "sphere", 72, 72, { elevation: 4, hole: true }),
    ], 400_000);
    if (!built.group) throw new Error("no hollow sphere");
    const angle = (20 * Math.PI) / 180;
    const normal: [number, number, number] = [Math.sin(angle), Math.cos(angle), 0];
    // Plane 16 mm above sphere centre (0, 40, 0) along the tilted normal.
    const position = 40 * normal[1] + 16;
    const result = await splitShapeByPlane(built.group, { axis: "y", normal, position }, lip);
    if (!result.parts) throw new Error(result.error);
    expect(result.connectors).toMatchObject({ placed: 1, faces: 1, tooSmall: 0, tooThin: 0 });
    expect(result.connectors!.lipDepth).toBeLessThan(lip.depth);
    expect([shells(result.parts[0]), shells(result.parts[1])]).toEqual([1, 1]);
    const shared = await buildIntersectionShapeFromSelection(result.parts, 400_000);
    expect(shared.group).toBeNull();
  });

  it("shows the ring's two edges in the preview", async () => {
    const preview = await previewSplitConnectors([await tube(20, 12)], across, lip);
    expect(preview.tally.placed).toBe(1);
    expect(preview.lips).toHaveLength(2);
    const reach = preview.lips!.map((ring) => Math.max(...ring.map(([x, , z]) => Math.hypot(x, z)))).sort((a, b) => a - b);
    expect(reach[0]).toBeCloseTo(6, 1);
    expect(reach[1]).toBeCloseTo(7.9, 1);
    expect(preview.lips![0][0][1]).toBeCloseTo(20, 3);
  });
});

describe("two dowels where one half is thin on one side (Discussion #2609)", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("puts both on the thick side instead of losing the one that fell in the thin place", async () => {
    // A 60 mm block, 40 high, its upper left side cut away down to 24: above a cut at 20 that side is only 4 mm thick.
    const built = await buildGroupedShapeFromSelection([shape("block", "box", 60, 40), shape("away", "box", 60, 20, { x: -30, elevation: 24, hole: true })], 400_000);
    if (!built.group) throw new Error("no block");
    const dowels = { ...SPLIT_CONNECTOR_DEFAULTS, kind: "dowels" as const, count: 2 };
    const result = await splitShapeByPlane(built.group, across, dowels);
    if (!result.parts) throw new Error(result.error);
    expect(result.connectors).toMatchObject({ placed: 2, tooThin: 0 });
  });

  it("keeps the dowel that fits when the retry has nowhere better to go (a thick boss on a thin base)", async () => {
    const built = await buildGroupedShapeFromSelection([shape("base", "box", 60, 24), shape("boss", "box", 14, 16, { x: -15, elevation: 24 })], 400_000);
    if (!built.group) throw new Error("no body");
    const result = await splitShapeByPlane(built.group, { axis: "y", normal: [0, 1, 0], position: 20 }, { ...SPLIT_CONNECTOR_DEFAULTS, kind: "dowels" as const, count: 2 });
    if (!result.parts) throw new Error(result.error);
    expect(result.connectors?.placed ?? 0).toBeGreaterThanOrEqual(1);
  });
});
