import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { exportThumbnail } from "@/lib/backupDownload";
import { projectExportFileName, projectNameWithSuffix } from "@/lib/exportNames";
import { iconLayerKeyrings } from "@/lib/iconTag";
import { keyringSketchProfile, sketchOutlineBounds } from "@/lib/sketchKeyring";
import { strokedSketchProfile } from "@/lib/sketchStroke";
import { toSvgProjection } from "@/lib/svgExport";
import type { TextLayer } from "@/lib/textLayers";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

/* Antigravity round 35, fork F2: icon tag rim and hole, export names, thumbnail, SVG text, sketch fields. */

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

function polygon(corners: [number, number][]): SketchProfile {
  const points: SketchPoint[] = corners.map(([x, z], index) => ({ id: `p${index}`, x, z, mode: "corner" }));
  const segments: SketchSegment[] = corners.map((_, index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${(index + 1) % corners.length}`, kind: "line" }));
  return { points, segments };
}

function loopsArea(profile: SketchProfile) {
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  return profile.segments.reduce((sum, segment) => {
    const a = byId.get(segment.startId)!;
    const b = byId.get(segment.endId)!;
    return sum + (a.x * b.z - b.x * a.z) / 2;
  }, 0);
}

const layer = (grow: number, join?: TextLayer["join"]): TextLayer => ({ grow, height: 2, color: "#000000", ...(join ? { join } : {}) });

describe("5.1 key ring hole beyond a sharp-cornered rim", () => {
  // A triangle pointing left with a 30 degree tip: a mitred rim 4 mm wide reaches 15.45 mm past its tip.
  const half = 15 * Math.tan((15 * Math.PI) / 180) * 2;
  const triangle = polygon([[-15, 0], [15, -half], [15, half]]);

  it("puts the hole past the mitre point, not through it", () => {
    const keyring = { side: "left" as const, diameter: 4 };
    const [bottom] = iconLayerKeyrings(triangle, [layer(4, "miter")], keyring, runtime);
    const grown = strokedSketchProfile(runtime, { ...triangle, stroke: { width: 4, align: "grow", join: "miter", cap: "flat" } })!;
    const plate = sketchOutlineBounds(grown)!;
    expect(plate.minX).toBeLessThan(-29);
    expect(bottom!.x + keyring.diameter / 2).toBeLessThan(plate.minX);
    // Without the kernel it is placed as before, as if the rim were round (inside the point).
    const [old] = iconLayerKeyrings(triangle, [layer(4, "miter")], keyring);
    expect(old!.x + keyring.diameter / 2).toBeGreaterThan(plate.minX);
  });

  it("leaves round rims where they were", () => {
    const keyring = { side: "left" as const, diameter: 4 };
    expect(iconLayerKeyrings(triangle, [layer(4)], keyring, runtime)).toEqual(iconLayerKeyrings(triangle, [layer(4)], keyring));
  });
});

describe("5.3 a hollow frame with a key ring keeps its inner wall", () => {
  it("fills only a widened line, not a frame drawn inside", () => {
    const square = polygon([[-10, -10], [10, -10], [10, 10], [-10, 10]]);
    const keyring = { side: "left" as const, diameter: 3, x: -15, z: 0, ear: true };
    const frame = keyringSketchProfile(runtime, { ...square, silhouette: true, stroke: { width: 2, align: "inside", join: "round", cap: "flat" }, keyring })!;
    // The 2 mm frame of a 20 mm square is 144 mm2 (plus the ear, less the hole), far from the 400 mm2 of a filled plate.
    expect(Math.abs(loopsArea(frame))).toBeLessThan(250);
    const widened = keyringSketchProfile(runtime, { ...square, silhouette: true, stroke: { width: 2, align: "grow", join: "round", cap: "flat" }, keyring })!;
    expect(Math.abs(loopsArea(widened))).toBeGreaterThan(500);
  });
});

describe("20.2 one file per plate with a long name", () => {
  it("keeps the plate suffix inside the length limit", () => {
    const long = "A".repeat(140);
    const one = projectExportFileName(projectNameWithSuffix(long, " - Plate 1"), "stl");
    const two = projectExportFileName(projectNameWithSuffix(long, " - Plate 2"), "stl");
    expect(one).not.toBe(two);
    expect(one.endsWith(" - Plate 1.stl")).toBe(true);
    expect(projectNameWithSuffix("Box", " - Plate 1")).toBe("Box - Plate 1");
  });
});

describe("20.4 picture and SVG text", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("leaves rulers and loose holes out of the 3MF picture", async () => {
    const capture = vi.fn(async () => "");
    vi.stubGlobal("window", { layerlingCaptureCanvasAsync: capture });
    await exportThumbnail("3mf", [{ id: "a" }, { id: "r", kind: "ruler" }, { id: "h", hole: true }]);
    expect(capture).toHaveBeenCalledWith(["a"]);
  });

  it("drops control characters XML does not allow", () => {
    const svg = toSvgProjection([{ name: "Part\u0001\u000b", color: "#ff0000", polygons: [[[0, 0], [1, 0], [1, 1]]] }], "Title\u0002");
    expect(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(svg)).toBe(false);
    expect(svg).toContain('data-name="Part"');
  });
});

describe("29 sketch picture fields and keys", () => {
  const source = readFileSync(join(__dirname, "../../apps/web/src/components/SketchWorkspace.tsx"), "utf8");

  it("lets a field take its own Enter and Escape while tracing", () => {
    expect(source).toContain("if (typingInField(event.target)) {");
  });

  it("throws the typed text away on Escape, also on the blur after it", () => {
    // The two fields of a picture, the end size of a sweep, and the extrude height (#3200).
    expect(source.match(/cancelledRef\.current = true;/g)?.length).toBe(4);
  });

  it("frames a turned picture by its corners", () => {
    expect(source).toContain("extent.push(...imageCorners(image));");
  });
});
