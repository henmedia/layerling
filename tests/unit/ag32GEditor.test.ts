import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { normalizeSkadisBoard, skadisJoinerPlate } from "@/lib/skadisGeometry";

// Antigravity round 32, the editor's part. The editor is not importable in a unit test, so the wiring is read from its
// source; where a rule rests on a library function, that function is checked.
const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8").replace(/\r\n/g, "\n");

function bodyOf(name: string, length = 4000) {
  const at = editor.indexOf(name);
  expect(at, name).toBeGreaterThan(-1);
  return editor.slice(at, at + length);
}

describe("edge tool and texture face picking (2)", () => {
  it("texture face picking gives way to the edge tool and ends when it starts", () => {
    expect(editor).toContain(": surfaceFacePick && !deleteFaceTool && !edgeToolOpen");
    const start = bodyOf("const startEdgeModifier = useCallback(", 12000);
    expect(start).toContain("setSurfaceFacePick(null);");
  });

  it("another body chosen ends the edge session", () => {
    expect(editor).toMatch(/if \(selectedIds\.length === 1 && selectedIds\[0\] === base\.id\) return;\n\s+invalidateCadModifierSession\(\);/);
  });

  it("a faceted fallback switches face picking off with its reason", () => {
    expect(editor).toContain('message.faces?.meshUnavailable === "faceted"');
    expect(editor).toContain('facePickDisabledReason: t("edge.pickFaceDisabledFaceted")');
  });
});

