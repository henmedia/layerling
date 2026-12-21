import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type Manifold, type ManifoldToplevel } from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { pictureFrameHangerLayout } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameTurnLayout, PICTURE_FRAME_TURN } from "@/lib/pictureFrame/frameHolders";
import { normalizePictureFrameSettings, pictureFrameDims, PICTURE_FRAME_BUILD, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameKernelRevision, pictureFrameNaturalSize, pictureFrameTriangles } from "@/lib/pictureFrameShape";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { pulleyShellPlanOf } from "@/lib/cadShell";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { CadModifierMeshPart } from "@/lib/cadModifierTypes";
import type { WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

/** The frame at its own size as a Manifold body, from the triangles the editor draws (y up, the back on y = 0). */
function frameBody(settings: PictureFrameSettings) {
  const own = pictureFrameNaturalSize(settings);
  const triangles = pictureFrameTriangles({ pictureFrame: settings, width: own.width, depth: own.depth, height: own.height });
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: triangles, triVerts: Uint32Array.from({ length: triangles.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

function frameShape(pictureFrame: PictureFrameSettings): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame");
  if (!asset) throw new Error("no picture frame in the library");
  return { ...canonicalizeShape(makeShapeFromAsset(asset) as WorkplaneShape), pictureFrame };
}

/** The frame and its buttons apart: the largest body is the frame. */
function parts(body: Manifold) {
  const pieces = body.decompose().sort((a, b) => b.volume() - a.volume());
  return { frame: pieces[0], buttons: pieces.slice(1) };
}

describe("picture frame turn buttons (Discussion #2883)", () => {
  it("are off by default, so frames saved before keep their body", () => {
    expect(normalizePictureFrameSettings({}).turnButtons).toBe("none");
    expect(normalizePictureFrameSettings({ turnButtons: "clips" as never }).turnButtons).toBe("none");
    expect(pictureFrameTurnLayout({}).buttons).toEqual([]);
    expect(pictureFrameKernelRevision({})).toBe(0);
    expect(pictureFrameKernelRevision({ turnButtons: "one" })).toBe(1);
  });

  it("puts one button in the middle of each side, beside the rabbet, reaching over the backing", () => {
    const settings = normalizePictureFrameSettings({ turnButtons: "one" });
    const dims = pictureFrameDims(settings);
    const { buttons, heights, noRoom } = pictureFrameTurnLayout(settings);
    expect(noRoom).toBe(false);
    expect(buttons).toHaveLength(4);
    const k = PICTURE_FRAME_TURN;
    const pinFromOpening = dims.lipU + k.width / 2 + k.edgeGap;
    const sides = buttons.map((button) => [Math.round(button.nx), Math.round(button.ny)].join(","));
    expect(new Set(sides)).toEqual(new Set(["0,-1", "0,1", "-1,0", "1,0"]));
    for (const button of buttons) {
      const across = Math.abs(button.nx) > 0.5 ? Math.abs(button.x) - dims.sightWidth / 2 : Math.abs(button.y) - dims.sightHeight / 2;
      expect(across).toBeCloseTo(pinFromOpening, 6);
      expect(button.reach).toBeGreaterThanOrEqual(k.minReach);
      // The pocket keeps a wall to the frame's outer edge.
      expect(pinFromOpening + button.half + k.pocketPlay).toBeLessThanOrEqual(dims.faceWidth - k.wall + 1e-6);
    }
    // The bar's top is the backing's back with the stack against the lip: a turned bar presses the backing in.
    expect(heights.barTop).toBeCloseTo(PICTURE_FRAME_BUILD.holderRoom + PICTURE_FRAME_BUILD.stackPlay, 6);
    expect(heights.chamberTop + k.wall).toBeLessThanOrEqual(dims.height);
  });

  it("puts two on each side when asked, and moves off a keyhole hanger in the middle of the top bar", () => {
    expect(pictureFrameTurnLayout({ turnButtons: "two", artWidth: 300, artHeight: 400 }).buttons).toHaveLength(8);
    const withHanger = pictureFrameTurnLayout({ turnButtons: "one", hangers: "center" });
    const top = withHanger.buttons.filter((button) => button.ny > 0.5);
    // The top bar takes two buttons either side of the keyhole instead of one in front of it.
    expect(top).toHaveLength(2);
    const [hole] = pictureFrameHangerLayout({ hangers: "center" }).keyholes;
    for (const button of top) expect(Math.abs(button.x - hole.x)).toBeGreaterThan(button.half);
  });

  it("finds room on an oval, an arch and rounded corners", () => {
    for (const outline of ["oval", "arch", "rounded"] as const) {
      const layout = pictureFrameTurnLayout({ outline, turnButtons: "one" });
      expect(layout.noRoom, outline).toBe(false);
      expect(layout.buttons.length, outline).toBe(4);
    }
  });

  it("puts none where the moulding is too narrow or too low, and says so to the panel and the AI", () => {
    for (const settings of [{ turnButtons: "one", profileWidth: 12 }, { turnButtons: "one", profileHeight: 5, relief: 0, glass: "none", artThickness: 0, backerThickness: 1.2 }] as PictureFrameSettings[]) {
      const layout = pictureFrameTurnLayout(settings);
      expect(layout.noRoom).toBe(true);
      expect(layout.buttons).toEqual([]);
      expect(mcpShapeSummary(frameShape(settings)).settings?.pictureFrameTurnButtonsNoRoom).toBe(true);
    }
    expect(mcpShapeSummary(frameShape({ turnButtons: "one" })).settings?.pictureFrameTurnButtons).toBe(4);
  });

  it("prints the buttons in place: bodies of their own in their pockets, on the bed, clear of the frame", () => {
    const plain = frameBody({});
    const body = frameBody({ turnButtons: "one" });
    expect(body.status()).toBe("NoError");
    const { frame, buttons } = parts(body);
    expect(buttons).toHaveLength(4);
    // The frame keeps its size; the buttons lie on the bed (y = 0) with their top at the bar's height.
    const a = plain.boundingBox(), b = body.boundingBox();
    for (let axis = 0; axis < 3; axis += 1) {
      expect(b.min[axis]).toBeCloseTo(a.min[axis], 3);
      expect(b.max[axis]).toBeCloseTo(a.max[axis], 3);
    }
    for (const button of buttons) expect(button.boundingBox().min[1]).toBeCloseTo(0, 4);
    // The pockets do not go through the face.
    expect(frame.genus()).toBe(plain.genus());
    for (const piece of [plain, body, frame, ...buttons]) piece.delete();
  });

  it("lets each button turn a quarter turn over the backing without running into the frame", () => {
    const settings: PictureFrameSettings = { turnButtons: "one" };
    const layout = pictureFrameTurnLayout(settings);
    const body = frameBody(settings);
    const { frame, buttons } = parts(body);
    for (const button of buttons) {
      const box = button.boundingBox();
      // The pin is the middle of the head, the button's highest part.
      const top = button.trimByPlane([0, -1, 0], -(layout.heights.headTop - 0.2));
      const head = top.boundingBox();
      const pin: [number, number] = [(head.min[0] + head.max[0]) / 2, (head.min[2] + head.max[2]) / 2];
      for (const angle of [90, -90]) {
        const turned = button.translate([-pin[0], 0, -pin[1]]).rotate([0, angle, 0]).translate([pin[0], 0, pin[1]]);
        const clash = turned.intersect(frame).volume();
        // The bump rides into the next groove; nothing else touches.
        expect(clash, `${angle}`).toBeLessThan(0.01);
        turned.delete();
      }
      // Turned 45 degrees, the bump rides on the ceiling: a little interference, which is the detent.
      const half = button.translate([-pin[0], 0, -pin[1]]).rotate([0, 45, 0]).translate([pin[0], 0, pin[1]]);
      expect(half.intersect(frame).volume()).toBeGreaterThan(0);
      half.delete();
      top.delete();
      expect(box.max[1]).toBeCloseTo(layout.heights.headTop, 3);
    }
    for (const piece of [body, frame, ...buttons]) piece.delete();
  });

  it("is refused by Hollow, as frames with hangers are", () => {
    const part = { hole: false, enclosure: { kind: "pictureFrame", fields: { settings: { turnButtons: "one" }, width: 1, height: 1, depth: 1 } } } as unknown as CadModifierMeshPart;
    expect(pulleyShellPlanOf([part])?.kind).toBe("refuse");
  });
});
