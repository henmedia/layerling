import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { createVesaPlateGeometry, requestedVesaSpacing, DEFAULT_VESA_HOLE, maxVesaCorner, normalizeVesaCorner, normalizeVesaHole, normalizeVesaSpacing, vesaDefaultSize, vesaHoleCenters, vesaLayout, vesaMinSize, vesaOuterOutline } from "@/lib/vesaPlate";
import { cadModifierProfileForShape, CAD_PROFILE_SHAPE_KINDS, closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { validateCadProfile } from "@/lib/cadProfileSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { shapeDefaultsAsset, shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { libraryShapeAssets, makeShapeFromAsset, shapeAssetDefaultDimensions, toolbarShapeAssets, vesaPlate100Asset } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS, shapeLibrarySections } from "@/lib/shapeLibrarySections";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { MESSAGES_EN } from "@/lib/messages.en";
import { guideSectionForShape } from "@/lib/guideLinks";

// The VESA plate of Discussion #2590: a flat plate with the four holes of the VESA MIS-D (FDMI) pattern, 75 or 100 mm.

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "vesa-1", name: "VESA plate", kind: "vesaPlate", x: 0, z: 0, elevation: 0, size: 95, width: 95, depth: 95, height: 5, rotation: 0, color: "#7d8a96", vesaSpacing: 75, vesaHole: 4.5, vesaCorner: 5, ...extra } as WorkplaneShape;
}

/** Every edge of a closed mesh is used once in each direction. */
function expectClosed(mesh: { vertices: number[][]; faces: number[][] }) {
  const edges = new Map<string, number>();
  const key = (v: readonly number[]) => v.map((value) => value.toFixed(5)).join(",");
  mesh.faces.forEach(([a, b, c]) => [[a, b], [b, c], [c, a]].forEach(([from, to]) => {
    const name = `${key(mesh.vertices[from])}>${key(mesh.vertices[to])}`;
    edges.set(name, (edges.get(name) ?? 0) + 1);
  }));
  for (const [name, count] of edges) {
    const [from, to] = name.split(">");
    expect(count, name).toBe(1);
    expect(edges.get(`${to}>${from}`), name).toBe(1);
  }
}

/**
 * The holes of a plate as the mesh draws them: the vertices of its underside that are not a vertex of the plate's
 * outline are hole vertices; each quadrant has one hole, whose middle is the middle of its extent. The holes'
 * positions come from the mesh alone, not from the layout code, so this is a measure of what is built.
 */
