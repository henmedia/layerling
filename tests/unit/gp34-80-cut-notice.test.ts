// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { cutResultNotice, cutResultWarning, joinedCutNews } from "@/lib/cutResultNotice";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { t } from "@/lib/i18n";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as unknown as ManifoldToplevel }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));
beforeAll(async () => {
  const { default: loadManifold } = await import("manifold-3d");
  kernel.runtime = await loadManifold();
  kernel.runtime.setup();
});

const LIMIT = 200_000;
const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
const box = (size: number, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x: 0, z: 0, elevation: 0 }, { width: size, depth: size, height: size }), id: `box${size}`, ...more });

/** A box as an imported mesh, without the triangles `drop` names. */
function openBox(size: number, drop: number[]) {
  const mesh = meshForShape(box(size));
  const positions = mesh.faces.filter((_, index) => !drop.includes(index)).flatMap((face) => face.flatMap((index) => mesh.vertices[index]));
  return canonicalizeShape({
    ...box(size), id: "import", kind: "mesh",
    importedMesh: { positions, baseWidth: size, baseDepth: size, baseHeight: size, triangleCount: positions.length / 9, sourceFormat: "stl" },
  } as WorkplaneShape);
}

describe("gp34-80: what the cutting tools say", () => {
  it("gp34-80 a body the cut takes away whole is told to be gone, not to be cut", async () => {
    const result = await buildGroupedShapeFromSelection([box(10, { elevation: 5 }), withHoleMode(box(30), true)], LIMIT);
    expect(result.group).toBeNull();
    expect(result.consumed).toBe(true);
    expect(cutResultNotice("Cut A out of B", result)).toBe(t("status.groupedHoleConsumed"));
    expect(cutResultWarning(result)).toBeUndefined();
  });

  it("gp34-80 a cut that leaves the body open says so", async () => {
    const result = await buildGroupedShapeFromSelection([openBox(40, [0, 1, 4, 5]), withHoleMode(box(6, { height: 60, elevation: -10 }), true)], LIMIT);
    expect(result.group).not.toBeNull();
    expect(result.openGapEdges).toBeGreaterThan(0);
    expect(cutResultNotice("Punched A through B", result)).toBe(t("status.cutLeftOpen", { count: result.openGapEdges }));
    expect(cutResultWarning(result)).toBe(t("status.cutLeftOpen", { count: result.openGapEdges }));
  });

  it("gp34-80 a clean cut says what the tool did", async () => {
    const result = await buildGroupedShapeFromSelection([box(40), withHoleMode(box(6, { height: 60, elevation: -10 }), true)], LIMIT);
    expect(cutResultNotice("Cut A out of B", result)).toBe("Cut A out of B");
    expect(cutResultWarning(result)).toBeUndefined();
  });

  it("gp34-80 two bodies cut at once are told of together, the first one's warning first", () => {
    const clean = { group: {}, openGapEdges: 0, mergeWarning: undefined, closedHoles: 0 };
    expect(cutResultNotice("Both made", joinedCutNews(clean, { ...clean, closedHoles: 2 }))).toBe(cutResultNotice("Both made", { ...clean, closedHoles: 2 }));
    expect(cutResultNotice("Both made", joinedCutNews({ ...clean, openGapEdges: 4 }, { ...clean, openGapEdges: 6 }))).toBe(t("status.cutLeftOpen", { count: 10 }));
    expect(cutResultNotice("Both made", joinedCutNews({ ...clean, mergeWarning: "first" }, { ...clean, mergeWarning: "second" }))).toBe("first");
    expect(cutResultNotice("Both made", joinedCutNews(clean, { ...clean, mergeWarning: "second" }))).toBe("second");
    expect(cutResultNotice("One made", joinedCutNews(clean, null))).toBe("One made");
  });

  it("gp34-80 no tool shows the kernel's reason for a failure without wording it", () => {
    const source = readFileSync(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source.match(/setNotice\(\w+\.failureNotice/g)).toBeNull();
  });
});

describe("gp34-80: the tools that cut", () => {
  const source = readFileSync(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
  /** A callback's own text, up to the next one. */
  const callback = (name: string) => {
    const start = source.indexOf(`const ${name} = useCallback(`);
    expect(start, name).toBeGreaterThan(-1);
    return source.slice(start, source.indexOf("= useCallback(", start + name.length + 25));
  };

  it.each(["applyCutOutTool", "applyPunchTool", "makeCableChannel", "applyMagnetPocket", "applyThreadInsert"])("gp34-80 %s words its message by what the cut came to", (name) => {
    expect(callback(name)).toContain("cutResultNotice(");
  });

  it("gp34-80 the piece kept by Cut out looks like the body it came from", () => {
    expect(callback("cutOutShape")).toContain("color: host.color, finish: host.finish, transparent: host.transparent");
  });

  it("gp34-80 Cut out with Keep both pieces does not say the body was cut in two when only the piece is left", () => {
    expect(source.match(/cutResultNotice\([^\n]*\{ group: group \?\? piece/g)).toBeNull();
    expect(callback("applyCutOutTool")).toContain("cutResultNotice(message, { group, ...news })");
  });

  it("gp34-80 the magnet pocket tells of both bodies", () => {
    expect(callback("applyMagnetPocket")).toContain("joinedCutNews(built, builtPartner)");
  });
});
