import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cutCableOf, holdsCutCable } from "@/lib/outlineOffset";
import { normalizeTagCable, tagCableCircle, tagCableOutline, tagCableThickness } from "@/lib/tagCable";
import { cableSectionRing, growsPastItsCorners, offsetCableSection } from "@/lib/tagCableOffset";
import type { TagCable, WorkplaneShape } from "@/types/layerling";

/*
 * A name tag with a cable channel is offset through its outline and the channel's section, where the CAD kernel stands
 * still on it. Here the section: every point of the offset channel lies the distance from the old one.
 */

type P = [number, number];

function toSegment([x, y]: P, [ax, ay]: P, [bx, by]: P) {
  const length = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = length ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length)) : 0;
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
}

/** The old body's rim round the channel, seen along it: up one side, over and down, and the underside on both sides. */
function oldRim(cable: TagCable): P[] {
  const above = tagCableOutline(cable, 720).filter(([, y]) => y >= 0);
  // The outline starts anywhere on the ring: from one lip over the top to the other, by the angle round the middle.
  const { middle } = tagCableCircle(cable);
  const turn = ([x, y]: P) => { const angle = Math.atan2(y - middle, x) + Math.PI / 2; return angle <= 0 ? angle + 2 * Math.PI : angle; };
  const sorted = [...above].sort((a, b) => turn(a) - turn(b));
  const lip = Math.sqrt(tagCableCircle(cable).radius ** 2 - middle ** 2);
  return [[50, 0], [lip, 0], ...sorted, [-lip, 0], [-50, 0]];
}

const toRim = (point: P, rim: P[]) => Math.min(...rim.slice(1).map((to, index) => toSegment(point, rim[index], to)));

const usb = normalizeTagCable({ diameter: 4, grip: 1, play: 0.2 })!;
const network = normalizeTagCable({ diameter: 8, grip: 2, play: 0.4 })!;

