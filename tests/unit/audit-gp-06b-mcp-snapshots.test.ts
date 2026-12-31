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

describe("Group D MCP commands and snapshot/autosave async guards", () => {
  it("MCP update_object keeps sketch/revolve rebuilds in one Undo step and guards target/project after await", () => {
    const guard = sliceBetween("const assertTargetAsRead = () => {", "// Replacing a sketch body's outline (#2802)");
    expect(guard).toContain("projectInfoRef.current.projectId !== sourceProjectId");
    expect(guard).toContain("if (!live || projectShapesFingerprint([live]) !== targetRead)");
    // Every rebuild ends in the guard, and all of them come before the one commit (audit gp34-77).
    const rebuilds = sliceBetween("const sketchRebuilt = (rebuilt: WorkplaneShape", "const labelled = gridfinityLabelsToFollow(");
    expect(rebuilds.indexOf("assertTargetAsRead();")).toBeGreaterThan(-1);
    expect(rebuilds.match(/ sketchRebuilt\(/g)).toHaveLength(3);
    expect(rebuilds).not.toContain("commitShapes(");
  });

  it("MCP layer_text guards target/project after await and passes looks to nameTagsFor", () => {
    const block = sliceBetween('if (command.action === "layer_text") {', 'if (command.action === "sweep_sketch") {');
    expect(block).toContain("projectInfoRef.current.projectId !== sourceProjectId || !liveTarget || bodyLocked(liveTarget) || projectShapesFingerprint([liveTarget]) !== sourceFingerprint");
    expect(block).toContain("nameTagsFor({ source, layers, keyring, keyring2, flush, back }, names, gap, { id: target.id, ids: [] }, target)");
  });

  it("MCP reference_image guards projectId/target fingerprint and builds withImage from live shapes after await", () => {
    const block = sliceBetween('if (command.action === "reference_image") {', 'if (command.action === "create_tool_insert") {');
    expect(block).toContain("const buildWithImage = () => {");
    expect(block).toContain("commitShapes([...buildWithImage(), body]");
    expect(block).toContain("commitShapes(buildWithImage(), image.id, status);");
  });

  it("MCP make_cable_channel, take_rotation_as_zero, and hollow_object guard target/project after async reads", () => {
    const cableBlock = sliceBetween('if (command.action === "make_cable_channel") {', 'if (command.action === "loft_sketches") {');
    expect(cableBlock).toContain("projectInfoRef.current.projectId !== sourceProjectId || historyJumpRef.current !== sourceHistoryJump || !liveTarget || bodyLocked(liveTarget) || projectShapesFingerprint([liveTarget]) !== sourceFingerprint");

    const rotBlock = sliceBetween('if (command.action === "take_rotation_as_zero") {', 'if (command.action === "texture_surface") {');
    expect(rotBlock).toContain("projectInfoRef.current.projectId !== sourceProjectId || !liveTarget || bodyLocked(liveTarget) || projectShapesFingerprint([liveTarget]) !== sourceFingerprint");

    const hollowBlock = sliceBetween('if (command.action === "hollow_object") {', 'if (command.action === "offset_object") {');
    expect(hollowBlock).toContain("const hollowTargetUnchanged = () => {");
    const checks = hollowBlock.match(/if \(!hollowTargetUnchanged\(\)\)/g) ?? [];
    expect(checks).toHaveLength(2);
  });

  it("takeSnapshotRef, saveToServerNow, and flushProjectSnapshot bail if projectId changed after await", () => {
    const snapBlock = sliceBetween("takeSnapshotRef.current = async () => {", "if (!editorOpen) return;");
    expect(snapBlock).toContain("if (projectInfoRef.current.projectId !== snapshotProjectId) return false;");

    const saveBlock = sliceBetween("const saveToServerNow = useCallback", "const saveToServerRef = useRef");
    const saveChecks = saveBlock.match(/if \(projectInfoRef\.current\.projectId !== sourceProjectId\) return;/g) ?? [];
    // Before packing, inside the upload and after it (audit gp2-06).
    expect(saveChecks.length).toBeGreaterThanOrEqual(4);

    const flushBlock = sliceBetween("const flushProjectSnapshot = useCallback", "onHome");
    expect(flushBlock).toContain("if (projectInfoRef.current.projectId !== projectId) return;");
  });
});
