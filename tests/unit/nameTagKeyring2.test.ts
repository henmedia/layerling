import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error - the bridge is plain JavaScript without types.
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { layeredTextShape, nameTagsFor, textLayerStack } from "@/lib/editorTextTags";
import { exportLylProject, importLylProject, type LylProjectDocumentV1, type LylProjectExportInput } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { NAME_TAG_LAYERS, nameTagFinishedWidth, textLetterSizePatch } from "@/lib/nameTag";
import { textFillComponents } from "@/lib/textFill";
import { loadTextFonts } from "@/lib/textFonts";
import { freeKeyringAt, oppositeKeyringSide, textKeyringReaches, textLetterBox, textLetterOffset } from "@/lib/textGeometry";
import { apartAlong, DEFAULT_TEXT_LAYERS, keyringsConflict, layerTextKeyringArgument, resolveLayerTextKeyrings, spreadSameSideKeyrings, textLayerShapes, textLayersOf, type NameTagKeyring } from "@/lib/textLayers";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

// Discussion #2690: optional second key ring hole on a name tag.
let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const text = (overrides: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t", name: "Text", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0,
  width: 60, depth: 20, height: 1.2, size: 60, text: "Bello", font: "Sans", ...overrides,
});
const sized = (shape: WorkplaneShape, size: number) => ({ ...shape, ...textLetterSizePatch(shape, size) });

function measuredHoles(shape: WorkplaneShape) {
  const rings = textFillComponents(runtime, shape)!.flatMap(({ holes }) => holes);
  return rings.map((ring) => {
    const xs = ring.map((point) => point.x);
    const zs = ring.map((point) => point.z);
    return {
      x: shape.x + (Math.min(...xs) + Math.max(...xs)) / 2,
      z: shape.z + (Math.min(...zs) + Math.max(...zs)) / 2,
      width: Math.max(...xs) - Math.min(...xs),
      depth: Math.max(...zs) - Math.min(...zs),
    };
  }).filter((hole) => Math.abs(hole.width - hole.depth) < 0.05).sort((a, b) => a.x - b.x);
}