describe("Audit gp35r-B: the section of an offset cable channel", () => {
  it.each([[usb, 0.2], [usb, 0.5], [usb, 1.4], [usb, 1.5], [usb, 1.52], [usb, 1.9], [network, 0.5], [network, 2], [network, 3.5]])("grown: %o by %f lies that far from the old channel", (cable, distance) => {
    const section = offsetCableSection(cable, tagCableThickness(cable), distance, false, "round");
    expect(section).not.toBe("gone");
    if (!section || section === "gone") throw new Error("no section");
    const rim = oldRim(cable);
    const lip = rim[1][0];
    expect(section.open).toBe(lip - distance > 0.01);
    expect(section.height).toBeCloseTo(tagCableThickness(cable) + 2 * distance, 9);
    // The points under y = 0 of an open one are the cut's reach past the underside.
    const ring = cableSectionRing(section).filter(([, y]) => y >= 0);
    expect(ring.length).toBeGreaterThan(20);
    const point = Math.max(...ring.map(([, y]) => y));
    for (const [z, y] of ring) {
      // The channel's point stays one: it lies on both sides' offset.
      expect(toRim([z, y - distance], rim), `${z}, ${y}`).toBeGreaterThan(distance - 0.006);
      if (y < point - 1e-6) expect(toRim([z, y - distance], rim), `${z}, ${y}`).toBeLessThan(distance + 0.006);
    }
  });

  it("closes the channel up once the distance is its radius, and says no where a shrunk tag would break through on top", () => {
    expect(offsetCableSection(usb, 5, 2.1, false, "round")).toBe("gone");
    expect(offsetCableSection(usb, tagCableThickness(usb), 0.7, true, "round")).toBeNull();
  });

  it.each(["round", "sharp"] as const)("shrunk with %s edges: that far from the old channel too", (edges) => {
    const section = offsetCableSection(usb, 8, 0.5, true, edges);
    if (!section || section === "gone") throw new Error("no section");
    const rim = oldRim(usb);
    const ring = cableSectionRing(section).filter(([, y]) => y >= 0);
    const top = Math.max(...ring.map(([, y]) => y));
    for (const [z, y] of ring) {
      expect(toRim([z, y + 0.5], rim)).toBeGreaterThan(0.494);
      if (edges === "round" || y < top - 1e-6) expect(toRim([z, y + 0.5], rim)).toBeLessThan(0.506);
    }
    expect(section.height).toBeCloseTo(7, 9);
  });

  it("notices a fin that stands further out than a corner does", () => {
    const old = [0, 0, 0, 10, 0, 0, 0, 10, 0];
    expect(growsPastItsCorners(old, [1, 1, 0.9], 0, 5, 1)).toBe(false);
    expect(growsPastItsCorners(old, [1, 1, 0.9, 1, 1, 1.1], 0, 5, 1)).toBe(true);
    // Away from the channel nothing is asked.
    expect(growsPastItsCorners(old, [1, 1, 1.1], 9, 5, 1)).toBe(false);
  });

  it("stands ready behind the kernel in the editor's Offset: a short limit, and taken where the kernel gives no body", () => {
    const editor = readFileSync(join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const offset = editor.slice(editor.indexOf("const offsetShape = useCallback("), editor.indexOf("const deleteFacesShape = useCallback("));
    const [ready, kernel, taken] = ["const throughChannel = holdsCutCable(source)", "await shellShape(source, distance", "const asOutline = cableTag ?? await offsetThroughOutlines("].map((part) => offset.indexOf(part));
    expect(ready).toBeGreaterThan(0);
    expect(kernel).toBeGreaterThan(ready);
    expect(taken).toBeGreaterThan(kernel);
    // Shorter only where both ways give the same body: shrunk with round edges, and with that body ready.
    expect(offset).toContain('ready && shrink && edges === "round" ? CAD_MODIFIER_CABLE_SHRINK_TIMEOUT_MS');
    expect(offset).toContain(": ready || (sideways && isCutCableTag(source)) ? CAD_MODIFIER_CABLE_OFFSET_TIMEOUT_MS : undefined)");
    expect(offset).toContain('cableTag !== null && ["memory fault and reset", "returned an empty body"]');
    // Any other body keeps all the time it had, hollowed outward too.
    expect(editor).toContain("(await offset?.limitMs) ?? (fromOutlines || (outward && isCutCableTag(shape)) ? CAD_MODIFIER_CABLE_OFFSET_TIMEOUT_MS : timeoutMs)");
    // Walls outward: a tag of too many triangles goes as its own exact body, and an answer with nothing in it is not taken.
    expect(editor).toContain("tooDense && fromOutlines ? Promise.resolve(fromOutlines)");
    expect(editor).toContain('fromOutlines && answer.type === "preview" && answer.indices.length === 0 ? fromOutlines : answer');
    const worker = readFileSync(join(process.cwd(), "apps/web/src/workers/cadModifier.worker.ts"), "utf8");
    expect(worker).toContain("The CAD kernel hit a memory fault and reset.");
  });

  it("tells which bodies have a channel cut into them", () => {
    const tag = { id: "t", name: "Anna", kind: "text", text: "Anna", color: "#cf101b", x: 0, z: 0, rotation: 0, width: 48, depth: 14, size: 48, height: 6, textCable: usb } as WorkplaneShape;
    expect(cutCableOf(tag)).toEqual(usb);
    expect(cutCableOf({ ...tag, textCurved: true })).toBeNull();
    expect(cutCableOf({ ...tag, textVertical: true })).toBeNull();
    const group = { ...tag, kind: "mesh", text: undefined, textCable: undefined, groupedShapes: [{ ...tag, textCable: undefined }, tag] } as WorkplaneShape;
    expect(holdsCutCable(group)).toBe(true);
    expect(holdsCutCable({ ...tag, textCable: undefined })).toBe(false);
  });
});