describe("History view (3)", () => {
  it("the workplane is not set in the History view", () => {
    const body = bodyOf("const setActivePlacementWorkplane = useCallback(", 600);
    expect(body).toMatch(/if \(historyViewStateRef\.current\) \{[\s\S]*?return;/);
  });

  it("the History view neither opens nor jumps under an open sketch", () => {
    expect(bodyOf("const goToHistoryState = useCallback(", 200)).toContain("projectInteractionActiveRef.current || sketchActiveRef.current");
    expect(bodyOf("const openHistoryView = useCallback(", 200)).toContain("projectInteractionActiveRef.current || sketchActiveRef.current");
  });
});

describe("split (4, 7)", () => {
  it("arrow keys do not move the plane while it is dragged", () => {
    expect(bodyOf("const nudgeSplitBy = useCallback(", 400)).toContain("if (projectInteractionActiveRef.current) return;");
  });

  it("fitting counts the real pieces and plans for printed bodies", () => {
    expect(editor).not.toMatch(/[a-zA-Z]+\.filter\(\(part\) => !part\.hole\)\.length, "status\.splitFitDone"/);
    expect(editor.match(/tPlural\(outcome\.pieceCount, "status\.splitFitDone", "status\.splitFitDone"\)/g)?.length).toBe(2);
    expect(editor).toContain("splitFitPlan(splitFitPoints,");
  });

  it("no connector preview for connectors the plan refuses", () => {
    expect(editor).toContain('splitPlane.fixed && !splitFitRefusal(splitFit, splitSession.connectors)');
  });
});

describe("selection export (5.1)", () => {
  it("hidden loose holes and non-solids stay out of what is written and decided", () => {
    const body = bodyOf("function selectionExportShapes(", 1500);
    expect(body).toContain("!shape.hole && !isNonSolidShape(shape)");
    expect(body).toContain("if (!shape.hole || shape.hidden || chosen.has(shape.id)) return false;");
  });
});

describe("Wall-System joiner over MCP (8.3)", () => {
  it("a new board keeps the plate's thickness", () => {
    // The depth the MCP sets: the old plate plus the new board, as the inspector does.
    const depth = 8;
    const plate = skadisJoinerPlate(depth, 5);
    const next = plate + normalizeSkadisBoard(6);
    expect(skadisJoinerPlate(next, 6)).toBeCloseTo(plate, 9);
    expect(editor).toContain('normalizeSkadisPart(target.skadisPart) === "joiner" && typeof params.skadisBoard === "number"');
  });
});

describe("Gridfinity labels (11)", () => {
  it("accessories asked for with create_shape join the bin's step", () => {
    expect(editor).toContain("await makeSwallowtailKeys(committedShape.id, true)");
    expect(editor).toContain("await makeGridfinityClips(committedShape.id, undefined, true)");
    expect(editor).toContain("makeGridfinityLabels(committedShape.id, true)");
  });

  it("locked labels are not replaced unasked", () => {
    // Those with a text of their own are not replaced at all (Discussion #2509).
    expect(editor).toContain("shape.gridfinityLabelOf === bin.id && shape.gridfinityLabelOwnText === undefined && bodyLocked(shape)");
  });

  it("keeps a label's Text field off a locked label and out of the history view, types as a drag does, and takes labelText on its own", () => {
    // Discussion #2509: typed words are one step, and a text typed and taken back gives the label as the typing found it.
    expect(editor).toContain("if (!label || !bin || bodyLocked(label) || historyViewStateRef.current) return null;");
    expect(editor).toContain("const start = (typing && interactionStartShapesRef.current?.find((shape) => shape.id === label.id)) || label;");
    expect(editor).toContain("    if (typing) {\n      setShapes((current) => {\n        const scene = withNext(current);\n        interactionHistoryChangedRef.current = true;");
    expect(editor).toContain("gridfinityLabelText={historyViewState ? null : gridfinityLabelTextControls}");
    expect(editor).toContain('if (others.length) throw new Error(`Pass labelText on its own: not with ${others.join(", ")}`);');
  });

  it("offers Add labels for a bin with wall labels too, and takes a wall label off for none", () => {
    // Discussion #2509: a wall's pocket needs no Swappable labels, and "none" stands for not set, as the pulley's bearing does.
    expect(editor).toContain('selectedShape?.kind === "gridfinity" && (selectedShape.gridfinityLabelSwap === true || gridfinityLabelOutsideSet(selectedShape)) && !historyViewState');
    expect(editor).toContain('if (params[key] === "none") patch[key] = undefined;');
    // Its message says where the labels go: into shelves, into walls, or both, and in front of a bin or a tray.
    expect(editor).toContain('t(`${walls === 0 ? "status.gridfinityLabelsMade" : walls === slots.length ? "status.gridfinityLabelsMadeWalls" : "status.gridfinityLabelsMadeMixed"}${bin.gridfinityType === "tray" ? "Tray" : ""}`, { count: labels.length })');
  });

  it("the part a group comes down to keeps the group's links", () => {
    expect(editor).toContain('const SINGLE_PART_LINK_KEYS = ["gridfinityLabelOf", "gridfinityLabelShelf", "gridfinityLabelOwnText", "gridfinityKeyOf", "gridfinityClipOf", "vasePartOf", "surfaceFillOf", "supportRibFor"] as const;');
    expect(editor).toContain("withGroupLinksOnPart(rest[0], group)");
    expect(editor).toContain("withGroupLinksOnPart(byId.get(parts[0].id) ?? parts[0], original)");
  });
});

describe("picking, keys and plates (20, 21)", () => {
  it("face picks go to the tool whose faces were offered", () => {
    expect(editor).toMatch(/: holePatternTool\?\.step === "pick" \? \(pick\) => void pickHolePatternFace\(pick\)\n\s+: faceTool \?/);
  });

  it("a sketch ends an open split and edge session", () => {
    const body = bodyOf("const beginSketch = useCallback(", 2500);
    expect(body).toContain("setSplitSession(null);");
    expect(body).toContain("invalidateCadModifierSession();");
  });

  it("the plate bar and plate moves wait for split, edge tool and open groups", () => {
    expect(editor).toContain("const plateBarDisabled = Boolean(historyViewState || splitSession || edgeModifier);");
    expect(editor).toContain("disabled={plateBarDisabled}");
    expect(editor).toContain("onRemove: (index: number) => { if (!refusePlateChangeInOpenGroup()) buildPlates.remove(index); },");
    expect(editor).toContain('(op === "remove" || op === "move" || op === "move_objects" || op === "arrange" || op === "layout") && openGroupsRef.current.length');
  });

  it("Escape used elsewhere does not close split or edge tool; the small windows close with it", () => {
    expect(editor.match(/if \(event\.defaultPrevented \|\| event\.isComposing \|\| escapeWasHandled\(event\)\) return;/g)?.length).toBeGreaterThanOrEqual(2);
    expect(editor).toContain(": iconTagPanelOpen ? () => setIconTagPanelOpen(false)");
    expect(editor).toContain(": toolInsertPanelOpen ? () => setToolInsertPanelOpen(false)");
  });

  it("a grouped pattern is named as the Group button names it", () => {
    expect(bodyOf("const applyArrayTool = useCallback(", 4000)).toContain("...nameForNewGroup(selectedShapes, group.name)");
  });

  it("the plate commit says whether it was taken", () => {
    expect(bodyOf("const commitPlateShapes = useCallback(", 800)).toContain("return taken;");
  });
});

describe("MCP (28)", () => {
  it("sizes and places past 1 km are refused, so the design still opens", () => {
    expect(editor).toContain("const MCP_MAX_DIMENSION = 1e6;");
    expect(editor.match(/mcpCheckRange\(/g)?.length).toBeGreaterThanOrEqual(7);
  });

  it("finish passes a shape lock, locked bodies stay on their plate, locked lids are not remade", () => {
    expect(editor).toMatch(/const MCP_SHAPE_LOCK_PARAMS = new Set\(\[[^\]]*"finish"/);
    expect(bodyOf('} else if (op === "move_objects") {', 600)).toContain("shape.locked && ids.includes(shape.id)");
    expect(bodyOf("const changeLid = useCallback(", 1500)).toContain("bodyLocked(shape)");
  });
});