describe("second key ring on a name tag (Discussion #2690)", () => {
  it("builds two ears on left and right as one solid bottom plate with two holes", () => {
    const source = sized(text({ x: 5, z: -3 }), 12);
    const plain = textLayerShapes(source, DEFAULT_TEXT_LAYERS);
    const one = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], { side: "left", diameter: 4 });
    const two = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], { side: "left", diameter: 4 }, null, null, { side: "right", diameter: 4 });

    const bottom = two[2];
    expect(textFillComponents(runtime, bottom)).toHaveLength(1);
    const holes = measuredHoles(bottom);
    expect(holes).toHaveLength(2);
    expect(holes[0].width).toBeCloseTo(4, 1);
    expect(holes[1].width).toBeCloseTo(4, 1);
    expect(holes[0].x).toBeLessThan(source.x);
    expect(holes[1].x).toBeGreaterThan(source.x);

    // Width grows on both sides symmetrically; letter offset stays near 0.
    const reach = textKeyringReaches(bottom);
    expect(reach.left).toBeGreaterThan(0);
    expect(reach.right).toBeGreaterThan(0);
    expect(reach.top).toBe(0);
    expect(bottom.width).toBeCloseTo(plain[2].width! + reach.left + reach.right, 2);
    expect(bottom.width).toBeGreaterThan(one[2].width!);
    expect(textLetterBox(bottom).width).toBeCloseTo(textLetterBox(plain[2]).width, 2);
    // Finished width (without tabs) is unchanged.
    expect(nameTagFinishedWidth(textLayersOf(two)!.source, DEFAULT_TEXT_LAYERS)).toBeCloseTo(
      nameTagFinishedWidth(textLayersOf(plain)!.source, DEFAULT_TEXT_LAYERS)!,
      2,
    );
  });

  it("cuts both holes through upper layers when they reach into them (free placement)", () => {
    const source = sized(text(), 12);
    const box = { width: source.width, depth: source.depth };
    // Place both free holes inside the plate footprint so every layer gets both holes.
    const ring1: NameTagKeyring = { side: "left", diameter: 3, free: freeKeyringAt({ x: -box.width / 2 + 2, z: 0 }, box, 0, 4) };
    const ring2: NameTagKeyring = { side: "right", diameter: 3.5, free: freeKeyringAt({ x: box.width / 2 - 2, z: 0 }, box, 180, 4) };
    const parts = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], ring1, null, null, ring2);

    // Every layer carries both textKeyring and textKeyring2; only bottom has ear: true.
    expect(parts[0].textKeyring?.ear).toBeUndefined();
    expect(parts[0].textKeyring2?.ear).toBeUndefined();
    expect(parts[1].textKeyring?.ear).toBeUndefined();
    expect(parts[1].textKeyring2?.ear).toBeUndefined();
    expect(parts[2].textKeyring?.ear).toBe(true);
    expect(parts[2].textKeyring2?.ear).toBe(true);

    // Middle and bottom layers both have the two round holes cut out.
    expect(measuredHoles(parts[1]).length).toBeGreaterThanOrEqual(2);
    expect(measuredHoles(parts[2])).toHaveLength(2);
  });

  it("handles asymmetric sides (left + top), along shift, plate and two-line text", () => {
    const source = sized(text({ text: "Max Mustermann", textTwoLines: true, textPlate: true }), 10);
    const ring1: NameTagKeyring = { side: "left", diameter: 3, along: 2 };
    const ring2: NameTagKeyring = { side: "top", diameter: 5, along: -4 };
    const parts = textLayerShapes(source, NAME_TAG_LAYERS, [], ring1, null, null, ring2);
    const bottom = parts[2];

    const reach = textKeyringReaches(bottom);
    expect(reach.left).toBeGreaterThan(0);
    expect(reach.top).toBeGreaterThan(0);
    expect(reach.right).toBe(0);
    const offset = textLetterOffset(bottom);
    expect(offset.x).toBeCloseTo(reach.left / 2, 4);
    expect(offset.z).toBeCloseTo(reach.top / 2, 4);

    expect(textFillComponents(runtime, bottom)).toHaveLength(1);
    const holes = measuredHoles(bottom);
    expect(holes).toHaveLength(2);
    expect(holes.map((h) => h.width).sort((a, b) => a - b)[0]).toBeCloseTo(3, 1);
    expect(holes.map((h) => h.width).sort((a, b) => a - b)[1]).toBeCloseTo(5, 1);
  });

  it("enforces the opposite-side default and prevents two rings on the same side or spot", () => {
    expect(oppositeKeyringSide("left")).toBe("right");
    expect(oppositeKeyringSide("right")).toBe("left");
    expect(oppositeKeyringSide("top")).toBe("right");

    expect(keyringsConflict({ side: "left", diameter: 3 }, { side: "left", diameter: 4 })).toBe(true);
    expect(keyringsConflict({ side: "left", diameter: 3 }, { side: "right", diameter: 4 })).toBe(false);

    const box = { width: 40, depth: 15 };
    const freeA: NameTagKeyring = { side: "left", diameter: 3, free: freeKeyringAt({ x: -24, z: 0 }, box, 0, 5) };
    const freeSame: NameTagKeyring = { side: "right", diameter: 3, free: freeKeyringAt({ x: -24, z: 0 }, box, 0, 5) };
    const freeOther: NameTagKeyring = { side: "right", diameter: 3, free: freeKeyringAt({ x: 24, z: 0 }, box, 180, 5) };
    expect(keyringsConflict(freeA, freeSame, box)).toBe(true);
    expect(keyringsConflict(freeA, freeOther, box)).toBe(false);

    // Direct call with same side moves ring 2 to the opposite side instead of overlapping.
    const source = sized(text(), 12);
    const parts = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], { side: "left", diameter: 3 }, null, null, { side: "left", diameter: 4 });
    expect(parts[2].textKeyring?.side).toBe("left");
    expect(parts[2].textKeyring2?.side).toBe("right");
    expect(measuredHoles(parts[2])).toHaveLength(2);
  });

  it("lets both rings share a side when their tabs keep apart along it (Discussion #2705)", () => {
    // A 3 mm hole makes a tab 6.5 mm wide: two rings on one side need shifts at least 6.5 mm apart.
    expect(keyringsConflict({ side: "top", diameter: 3, along: -20 }, { side: "top", diameter: 3, along: 20 })).toBe(false);
    expect(keyringsConflict({ side: "top", diameter: 3, along: -3 }, { side: "top", diameter: 3, along: 3 })).toBe(true);
    expect(keyringsConflict({ side: "top", diameter: 3, along: -3.25 }, { side: "top", diameter: 3, along: 3.25 })).toBe(false);

    const source = sized(text(), 12);
    const wide = (parts: WorkplaneShape[]) => parts[parts.length - 1];
    const parts = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], { side: "top", diameter: 3, along: -12 }, null, null, { side: "top", diameter: 3, along: 12 });
    expect(wide(parts).textKeyring?.side).toBe("top");
    expect(wide(parts).textKeyring2?.side).toBe("top");
    const holes = measuredHoles(parts[2]);
    expect(holes).toHaveLength(2);
    expect(holes[1].x - holes[0].x).toBeGreaterThan(20);
    // Each hole keeps its distance to the outline where it stands, so the two may differ a little in height.
    expect(Math.abs(holes[0].z - holes[1].z)).toBeLessThan(3);

    // Rings left on top of each other still go to the opposite side.
    const crowded = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], { side: "top", diameter: 3 }, null, null, { side: "top", diameter: 3 });
    expect(crowded[2].textKeyring2?.side).toBe("right");

    // The MCP route takes two rings on one side when their shifts differ.
    const box = { width: 60, depth: 20 };
    const current = { keyring: null, keyring2: null };
    expect(resolveLayerTextKeyrings({ keyring: { side: "top", along: -12 }, keyring2: { side: "top", along: 12 } }, current, box)).toEqual({
      keyring: { side: "top", diameter: 3, along: -12 },
      keyring2: { side: "top", diameter: 3, along: 12 },
    });
    expect(resolveLayerTextKeyrings({ keyring: { side: "top" }, keyring2: { side: "top" } }, current, box)).toHaveProperty("error");
  });

  it("puts two rings of one side to its two ends, and stops a ring before it touches the other (Discussion #2705)", () => {
    const first: NameTagKeyring = { side: "top", diameter: 3 };
    const second: NameTagKeyring = { side: "top", diameter: 3 };
    expect(spreadSameSideKeyrings(first, second, 20, 20)).toEqual({ keyring: { side: "top", diameter: 3, along: -20 }, keyring2: { side: "top", diameter: 3, along: 20 } });
    // Already apart: left as they are. Too narrow for two tabs: no answer.
    const apart = { keyring: { side: "top" as const, diameter: 3, along: -10 }, keyring2: { side: "top" as const, diameter: 3, along: 10 } };
    expect(spreadSameSideKeyrings(apart.keyring, apart.keyring2, 20, 20)).toEqual(apart);
    expect(spreadSameSideKeyrings(first, second, 2, 2)).toBeNull();

    // Moving the first ring towards the second stops at the tabs' width; past the limit it keeps its place.
    const other: NameTagKeyring = { side: "top", diameter: 3, along: 12 };
    expect(apartAlong({ side: "top", diameter: 3, along: 10 }, other, 20, 0)).toEqual({ side: "top", diameter: 3, along: 5.5 });
    expect(apartAlong({ side: "top", diameter: 3, along: 4 }, other, 20, 0)).toEqual({ side: "top", diameter: 3, along: 4 });
    expect(apartAlong({ side: "top", diameter: 3, along: 14 }, { ...other, along: 18 }, 20, 0)).toEqual({ side: "top", diameter: 3, along: 11.5 });
    expect(apartAlong({ side: "top", diameter: 3, along: 18 }, { ...other, along: 14 }, 20, 0)).toEqual({ side: "top", diameter: 3 });
    expect(apartAlong({ side: "left", diameter: 3 }, other, 20, 0)).toEqual({ side: "left", diameter: 3 });

    // Shifts count as the tag builds them, within each ring's limit (Antigravity, round 1): a larger first hole
    // shrinks its limit, and the rings are spread again instead of the second one jumping to the other side.
    expect(spreadSameSideKeyrings({ side: "top", diameter: 5, along: -7.25 }, { side: "top", diameter: 2, along: 0 }, 5.75, 7.25)).toEqual({
      keyring: { side: "top", diameter: 5, along: -5.75 },
      keyring2: { side: "top", diameter: 2, along: 7.25 },
    });
  });

  it("refuses shifts through MCP that the tag would have to cut back to touching tabs (Antigravity, round 1)", () => {
    const narrow = { width: 4, depth: 10 };
    const current = { keyring: null, keyring2: null };
    const both = { keyring: { side: "top", along: -30 }, keyring2: { side: "top", along: 30 } };
    expect(resolveLayerTextKeyrings(both, current, narrow)).toHaveProperty("keyring2");
    expect(resolveLayerTextKeyrings(both, current, narrow, DEFAULT_TEXT_LAYERS)).toHaveProperty("error");
    expect(resolveLayerTextKeyrings(both, current, { width: 60, depth: 20 }, DEFAULT_TEXT_LAYERS)).toHaveProperty("keyring2");
  });

  it("reads back, saves and loads (.lyl), keeps Undo history and carries through Name list", async () => {
    const source = sized(text({ x: 4, z: -2, rotation: 15 }), 12);
    const ring1: NameTagKeyring = { side: "left", diameter: 3, along: 1.5 };
    const ring2: NameTagKeyring = { side: "right", diameter: 4, along: -1.5 };
    const parts = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], ring1, null, null, ring2);

    const read = textLayersOf([parts[1], parts[2], parts[0]])!;
    expect(read.keyring).toEqual(ring1);
    expect(read.keyring2).toEqual(ring2);
    const rebuilt = textLayerShapes(read.source, read.layers, read.ids, read.keyring, read.flush, read.back, read.keyring2);
    expect(rebuilt[0]).toEqual(parts[0]);
    expect(rebuilt[1]).toEqual(parts[1]);
    expect(rebuilt[2].textKeyring?.side).toBe(parts[2].textKeyring?.side);
    expect(rebuilt[2].textKeyring?.diameter).toBe(parts[2].textKeyring?.diameter);
    expect(rebuilt[2].textKeyring?.offset).toBeCloseTo(parts[2].textKeyring!.offset, 2);
    expect(rebuilt[2].textKeyring2?.side).toBe(parts[2].textKeyring2?.side);
    expect(rebuilt[2].textKeyring2?.diameter).toBe(parts[2].textKeyring2?.diameter);
    expect(rebuilt[2].textKeyring2?.offset).toBeCloseTo(parts[2].textKeyring2!.offset, 2);
    expect(rebuilt[2].width).toBeCloseTo(parts[2].width!, 2);

    // Undo / history snapshot preserves textKeyring2.
    const history = editorHistoryEntry(parts.map(canonicalizeShape), [parts[0].id]);
    expect(textLayersOf(history.shapes)!.keyring2).toEqual(ring2);

    // Name list carries both rings to every tag.
    const listTags = nameTagsFor(read, ["Bello", "Luna", "Rex"], 5, { id: "tag-1", ids: read.ids });
    expect(listTags).toHaveLength(3);
    for (const tag of listTags) {
      const stack = textLayerStack(tag)!;
      expect(stack.keyring).toEqual(ring1);
      expect(stack.keyring2).toEqual(ring2);
    }

    // .lyl export / import roundtrip.
    const bundle = layeredTextShape(source, DEFAULT_TEXT_LAYERS, [], "tag-bundle", { locked: false, hidden: false, name: "Bello" }, undefined, ring1, null, null, ring2);
    const exported = await exportLylProject({
      projectId: "two-rings",
      projectName: "Two rings",
      shapes: [bundle],
      history: [editorHistoryEntry([bundle], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
    } satisfies LylProjectExportInput);
    const restored = await importLylProject(exported);
    const restoredStack = textLayerStack(restored.shapes[0])!;
    expect(restoredStack.keyring).toEqual(ring1);
    expect(restoredStack.keyring2).toEqual(ring2);

    // Backward compatibility: a file without textKeyring2 loads cleanly with keyring2 === null.
    const oneBundle = layeredTextShape(source, DEFAULT_TEXT_LAYERS, [], "tag-one", { locked: false, hidden: false, name: "Bello" }, undefined, ring1);
    const oldExport = await exportLylProject({
      projectId: "one-ring",
      projectName: "One ring",
      shapes: [oneBundle],
      history: [editorHistoryEntry([oneBundle], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
    } satisfies LylProjectExportInput);
    const restoredOld = await importLylProject(oldExport);
    const oldStack = textLayerStack(restoredOld.shapes[0])!;
    expect(oldStack.keyring).toEqual(ring1);
    expect(oldStack.keyring2).toBeNull();

    // Validation rejects an invalid textKeyring2 in .lyl.
    const files = unzipSync(exported);
    const doc = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    const node = doc.states[0].nodes.find((entry) => (entry.definition as Record<string, unknown>).textKeyring2 !== undefined)!;
    (node.definition as Record<string, unknown>).textKeyring2 = { side: "bottom", diameter: 3, offset: 2 };
    files["project.json"] = strToU8(JSON.stringify(doc));
    const broken = zipSync(files);
    await expect(importLylProject(broken)).rejects.toThrow(/textKeyring2/);
  });

  it("exposes keyring2 in MCP tool schema, argument parser, and shape summary", () => {
    const tool = tools.find((entry: { name: string }) => entry.name === "layerling_layer_text");
    expect(tool.inputSchema.properties.keyring2).toBeDefined();
    expect(tool.inputSchema.properties.keyring2.description).toContain("Requires keyring");
    expect(tool.description).toContain("keyring2");

    expect(layerTextKeyringArgument(true, "right")).toEqual({ keyring: { side: "right", diameter: 3 } });
    expect(layerTextKeyringArgument({ diameter: 4 }, "right")).toEqual({ keyring: { side: "right", diameter: 4 } });
    expect(layerTextKeyringArgument(false, "right")).toEqual({ keyring: null });

    const source = sized(text(), 12);
    const parts = textLayerShapes(source, DEFAULT_TEXT_LAYERS, [], { side: "left", diameter: 3 }, null, null, { side: "right", diameter: 4 });
    const summary = mcpShapeSummary(parts[2]);
    expect(summary.textKeyring?.side).toBe("left");
    expect(summary.textKeyring2?.side).toBe("right");
    expect(summary.textKeyring2?.diameter).toBe(4);
  });

  it("clears keyring2 when layerling_layer_text turns keyring off without naming keyring2", () => {
    const current = {
      keyring: { side: "left" as const, diameter: 3 },
      keyring2: { side: "right" as const, diameter: 4 },
    };
    const box = { width: 60, depth: 20 };

    expect(resolveLayerTextKeyrings({ keyring: false }, current, box)).toEqual({ keyring: null, keyring2: null });
    expect(resolveLayerTextKeyrings({ keyring: null }, current, box)).toEqual({ keyring: null, keyring2: null });
    expect(resolveLayerTextKeyrings({ keyring: false, keyring2: false }, current, box)).toEqual({ keyring: null, keyring2: null });
  });

  it("rejects keyring2 when keyring is turned off or absent", () => {
    const currentWithBoth = {
      keyring: { side: "left" as const, diameter: 3 },
      keyring2: { side: "right" as const, diameter: 4 },
    };
    const currentNone = { keyring: null, keyring2: null };
    const box = { width: 60, depth: 20 };

    expect(resolveLayerTextKeyrings({ keyring: false, keyring2: true }, currentWithBoth, box)).toEqual({ error: "keyring2 needs keyring" });
    expect(resolveLayerTextKeyrings({ keyring: null, keyring2: { side: "right", diameter: 4 } }, currentWithBoth, box)).toEqual({ error: "keyring2 needs keyring" });
    expect(resolveLayerTextKeyrings({ keyring2: true }, currentNone, box)).toEqual({ error: "keyring2 needs keyring" });
  });
});
