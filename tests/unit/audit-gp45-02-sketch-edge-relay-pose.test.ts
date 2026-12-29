import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { edgesCarriedByPose, matchingEdgeIds } from "@/lib/edgeMatching";
import { poseChangeMatrix } from "@/lib/shellRebuildPose";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

function boxTopEdges(w: number, h: number, d: number, rotDeg: number): CadModifierEdge[] {
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const turn = (x: number, y: number, z: number): [number, number, number] => [x * cos + z * sin, y, -x * sin + z * cos];
  const corners: Array<[number, number, number]> = [
    [-w / 2, h, -d / 2],
    [w / 2, h, -d / 2],
    [w / 2, h, d / 2],
    [-w / 2, h, d / 2],
  ].map(([x, y, z]) => turn(x, y, z));
  const bottomCorners: Array<[number, number, number]> = [
    [-w / 2, 0, -d / 2],
    [w / 2, 0, -d / 2],
    [w / 2, 0, d / 2],
    [-w / 2, 0, d / 2],
  ].map(([x, y, z]) => turn(x, y, z));
  const seg = (id: number, a: [number, number, number], b: [number, number, number]): CadModifierEdge => ({
    id,
    points: [...a, ...b],
    length: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    dihedralAngle: 90,
  });
  return [
    seg(1, corners[0]!, corners[1]!),
    seg(2, corners[1]!, corners[2]!),
    seg(3, corners[2]!, corners[3]!),
    seg(4, corners[3]!, corners[0]!),
    seg(5, bottomCorners[0]!, corners[0]!),
    seg(6, bottomCorners[1]!, corners[1]!),
    seg(7, bottomCorners[2]!, corners[2]!),
    seg(8, bottomCorners[3]!, corners[3]!),
  ];
}

describe("relaySketchEdgeTreatments carries poseTarget for rotated bodies", () => {
  it("matchingEdgeIds finds the edge on a 45-degree rotated rebuilt body only when poseTarget is carried", () => {
    const oldEdges = boxTopEdges(40, 10, 20, 0);
    const freshEdges = boxTopEdges(40, 10, 20, 45);
    const allIds = freshEdges.map((e) => e.id);
    const appliedFrame = { rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false };
    const editedPose = { rotation: 45, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false };

    // Without poseTarget, oldEdges stay unrotated and matchingEdgeIds misses the edge
    const uncarried = edgesCarriedByPose(oldEdges, poseChangeMatrix(appliedFrame, undefined));
    expect(matchingEdgeIds(uncarried, [1], freshEdges, allIds, true)).toBeNull();

    // With poseTarget = editedBody, edgesCarriedByPose rotates oldEdges into freshEdges' pose
    const carried = edgesCarriedByPose(oldEdges, poseChangeMatrix(appliedFrame, editedPose));
    expect(matchingEdgeIds(carried, [1], freshEdges, allIds, true)).toEqual([1]);
  });

  it("LayerlingEditor passes editedBody as poseTarget into relaySketchEdgeTreatments and relaidEdgeTreatment", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const callIdx = source.indexOf("const relay = switchedBody ? null : edgeTreatmentsToRelay(editedBody);");
    expect(callIdx).toBeGreaterThan(-1);
    const callWindow = source.slice(callIdx, callIdx + 240);
    expect(callWindow).toContain("sketchEdgeRelayRef.current(resolved.id, relay, editedBody)");

    const fnIdx = source.indexOf("const relaySketchEdgeTreatments = useCallback(");
    expect(fnIdx).toBeGreaterThan(-1);
    const fnWindow = source.slice(fnIdx, fnIdx + 1400);
    expect(fnWindow).toContain("relaidEdgeTreatment(rebuilt, entry, true, true, poseTarget, renumbered)");
  });
});
