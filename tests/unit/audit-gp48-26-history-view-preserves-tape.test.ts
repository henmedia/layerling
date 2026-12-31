import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { pruneProtractorModel, type ProtractorModel } from "@/components/workplane/viewportProtractor";
import { followTapeEdges, withTapeTopologyKeys } from "@/components/workplane/viewportTape";
import { type TapeModel } from "@/components/workplane/ViewportOverlays";
import { tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";

const viewportSource = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
const editorSource = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function extractEffectBlock(source: string, marker: string): { body: string; deps: string[] } {
  const markerAt = source.indexOf(marker);
  if (markerAt < 0) throw new Error(`Marker not found: ${marker}`);
  const start = source.lastIndexOf("useEffect(() => {", markerAt);
  if (start < 0) throw new Error(`useEffect start not found before: ${marker}`);
  const bodyStart = source.indexOf("{", start);
  let depth = 0;
  let bodyEnd = -1;
  for (let i = bodyStart; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        bodyEnd = i;
        break;
      }
    }
  }
  if (bodyEnd < 0) throw new Error(`Closing brace not found for effect: ${marker}`);
  const tail = source.slice(bodyEnd, bodyEnd + 160);
  const depsMatch = tail.match(/,\s*\[([^\]]*)\]\s*\);/);
  if (!depsMatch) throw new Error(`Dependency array not found for effect: ${marker}`);
  return {
    body: ts.transpileModule(`(function(){${source.slice(bodyStart + 1, bodyEnd)}})`, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText.replace(/^\(function \(\) \{|\}\);?\s*$/g, ""),
    deps: depsMatch[1].split(",").map((s) => s.trim()).filter(Boolean),
  };
}

describe("audit gp48-26: History View preserves live tape and protractor measurements", () => {
  it("does not prune tape or protractor measurements while browsing an older step in History View, and prunes only if restored", () => {
    const boxAsset = { id: "box", name: "Box", kind: "box" as const, color: "#3b82f6" };
    const box1 = { ...makeShapeFromAsset(boxAsset, [0, 0, 10]), id: "box-1" };
    const box2 = { ...makeShapeFromAsset(boxAsset, [40, 0, 10]), id: "box-2" };

    const tapeEffect = extractEffectBlock(viewportSource, "const current = withTapeTopologyKeys(tapeModelRef.current");
    const protractorEffect = extractEffectBlock(viewportSource, "const next = pruneProtractorModel(current, shapes);");

    const runTapeEffect = new Function(
      "historyViewActive", "shapes", "tapeModelRef", "tapeFittedShapesRef", "threeRef",
      "withTapeTopologyKeys", "followTapeEdges", "tapeShapeTopologyKey",
      "tapePointWorld", "tapeObjectBuilt", "tapeEdgeMatchesTopology", "tapeResizedRoundEdge",
      "tapeAttachmentMatchesTopology", "findShapeObject", "tapeElementStartRef", "tapePointDragRef", "storeTapeModel",
      tapeEffect.body,
    );
    const runProtractorEffect = new Function(
      "historyViewActive", "shapes", "protractorModelRef", "pruneProtractorModel", "storeProtractorModel",
      protractorEffect.body,
    );

    const initialTape: TapeModel = {
      points: [
        { id: "p1", x: 30, y: 0, z: 0, attachment: { shapeId: "box-2", normalized: [-0.5, 0, -0.5], topologyKey: tapeShapeTopologyKey(box2) } },
        { id: "p2", x: 50, y: 0, z: 0, attachment: { shapeId: "box-2", normalized: [0.5, 0, -0.5], topologyKey: tapeShapeTopologyKey(box2) } },
      ],
      segments: [{ id: "s1", startId: "p1", endId: "p2" }],
      startPointId: null,
      hover: null,
    };
    const tapeModelRef = { current: initialTape };
    const tapeFittedShapesRef = { current: new Map([[box1.id, box1], [box2.id, box2]]) };
    const storeTapeModel = vi.fn((next: TapeModel) => { tapeModelRef.current = next; });

    const initialProtractor: ProtractorModel = {
      kind: "points",
      points: [{ id: "pp1", x: 30, y: 0, z: 0, attachment: { shapeId: "box-2", normalized: [0, 0, 0] } }],
      faces: [],
      hoverPoint: null,
      hoverFace: null,
      view: null,
    };
    const protractorModelRef = { current: initialProtractor };
    const storeProtractorModel = vi.fn((next: ProtractorModel) => { protractorModelRef.current = next; });

    const invokeBoth = (historyViewActive: boolean, shapes: typeof box1[]) => {
      runTapeEffect(
        historyViewActive, shapes, tapeModelRef, tapeFittedShapesRef, { current: null },
        withTapeTopologyKeys, followTapeEdges, tapeShapeTopologyKey,
        () => ({ x: 0, y: 0, z: 0 }), () => false, () => true, () => null,
        () => true, () => null, { current: null }, { current: null }, storeTapeModel,
      );
      runProtractorEffect(historyViewActive, shapes, protractorModelRef, pruneProtractorModel, storeProtractorModel);
    };

    // 1. Open History View and scrub to an earlier step before box-2 was created.
    invokeBoth(true, [box1]);

    expect(storeTapeModel).not.toHaveBeenCalled();
    expect(tapeModelRef.current.points).toHaveLength(2);
    expect(tapeModelRef.current.segments).toHaveLength(1);
    expect(tapeFittedShapesRef.current.has("box-2")).toBe(true);
    expect(storeProtractorModel).not.toHaveBeenCalled();
    expect(protractorModelRef.current.points).toHaveLength(1);

    // 2. Close History View without restoring: live shapes return and all measurements remain intact.
    invokeBoth(false, [box1, box2]);
    expect(tapeModelRef.current.points).toHaveLength(2);
    expect(tapeModelRef.current.segments).toHaveLength(1);
    expect(protractorModelRef.current.points).toHaveLength(1);

    // 3. Re-enter History View, then restore ("Go to this state") to [box1]: now box-2 is truly gone, so prune runs.
    invokeBoth(true, [box1]);
    expect(tapeModelRef.current.points).toHaveLength(2);
    invokeBoth(false, [box1]);
    expect(tapeEffect.deps).toContain("historyViewActive");
    expect(protractorEffect.deps).toContain("historyViewActive");
    expect(tapeModelRef.current.points).toHaveLength(0);
    expect(tapeModelRef.current.segments).toHaveLength(0);
    expect(protractorModelRef.current.points).toHaveLength(0);

    // 4. LayerlingEditor wires historyViewActive into WorkplaneViewport.
    expect(editorSource).toContain("historyViewActive={historyViewState !== null}");
  });
});
