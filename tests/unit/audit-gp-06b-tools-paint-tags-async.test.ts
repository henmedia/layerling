import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const editorSource = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

function sliceBetween(startMarker: string, endMarker: string) {
  const start = editorSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = editorSource.indexOf(endMarker, start);
  expect(end).toBeGreaterThan(start);
  return editorSource.slice(start, end);
}

describe("Group C editor tools: paint, intersect, cookieCutter, shellPocket, tags, reference image, async creators", () => {
  it("addPaintStroke checks projectId, active paintTool sourceIds, and source fingerprint after awaiting Manifold", () => {
    const block = sliceBetween("const addPaintStroke = useCallback", "const paintAtPick = useCallback");
    expect(block).toContain("projectInfoRef.current.projectId === sourceProjectId && paintToolRef.current?.sourceIds === tool.sourceIds");
    expect(block).toContain("projectShapesFingerprint(sources) !== sourceFingerprint");
  });

  it("intersectSelected checks locked and hidden on previewed operands rather than selectedShapes", () => {
    const block = sliceBetween("const intersectSelected = useCallback", "const intersectFromToolbar = useCallback");
    expect(block).not.toContain("if (refuseLockedSelection()) return;");
    expect(block).toContain("if (operands.some((shape) => shape.locked))");
    expect(block).toContain("!isNonSolidShape(shape) && !shape.hidden");
  });

  it("applyCookieCutterTool cancels in-flight makeCookieCutter via cookieCutterRunRef", () => {
    const block = sliceBetween("const cookieCutterRunRef = useRef(0);", "const refuseOpenGroupStep");
    expect(block).toContain("cookieCutterRunRef.current += 1;");
    expect(block).toContain("const run = ++cookieCutterRunRef.current;");
    expect(block).toContain("() => cookieCutterRunRef.current === run");
    expect(block).toContain("if (cookieCutterRunRef.current !== run) return;");
  });

  it("addShellPocket re-checks projectId and shellPreviewTarget after awaiting silhouette/Manifold", () => {
    const block = sliceBetween("const addShellPocket = useCallback", "const makeSwallowtailKeys = useCallback");
    expect(block).toContain("projectInfoRef.current.projectId !== sourceProjectId || !currentTarget || currentTarget.id !== target.id || projectShapesFingerprint([currentTarget]) !== targetFingerprint");
  });

  it("text/icon tag mutators and async creators guard projectId and target state after await", () => {
    const textBlock = sliceBetween("const layerSelectedText = useCallback", "const makeTextBlock = useCallback");
    expect(textBlock).toContain("projectInfoRef.current.projectId !== sourceProjectId || !liveTarget || bodyLocked(liveTarget) || projectShapesFingerprint([liveTarget]) !== sourceFingerprint");
    expect(textBlock).toContain("nameTagsFor(stack, names, gap, { id: selectedShape.id, ids: selectedShape.kind !== \"text\" ? stack.ids : [] }, selectedShape)");

    const iconBlock = sliceBetween("const layerSelectedIcon = useCallback", "const iconTagControls = useMemo");
    expect(iconBlock).toContain("iconLayerRequestRef.current !== request || projectInfoRef.current.projectId !== sourceProjectId || !liveTarget || bodyLocked(liveTarget) || projectShapesFingerprint([liveTarget]) !== sourceFingerprint");

    const creatorsBlock = sliceBetween("const createIconTag = useCallback", "const regenerateSelectedSbcBoard = useCallback");
    const projectChecks = creatorsBlock.match(/projectInfoRef\.current\.projectId !== sourceProjectId/g) ?? [];
    expect(projectChecks.length).toBeGreaterThanOrEqual(7);
  });

  it("referenceImageControls.onSeeThrough routes through updateShape for single-step slider drags", () => {
    const block = sliceBetween("const referenceImageControls = useMemo", "const [surfaceTextureOpen");
    expect(block).toContain("updateShape(image.id, { imagePlate: { ...current.imagePlate, opacity } });");
  });
});