function measuredHoles(vertices: number[][], width: number, depth: number, corner: number) {
  const outline = vesaOuterOutline(width, depth, corner).map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`);
  const bottom = vertices.filter((v) => Math.abs(v[1]) < 1e-9);
  const inside = bottom.filter((v) => !outline.includes(`${v[0].toFixed(3)},${v[2].toFixed(3)}`));
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
    const group = inside.filter((v) => Math.sign(v[0]) === sx && Math.sign(v[2]) === sz);
    const xs = group.map((v) => v[0]);
    const zs = group.map((v) => v[2]);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, diameterX: Math.max(...xs) - Math.min(...xs), diameterZ: Math.max(...zs) - Math.min(...zs), count: group.length };
  });
}

const polygonArea = (points: { x: number; z: number }[]) => Math.abs(points.reduce((sum, p, i) => sum + p.x * points[(i + 1) % points.length].z - points[(i + 1) % points.length].x * p.z, 0) / 2);

describe("VESA plate holes", () => {
  it("sit exactly 75 mm apart on the 75 pattern and 100 mm on the 100 one, measured on the built mesh", () => {
    for (const [spacing, width, depth] of [[75, 95, 95], [100, 120, 120], [75, 140, 110], [100, 150, 130]] as const) {
      const mesh = meshForShape(shape({ vesaSpacing: spacing, width, depth, size: Math.max(width, depth) }));
      const [backLeft, backRight, frontRight, frontLeft] = measuredHoles(mesh.vertices, width, depth, 5);
      // Centre to centre, both ways. Positions are stored as 32-bit floats: far finer than 0.001 mm at these sizes.
      expect(backRight.x - backLeft.x).toBeCloseTo(spacing, 3);
      expect(frontRight.x - frontLeft.x).toBeCloseTo(spacing, 3);
      expect(frontLeft.z - backLeft.z).toBeCloseTo(spacing, 3);
      expect(frontRight.z - backRight.z).toBeCloseTo(spacing, 3);
      // About the plate's middle, whatever its size.
      for (const hole of [backLeft, backRight, frontRight, frontLeft]) {
        expect(Math.abs(hole.x)).toBeCloseTo(spacing / 2, 3);
        expect(Math.abs(hole.z)).toBeCloseTo(spacing / 2, 3);
        // The hole's diameter is the one asked for (a vertex lies on each axis).
        expect(hole.diameterX).toBeCloseTo(4.5, 3);
        expect(hole.diameterZ).toBeCloseTo(4.5, 3);
      }
    }
  });

  it("have the diameter asked for, from M3 to M5 clearance and the limits", () => {
    for (const hole of [3.4, 4.5, 5.5, 8]) {
      const mesh = meshForShape(shape({ vesaHole: hole }));
      for (const found of measuredHoles(mesh.vertices, 95, 95, 5)) {
        expect(found.diameterX).toBeCloseTo(hole, 3);
        expect(found.diameterZ).toBeCloseTo(hole, 3);
      }
    }
    expect(normalizeVesaHole(undefined)).toBe(DEFAULT_VESA_HOLE);
    expect(normalizeVesaHole(0.5)).toBe(2);
    expect(normalizeVesaHole(40)).toBe(10);
  });

  it("are listed by the layout as the four corners of the square in the same order as the mesh", () => {
    expect(vesaHoleCenters(75)).toEqual([{ x: -37.5, z: -37.5 }, { x: 37.5, z: -37.5 }, { x: 37.5, z: 37.5 }, { x: -37.5, z: 37.5 }]);
    expect(vesaHoleCenters(100)[2]).toEqual({ x: 50, z: 50 });
    expect(vesaLayout(95, 95, { vesaSpacing: 100, vesaHole: 4.5 }).spacing).toBe(100);
    // Anything but 100 is the standard 75 pattern.
    expect(normalizeVesaSpacing(undefined)).toBe(75);
    expect(normalizeVesaSpacing(90)).toBe(75);
    expect(normalizeVesaSpacing(100)).toBe(100);
  });
});

describe("VESA plate body", () => {
  it("is a closed body whose volume is the plate less its holes, standing on y = 0 and filling its box", () => {
    for (const fields of [{ vesaSpacing: 75, width: 95, depth: 95, height: 5, vesaCorner: 5 }, { vesaSpacing: 100, width: 120, depth: 120, height: 8, vesaCorner: 0 }, { vesaSpacing: 100, width: 140, depth: 112, height: 3, vesaCorner: 12, vesaHole: 5.5 }]) {
      const source = shape({ ...fields, size: Math.max(fields.width, fields.depth) });
      const mesh = meshForShape(source);
      expectClosed(mesh);
      const layout = vesaLayout(fields.width, fields.depth, source);
      const holeArea = 4 * 0.5 * 48 * (layout.hole / 2) ** 2 * Math.sin((2 * Math.PI) / 48);
      const outer = polygonArea(vesaOuterOutline(layout.width, layout.depth, layout.corner));
      // A positive volume also says that every face looks outwards.
      expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeCloseTo((outer - holeArea) * fields.height, 2);
      const box = createVesaPlateGeometry({ ...fields }).boundingBox!;
      expect(box.min.x).toBeCloseTo(-fields.width / 2, 4);
      expect(box.max.x).toBeCloseTo(fields.width / 2, 4);
      expect(box.min.z).toBeCloseTo(-fields.depth / 2, 4);
      expect(box.max.z).toBeCloseTo(fields.depth / 2, 4);
      expect(box.min.y).toBeCloseTo(0, 6);
      expect(box.max.y).toBeCloseTo(fields.height, 6);
    }
  });

  it("is built closed, without holes, when it is too small for them", () => {
    const layout = vesaLayout(80, 95, { vesaSpacing: 75, vesaHole: 4.5 });
    expect(layout.fits).toBe(false);
    expect(layout.holes).toEqual([]);
    expect(vesaMinSize(75, 4.5)).toBeCloseTo(83.5, 6);
    const mesh = meshForShape(shape({ width: 80, depth: 95 }));
    expectClosed(mesh);
    expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeCloseTo(polygonArea(vesaOuterOutline(80, 95, layout.corner)) * 5, 2);
    // Exactly the smallest plate that holds them fits, with 2 mm of plate round each hole.
    expect(vesaLayout(83.5, 83.5, { vesaSpacing: 75, vesaHole: 4.5 }).fits).toBe(true);
  });

  it("keeps the corner radius within half the shorter side and 2 mm of plate round a hole", () => {
    expect(normalizeVesaCorner(undefined, 95, 95, 75, 4.5)).toBe(5);
    expect(normalizeVesaCorner(-3, 95, 95, 75, 4.5)).toBe(0);
    // On a plate just big enough for the holes, a rounded corner would reach into the hole: no rounding there.
    const tight = vesaMinSize(75, 4.5);
    expect(maxVesaCorner(tight, tight, 75, 4.5)).toBeLessThan(5);
    const corner = maxVesaCorner(tight, tight, 75, 4.5);
    // The corner circle's centre sits at (half - corner); the hole's nearest point to the arc is at 2 mm or more.
    const half = tight / 2;
    const arcCentre = half - corner;
    const holeCentre = 75 / 2;
    expect(corner - Math.hypot(holeCentre - arcCentre, holeCentre - arcCentre) - 4.5 / 2).toBeGreaterThanOrEqual(2 - 1e-6);
    // On the default plate the rounding may go as far as 2 mm of plate round the hole allow: 23.88 mm, not the half side.
    const roomy = maxVesaCorner(95, 95, 75, 4.5);
    expect(roomy).toBeCloseTo(23.88, 2);
    expect(roomy - Math.hypot(roomy - 10, roomy - 10) - 4.5 / 2).toBeCloseTo(2, 6);
  });

  it("starts as 95 x 95 mm for 75 and 120 x 120 mm for 100", () => {
    expect(vesaDefaultSize(75)).toEqual({ width: 95, depth: 95 });
    expect(vesaDefaultSize(100)).toEqual({ width: 120, depth: 120 });
  });
});

describe("VESA plate as a CAD body", () => {
  it("is an exact profile: the outline and four circles at the pattern's corners", () => {
    expect(CAD_PROFILE_SHAPE_KINDS.has("vesaPlate")).toBe(true);
    for (const spacing of [75, 100] as const) {
      const size = vesaDefaultSize(spacing).width;
      const source = shape({ vesaSpacing: spacing, width: size, depth: size, size });
      const part = cadModifierProfileForShape(source);
      expect(part).not.toBeNull();
      expect(() => validateCadProfile(part!)).not.toThrow();
      expect(part!.loops).toHaveLength(5);
      // A circle's loop starts at its east point: x minus the radius is the centre.
      const centres = part!.loops.slice(1).map((loop) => ({ x: loop.x - 2.25, z: loop.z }));
      expect(centres.map((c) => Math.abs(c.x)).every((x) => Math.abs(x - spacing / 2) < 1e-9)).toBe(true);
      expect(centres.map((c) => Math.abs(c.z)).every((z) => Math.abs(z - spacing / 2) < 1e-9)).toBe(true);
      expect(new Set(centres.map((c) => `${Math.sign(c.x)},${Math.sign(c.z)}`)).size).toBe(4);
    }
  });
});

describe("VESA plate in the library", () => {
  it("has one card, the pattern a setting of it, in Systems & templates", () => {
    const cards = libraryShapeAssets.filter((asset) => asset.kind === "vesaPlate");
    expect(cards.map((asset) => asset.id)).toEqual(["vesaPlate75"]);
    expect(toolbarShapeAssets.filter((asset) => asset.kind === "vesaPlate")).toHaveLength(1);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "systems")!.shapes).toEqual(expect.arrayContaining(["vesaPlate75"]));
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "systems")!.shapes).not.toContain("vesaPlate100");
    const section = shapeLibrarySections(libraryShapeAssets).find((entry) => entry.shapes.some((card) => card.id === "vesaPlate75"));
    expect(section?.id).toBe("systems");
    expect(shapeAssetDefaultDimensions("vesaPlate")).toEqual({ width: 95, depth: 95, height: 5 });
  });

  it("starts each card with its pattern, thickness 5 mm, hole 4.5 mm and the size that pattern needs", () => {
    const [small, large] = [libraryShapeAssets.find((asset) => asset.id === "vesaPlate75")!, vesaPlate100Asset].map((asset) => makeShapeFromAsset(asset));
    expect(small).toMatchObject({ kind: "vesaPlate", vesaSpacing: 75, vesaHole: 4.5, vesaCorner: 5, width: 95, depth: 95, height: 5 });
    expect(large).toMatchObject({ kind: "vesaPlate", vesaSpacing: 100, vesaHole: 4.5, vesaCorner: 5, width: 120, depth: 120, height: 5 });
    // A request may name the pattern on the first card, and thickness, hole and size.
    const asked = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "vesaPlate75")!, undefined, { vesaSpacing: 100, vesaHole: 5.5, height: 8 });
    expect(asked).toMatchObject({ vesaSpacing: 100, vesaHole: 5.5, height: 8, width: 120 });
  });

  it("is named, found by its guide section and described in English", () => {
    expect(MESSAGES_EN["shape.vesaPlate75"]).toBe("VESA plate 75 × 75");
    expect(MESSAGES_EN["shape.vesaPlate100"]).toBe("VESA plate 100 × 100");
    expect(guideSectionForShape(shape() as never)).toBe("vesaPlate");
  });

  it("is told apart, read by an AI, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(shape(), shape())).toBe(true);
    for (const patch of [{ vesaSpacing: 100 }, { vesaHole: 5 }, { vesaCorner: 1 }]) expect(workplaneShapesEqual(shape(), shape(patch))).toBe(false);
    for (const key of ["vesaSpacing", "vesaHole", "vesaCorner"]) expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "VESA", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([shape({ vesaSpacing: 100, width: 120, depth: 120, vesaHole: 5.5, vesaCorner: 3 })]));
    expect(restored.shapes[0]).toMatchObject({ kind: "vesaPlate", vesaSpacing: 100, vesaHole: 5.5, vesaCorner: 3 });
    await expect(pack([shape({ vesaHole: -1 })]).then(importLylProject)).rejects.toThrow(/vesaHole/);
    await expect(pack([shape({ vesaCorner: -1 })]).then(importLylProject)).rejects.toThrow(/vesaCorner/);
  });
});

// Regression tests for the findings of the audit of commit 9872ed3e2.
describe("VESA plate: findings of the audit", () => {
  const card = (id: string) => (id === "vesaPlate100" ? vesaPlate100Asset : libraryShapeAssets.find((asset) => asset.id === id)!);

  it("takes 75 or 100 from a request and refuses anything else", () => {
    expect(requestedVesaSpacing(undefined)).toBeUndefined();
    expect(requestedVesaSpacing(75)).toBe(75);
    expect(requestedVesaSpacing(100)).toBe(100);
    for (const bad of [80, 0, "100", null, 99.9]) expect(() => requestedVesaSpacing(bad)).toThrow(/75 or 100/);
    // The 100 card starts the 100 plate, with its own name and size: what create_shape now picks for vesaSpacing 100.
    expect(makeShapeFromAsset(card("vesaPlate100"), undefined, { vesaHole: 5.5, vesaCorner: 8 })).toMatchObject({ vesaSpacing: 100, width: 120, depth: 120, vesaHole: 5.5, vesaCorner: 8, name: "VESA plate" });
  });

  it("does not carry the size of one card to the other with 'Save as default'", () => {
    // Since the two cards became one, the pattern is a setting of it, saved like the others (Antigravity round 39, point
    // 27): a plate of the 100 pattern saves that, and its size follows from it.
    const hundred = makeShapeFromAsset(card("vesaPlate100"));
    expect(shapeDefaultsFromShape(hundred)).toEqual({ vesaSpacing: 100 });
    const seventyFiveBig = { ...makeShapeFromAsset(card("vesaPlate75")), width: 100, depth: 100 } as WorkplaneShape;
    expect(shapeDefaultsFromShape(seventyFiveBig)).toBeNull();
    // What is saved besides the size still is.
    const saved = shapeDefaultsFromShape({ ...hundred, vesaHole: 5.5, height: 8 } as WorkplaneShape)!;
    expect(saved).toMatchObject({ vesaHole: 5.5, height: 8, vesaSpacing: 100 });
    expect(saved.width).toBeUndefined();
    expect(makeShapeFromAsset(card("vesaPlate75"), undefined, saved)).toMatchObject({ width: 120, depth: 120, vesaSpacing: 100, vesaHole: 5.5, height: 8 });
    const seventyFive = shapeDefaultsFromShape({ ...makeShapeFromAsset(card("vesaPlate75")), vesaHole: 5.5, height: 8 } as WorkplaneShape)!;
    expect(makeShapeFromAsset(card("vesaPlate75"), undefined, seventyFive)).toMatchObject({ width: 95, depth: 95, vesaSpacing: 75, vesaHole: 5.5, height: 8 });
  });

  it("keeps the corner a closed plate has instead of snapping it to 0", () => {
    const layout = vesaLayout(50, 50, { vesaSpacing: 75, vesaHole: 4.5, vesaCorner: 5 });
    expect(layout.fits).toBe(false);
    expect(layout.corner).toBe(5);
    expect(maxVesaCorner(50, 50, 75, 4.5)).toBe(25);
    expect(normalizeVesaCorner(5, 50, 50, 75, 4.5)).toBe(5);
    expect(normalizeVesaCorner(40, 50, 50, 75, 4.5)).toBe(25);
  });

  it("has no doubled vertex when the corner is half a side, and the mesh stays closed with no empty triangle", () => {
    for (const [width, depth, corner] of [[50, 50, 25], [40, 70, 20], [60, 30, 15]] as const) {
      const outline = vesaOuterOutline(width, depth, corner);
      outline.forEach((point, index) => {
        const next = outline[(index + 1) % outline.length];
        expect(Math.hypot(point.x - next.x, point.z - next.z), `${width}x${depth} r${corner} #${index}`).toBeGreaterThan(1e-6);
      });
      const mesh = meshForShape(shape({ width, depth, size: Math.max(width, depth), vesaCorner: corner }));
      expectClosed(mesh);
      for (const [a, b, c] of mesh.faces) {
        const [pa, pb, pc] = [mesh.vertices[a], mesh.vertices[b], mesh.vertices[c]];
        const u = pb.map((value, i) => value - pa[i]);
        const v = pc.map((value, i) => value - pa[i]);
        const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
        expect(area).toBeGreaterThan(1e-9);
      }
    }
  });
});
describe("VESA plate: sizes in old saved defaults", () => {
  it("starts each card at its own size although an earlier version saved a width and depth for the kind", () => {
    const saved = normalizeShapeCustomizations({ vesaPlate: { width: 100, depth: 100, height: 6, vesaHole: 5.5, vesaCorner: 3 } } as never).vesaPlate!;
    const asset = vesaPlate100Asset;
    // Every path of saved defaults (insert, cruise, reset arrows) passes normalizeShapeCustomizations, which leaves the size out.
    const made = makeShapeFromAsset(asset, undefined, saved);
    expect(made).toMatchObject({ width: 120, depth: 120, height: 6, vesaHole: 5.5, vesaCorner: 3 });
    expect(vesaLayout(made.width as number, made.depth as number, made).fits).toBe(true);
    const small = libraryShapeAssets.find((card) => card.id === "vesaPlate75")!;
    expect(makeShapeFromAsset(small, undefined, saved)).toMatchObject({ width: 95, depth: 95 });
  });
});
describe("VESA plate: the card a plate is held to", () => {
  it("is the 100 card for a plate of the 100 pattern, so 'reset' and 'Save as default' compare with 120 x 120", () => {
    expect(shapeDefaultsAsset("vesaPlate")?.id).toBe("vesaPlate75");
    expect(shapeDefaultsAsset("vesaPlate", 75)?.id).toBe("vesaPlate75");
    expect(shapeDefaultsAsset("vesaPlate", 100)?.id).toBe("vesaPlate100");
    const hundred = makeShapeFromAsset(shapeDefaultsAsset("vesaPlate", 100)!);
    expect(hundred).toMatchObject({ width: 120, depth: 120, vesaSpacing: 100 });
    // A 100 plate made a little thicker saves the thickness compared with its own card, and its pattern, which the one
    // library card starts at 75 (Antigravity round 39, point 27).
    expect(shapeDefaultsFromShape({ ...hundred, height: 7 } as WorkplaneShape)).toEqual({ height: 7, vesaSpacing: 100 });
  });
});
describe("VESA plate: the two cards of 1.198.0 became one", () => {
  it("keeps the generated names of plates made from them, in their language", async () => {
    const { displayShapeName, hasOwnShapeName } = await import("@/lib/shapeCatalog");
    for (const name of ["VESA plate 75 x 75", "VESA plate 100 x 100"]) {
      expect(hasOwnShapeName({ kind: "vesaPlate", name } as WorkplaneShape)).toBe(false);
      expect(displayShapeName({ kind: "vesaPlate", name } as WorkplaneShape)).toBe(name.replace(" x ", " × "));
    }
    expect(hasOwnShapeName({ kind: "vesaPlate", name: vesaPlate100Asset.name } as WorkplaneShape)).toBe(false);
    expect(hasOwnShapeName({ kind: "vesaPlate", name: "Monitor arm" } as WorkplaneShape)).toBe(true);
  });

  it("reads a favourite, a key of your own and a recently used entry of the old 100 card as the one card", async () => {
    const { normalizeFavoriteIds } = await import("@/lib/favoriteTools");
    const { normalizeCustomShortcuts } = await import("@/lib/customShortcuts");
    expect(normalizeFavoriteIds(["shape-vesaPlate100", "shape-box"])).toEqual(["shape-vesaPlate75", "shape-box"]);
    expect(normalizeFavoriteIds(["shape-vesaPlate75", "shape-vesaPlate100"])).toEqual(["shape-vesaPlate75"]);
    const kept = normalizeCustomShortcuts({ "shape-vesaPlate100": { combo: "Ctrl+Alt+K", label: "VESA" } });
    expect(Object.keys(kept)).toEqual(["shape-vesaPlate75"]);
    const both = normalizeCustomShortcuts({ "shape-vesaPlate75": { combo: "Ctrl+Alt+K", label: "VESA" }, "shape-vesaPlate100": { combo: "Ctrl+Alt+L", label: "VESA 100" } });
    expect(Object.keys(both)).toEqual(["shape-vesaPlate75"]);
    const { mergedLibraryId } = await import("@/lib/favoriteTools");
    expect(mergedLibraryId("vesaPlate100")).toBe("vesaPlate75");
    expect(mergedLibraryId("box")).toBe("box");
    // Keys of Object.prototype in a stored or imported list stay what they are.
    expect(mergedLibraryId("toString")).toBe("toString");
    expect(mergedLibraryId("shape-hasOwnProperty")).toBe("shape-hasOwnProperty");
    expect(normalizeFavoriteIds(["hasOwnProperty"])).toEqual(["hasOwnProperty"]);
  });
});
