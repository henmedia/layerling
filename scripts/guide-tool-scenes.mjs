// The pictures of the help cards (Discussion #3140): what a tool of the ribbon makes of a design, before and after with an
// arrow between them. They hold no words, so every language shows the ones in images/en. The names are those of
// toolPictureName in build-guide.mjs; a tool without a scene here has a card without a picture.
import { toolPictureName } from "./build-guide.mjs";
import { diagramScenes, guideDiagramScenes } from "./guide-tool-diagrams.mjs";

const BLUE = "#3f8fd2";
const ORANGE = "#e0793a";
const GREEN = "#5aa469";

/** The picture's size: twice the room it has on the card. */
const WIDTH = 592;
const HEIGHT = 270;

async function make(ctx, kind, params) {
  const { hole, ...rest } = params;
  const created = await ctx.mcp("create_shape", { kind, x: 0, z: 0, color: BLUE, ...rest, name: kind });
  const id = created.object?.id ?? created.id;
  if (hole) await ctx.mcp("update_object", { id, hole: true });
  return id;
}

/** The bodies alone, on nothing, from where the camera stands; `plate` keeps the build plates under them. */
async function look(ctx, plate = false) {
  await ctx.mcp("select_objects", { ids: [] });
  await ctx.wait(700);
  return (await ctx.mcp("capture_image", { face: "current", plate, transparent: true })).dataUrl;
}

/** Both views in one picture, cut to what either of them shows, so the bodies keep their size and place from one to the other; `apart`: each cut for itself. */
function compose(ctx, before, after, apart) {
  return ctx.evaluate(`(async () => {
    const load = (url) => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error("no picture")); image.src = url; });
    const views = await Promise.all([load(${JSON.stringify(before)}), load(${JSON.stringify(after)})]);
    const empty = () => ({ left: Infinity, top: Infinity, right: 0, bottom: 0 });
    const shared = empty();
    const boxes = views.map((view) => {
      const box = ${apart} ? empty() : shared;
      const canvas = document.createElement("canvas");
      canvas.width = view.width; canvas.height = view.height;
      const context = canvas.getContext("2d");
      context.drawImage(view, 0, 0);
      const { data } = context.getImageData(0, 0, view.width, view.height);
      for (let y = 0; y < view.height; y += 1) for (let x = 0; x < view.width; x += 1) {
        if (data[(y * view.width + x) * 4 + 3] < 24) continue;
        box.left = Math.min(box.left, x); box.right = Math.max(box.right, x + 1);
        box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y + 1);
      }
      return box;
    });
    if (boxes.some((box) => !(box.right > box.left))) throw new Error("an empty picture");
    const canvas = document.createElement("canvas");
    canvas.width = ${WIDTH}; canvas.height = ${HEIGHT};
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.fillStyle = "#f6f1e7";
    context.fillRect(0, 0, ${WIDTH}, ${HEIGHT});
    const gap = 56, margin = 14, room = (${WIDTH} - gap) / 2 - margin;
    // One scale for both, so a body is as large on the right as it was on the left.
    const scale = Math.min(...boxes.map((box) => Math.min(room / (box.right - box.left), (${HEIGHT} - 2 * margin) / (box.bottom - box.top))));
    views.forEach((view, index) => {
      const box = boxes[index];
      const wide = box.right - box.left, high = box.bottom - box.top;
      const middle = index === 0 ? margin + room / 2 : ${WIDTH} - margin - room / 2;
      context.drawImage(view, box.left, box.top, wide, high, middle - (wide * scale) / 2, (${HEIGHT} - high * scale) / 2, wide * scale, high * scale);
    });
    const x = ${WIDTH / 2}, y = ${HEIGHT / 2};
    context.fillStyle = "#cc7011";
    context.beginPath();
    context.moveTo(x - 20, y - 6); context.lineTo(x, y - 6); context.lineTo(x, y - 17); context.lineTo(x + 20, y);
    context.lineTo(x, y + 17); context.lineTo(x, y + 6); context.lineTo(x - 20, y + 6); context.closePath(); context.fill();
    return canvas.toDataURL("image/webp", 0.86);
  })()`);
}

/**
 * A scene: `before` builds the parts and may hand something on, `after` uses the tool. `face` turns the camera, `spread`
 * is a body as large as both views need (`frame` mm), which the camera is framed on and which goes before the first picture;
 * `apart` cuts each view to its own bodies, where the tool puts its result somewhere else; `plate` shows the build plates,
 * and the next scene gets a fresh editor, without the plates added here.
 */
function toolScene(id, before, after, { face = "front-right-top", frame = 70, apart = false, plate = false } = {}) {
  return [toolPictureName(id), async (ctx) => {
    if (ctx.language !== "en") return;
    // One editor for all of them: loading it takes longer than a picture. A scene that failed leaves it to a fresh one.
    if (!ctx.toolEditorOpen) await ctx.goto("/?editor=1");
    ctx.toolEditorOpen = false;
    await ctx.clearScene();
    const spread = await make(ctx, "box", { width: frame, depth: frame, height: frame * 0.6 });
    await ctx.mcp("capture_image", { face });
    await ctx.mcp("select_objects", { ids: [spread] });
    await ctx.wait(400);
    await ctx.click(ctx.t("camera.focusSelection"));
    await ctx.wait(1200);
    await ctx.mcp("delete_objects", { ids: [spread] });
    const parts = await before(ctx);
    const first = await look(ctx, plate);
    await after(ctx, parts);
    await ctx.wait(1200);
    ctx.save(toolPictureName(id), await compose(ctx, first, await look(ctx, plate), apart));
    ctx.toolEditorOpen = !plate;
  }];
}

const all = async (ctx) => (await ctx.mcp("get_scene")).shapes.map((shape) => shape.id);

export const toolScenes = Object.fromEntries([
  // Three plates, the middle one hidden with its bodies.
  toolScene("view-plate-hide",
    async (ctx) => {
      await ctx.mcp("build_plates", { action: "add" });
      const { plates } = await ctx.mcp("build_plates", { action: "add" });
      const on = (index, kind, x, z, width, height, color) => make(ctx, kind, { width, depth: width, height, x: plates[index].centerX + x, z: plates[index].centerZ + z, color });
      await on(0, "box", -45, -20, 60, 45, "#2f7fc1");
      await on(0, "cylinder", 45, 30, 50, 70, "#2f7fc1");
      await on(1, "box", -35, 0, 80, 80, "#d9822b");
      await on(1, "box", 55, 10, 55, 60, "#d9822b");
      await on(2, "cylinder", -40, 20, 70, 40, "#3f9d5a");
      await on(2, "box", 50, -20, 55, 55, "#3f9d5a");
      await ctx.mcp("build_plates", { action: "show" });
      await ctx.wait(1200);
    },
    (ctx) => ctx.mcp("build_plates", { action: "hide", plate: 2 }),
    { plate: true }),
  toolScene("group",
    async (ctx) => [await make(ctx, "box", { width: 50, depth: 40, height: 20 }), await make(ctx, "cylinder", { width: 22, depth: 22, height: 34, color: ORANGE, hole: true })],
    (ctx, ids) => ctx.mcp("group_objects", { ids })),
  toolScene("intersect",
    async (ctx) => [await make(ctx, "box", { x: -6, width: 36, depth: 36, height: 26 }), await make(ctx, "sphere", { x: 10, width: 40, depth: 40, height: 40, color: ORANGE })],
    (ctx, ids) => ctx.mcp("intersect_objects", { ids })),
  toolScene("cutOut",
    async (ctx) => ({ host: await make(ctx, "box", { width: 50, depth: 40, height: 20 }), part: await make(ctx, "gear", { width: 30, depth: 30, height: 14, elevation: 12, color: ORANGE }) }),
    async (ctx, { host, part }) => {
      await ctx.mcp("cut_out", { partId: part, hostId: host });
      await ctx.mcp("update_object", { id: part, elevation: 34 });
    }),
  toolScene("punch",
    async (ctx) => ({ punch: await make(ctx, "star", { width: 28, depth: 28, height: 10, elevation: 30, color: ORANGE }), target: await make(ctx, "box", { width: 54, depth: 44, height: 12 }) }),
    (ctx, { punch, target }) => ctx.mcp("punch", { punchId: punch, targetId: target })),
  toolScene("hull",
    async (ctx) => Promise.all([[-20, -14], [20, -14], [-20, 14], [20, 14]].map(([x, z]) => make(ctx, "cylinder", { x, z, width: 12, depth: 12, height: 18 }))),
    (ctx, ids) => ctx.mcp("hull_objects", { ids })),
  toolScene("blend",
    async (ctx) => [await make(ctx, "box", { width: 50, depth: 40, height: 7 }), await make(ctx, "cylinder", { width: 13, depth: 13, height: 32, color: GREEN }), await make(ctx, "sphere", { width: 24, depth: 24, height: 24, elevation: 26, color: ORANGE })],
    (ctx, ids) => ctx.mcp("blend_objects", { ids, radius: 10 })),
  toolScene("adapter",
    async (ctx) => [await make(ctx, "cylinder", { width: 40, depth: 40, height: 10 }), await make(ctx, "cylinder", { width: 18, depth: 18, height: 12, elevation: 34, color: ORANGE })],
    (ctx, ids) => ctx.mcp("make_adapter", { ids })),
  toolScene("array",
    (ctx) => make(ctx, "cylinder", { x: 24, width: 9, depth: 9, height: 14, color: ORANGE }),
    (ctx, id) => ctx.mcp("array_objects", { ids: [id], mode: "circle", count: 8, angle: 360, centerX: 0, centerY: 0 })),
  toolScene("holePattern",
    (ctx) => make(ctx, "box", { width: 56, depth: 44, height: 8 }),
    (ctx, id) => ctx.mcp("perforate_face", { targetId: id, targetFace: "top", form: "hexagon", size: 7, spacing: 9, arrangement: "staggered", margin: 4 })),
  toolScene("faceTool",
    (ctx) => make(ctx, "box", { width: 50, depth: 40, height: 18 }),
    (ctx, id) => ctx.mcp("push_face", { targetId: id, targetFace: "top", direction: "in", inset: 6, depth: 9 })),
  toolScene("split",
    (ctx) => make(ctx, "cylinder", { width: 30, depth: 30, height: 40 }),
    async (ctx, id) => {
      await ctx.mcp("split_objects", { ids: [id], axis: "z", position: 20, connectors: "none" });
      const parts = (await ctx.mcp("get_scene")).shapes;
      const upper = parts.reduce((best, part) => ((part.elevation ?? 0) > (best.elevation ?? 0) ? part : best));
      await ctx.mcp("update_object", { id: upper.id, elevation: (upper.elevation ?? 20) + 12, color: ORANGE });
    }),
  toolScene("flexi",
    (ctx) => make(ctx, "box", { width: 78, depth: 20, height: 10, color: GREEN }),
    (ctx, id) => ctx.mcp("flexi_joints", { ids: [id] }), { frame: 78 }),
  toolScene("jigsaw",
    (ctx) => make(ctx, "heart", { width: 60, depth: 60, height: 5, rotation: 180, color: ORANGE }),
    (ctx, id) => ctx.mcp("jigsaw_puzzle", { ids: [id], columns: 3, rows: 3, spread: 3 }), { face: "top", frame: 86 }),
  toolScene("supportRib",
    async (ctx) => {
      const id = await make(ctx, "box", { width: 40, depth: 50, height: 5, rotationZ: 45 });
      await ctx.mcp("update_object", { id, elevation: (45 * Math.SQRT1_2 - 5) / 2 });
      return id;
    },
    async (ctx, id) => {
      await ctx.mcp("support_rib", { targetId: id, targetFace: "bottom" });
      for (const other of await all(ctx)) if (other !== id) await ctx.mcp("update_object", { id: other, color: ORANGE });
    }, { face: "front" }),
  toolScene("stencilBridges",
    async (ctx) => [await make(ctx, "box", { width: 78, depth: 36, height: 2 }), await make(ctx, "text", { height: 6, text: "BOA", color: ORANGE, hole: true })],
    (ctx, ids) => ctx.mcp("stencil_bridges", { ids }), { face: "top", frame: 80 }),
  toolScene("cookieCutter",
    (ctx) => make(ctx, "star", { width: 50, depth: 50, height: 6, color: ORANGE }),
    (ctx, id) => ctx.mcp("cookie_cutter", { ids: [id] })),
  toolScene("mold",
    (ctx) => make(ctx, "sphere", { width: 30, depth: 30, height: 30, color: ORANGE }),
    async (ctx, id) => {
      await ctx.mcp("make_mold", { ids: [id], kind: "twoPart" });
      await ctx.mcp("delete_objects", { ids: [id] });
    }, { frame: 170, apart: true }),
  toolScene("chamfer",
    (ctx) => make(ctx, "box", { width: 46, depth: 40, height: 24 }),
    (ctx, id) => ctx.mcp("apply_edge_treatment", { id, kind: "chamfer", edgeIds: "top", amount: 6 })),
  toolScene("fillet",
    (ctx) => make(ctx, "box", { width: 46, depth: 40, height: 24 }),
    (ctx, id) => ctx.mcp("apply_edge_treatment", { id, kind: "fillet", edgeIds: "top", amount: 7 })),
  toolScene("hollow",
    (ctx) => make(ctx, "box", { width: 46, depth: 40, height: 26 }),
    (ctx, id) => ctx.mcp("hollow_object", { id, thickness: 3, openings: "top", edges: "round" })),
  toolScene("lid",
    async (ctx) => {
      const box = await make(ctx, "box", { width: 46, depth: 40, height: 22 });
      const hollow = await ctx.mcp("hollow_object", { id: box, thickness: 3, openings: "top" });
      return hollow.object?.id ?? hollow.id ?? box;
    },
    async (ctx, id) => {
      const before = await all(ctx);
      await ctx.mcp("make_lid", { ids: [id] });
      const lid = (await all(ctx)).find((other) => !before.includes(other));
      await ctx.mcp("update_object", { id: lid, x: 0, z: 0, elevation: 32, color: ORANGE });
    }),
  toolScene("offset",
    (ctx) => make(ctx, "star", { width: 34, depth: 34, height: 12, color: ORANGE }),
    (ctx, id) => ctx.mcp("offset_object", { id, distance: 5, edges: "round" })),
  toolScene("surfaceTexture",
    (ctx) => make(ctx, "cylinder", { width: 36, depth: 36, height: 36 }),
    (ctx, id) => ctx.mcp("texture_surface", { id, pattern: "knurl" })),
  toolScene("paint",
    (ctx) => make(ctx, "box", { width: 44, depth: 36, height: 26 }),
    (ctx, id) => ctx.mcp("paint_object", { id, strokes: [{ mode: "fill", color: ORANGE, point: [0, 26, 0] }, { mode: "circle", color: "#f2c230", point: [0, 13, 18], diameter: 16 }] })),
  toolScene("align",
    async (ctx) => [await make(ctx, "box", { width: 44, depth: 40, height: 10 }), await make(ctx, "cylinder", { x: 16, z: 12, width: 18, depth: 18, height: 14, elevation: 10, color: ORANGE })],
    async (ctx, ids) => { for (const axis of ["x", "z"]) await ctx.mcp("align_objects", { ids, anchorId: ids[0], axis, target: "center" }); }),
  toolScene("drop",
    async (ctx) => [await make(ctx, "box", { width: 56, depth: 46, height: 2, color: "#c9c2b4" }), await make(ctx, "cylinder", { width: 24, depth: 24, height: 16, elevation: 26, color: ORANGE })],
    (ctx, ids) => ctx.mcp("update_object", { id: ids[1], elevation: 2 })),
  toolScene("layFlat",
    async (ctx) => {
      await make(ctx, "box", { width: 62, depth: 50, height: 1, elevation: -1, color: "#c9c2b4" });
      return make(ctx, "wedge", { width: 40, depth: 28, height: 24, elevation: 14, color: ORANGE, rotationZ: 35 });
    },
    (ctx, id) => ctx.mcp("lay_flat", { ids: [id], face: "bottom" })),
  toolScene("mateFaces",
    async (ctx) => ({ still: await make(ctx, "box", { x: -16, width: 24, depth: 30, height: 28 }), moving: await make(ctx, "box", { x: 26, width: 18, depth: 22, height: 14, rotation: 35, color: ORANGE }) }),
    (ctx, { still, moving }) => ctx.mcp("mate_faces", { id: moving, face: "left", targetId: still, targetFace: "right" })),
  toolScene("mirror",
    (ctx) => make(ctx, "wedge", { x: -24, width: 26, depth: 24, height: 26, color: BLUE }),
    async (ctx) => { await make(ctx, "wedge", { x: 24, width: 26, depth: 24, height: 26, rotation: 180, color: ORANGE }); }, { face: "front-top", frame: 96 }),
  toolScene("ruin",
    async (ctx) => {
      const wall = await make(ctx, "box", { width: 52, depth: 14, height: 34, color: "#b94e2a" });
      const textured = await ctx.mcp("texture_surface", { id: wall, pattern: "bricks", patternPart: true, brickLoose: true, color: "#b94e2a" });
      const houseId = textured.object?.id ?? textured.id ?? wall;
      const cover = await make(ctx, "box", { x: 18, z: 0, width: 26, depth: 24, height: 26, elevation: 14, color: BLUE, hole: true });
      return { houseId, cover };
    },
    async (ctx, { houseId, cover }) => {
      await ctx.mcp("break_bricks", { id: houseId, shapeId: cover, ragged: 0.6, seed: 42 });
      await ctx.mcp("delete_objects", { ids: [cover] });
    }, { frame: 74 }),
  toolScene("loftSketches",
    async (ctx) => [
      await make(ctx, "box", { width: 42, depth: 42, height: 2, elevation: 0, color: BLUE }),
      await make(ctx, "cylinder", { width: 24, depth: 24, height: 2, elevation: 32, color: ORANGE }),
    ],
    async (ctx, ids) => {
      await ctx.mcp("delete_objects", { ids });
      await make(ctx, "loft", {
        width: 42, depth: 42, height: 34, color: BLUE,
        loftBottomOutline: "rectangle", loftBottomWidth: 42, loftBottomDepth: 42,
        loftTopOutline: "circle", loftTopWidth: 24, loftTopDepth: 24,
      });
    }, { frame: 72 }),
  toolScene("moulding",
    (ctx) => make(ctx, "box", { width: 46, depth: 40, height: 24 }),
    async (ctx, id) => {
      const before = await all(ctx);
      await ctx.mcp("add_moulding", { id, edgeIds: "top", profile: "ogee", width: 6, height: 6 });
      for (const other of await all(ctx)) if (!before.includes(other)) await ctx.mcp("update_object", { id: other, color: ORANGE });
    }),
  toolScene("cableChannel",
    (ctx) => make(ctx, "box", { width: 48, depth: 36, height: 26 }),
    (ctx, id) => ctx.mcp("make_cable_channel", { id, entry: { x: 0, y: 26, z: 0 }, exit: { x: 24, y: 12, z: 0 }, diameter: 10 })),
  toolScene("deleteFace",
    async (ctx) => {
      const box = await make(ctx, "box", { width: 46, depth: 40, height: 24 });
      const chamfered = await ctx.mcp("apply_edge_treatment", { id: box, kind: "chamfer", edgeIds: "top", amount: 9 });
      return chamfered.object?.id ?? chamfered.id ?? box;
    },
    async (ctx, id) => {
      const faces = (await ctx.mcp("list_faces", { id })).faces ?? [];
      const slanted = faces.filter((f) => f.normal && Math.abs(f.normal[1]) > 0.2 && Math.abs(f.normal[1]) < 0.95).map((f) => f.id);
      if (slanted.length) await ctx.mcp("delete_faces", { id, faceIds: slanted });
    }),
  toolScene("makeExact",
    (ctx) => make(ctx, "cylinder", { width: 38, depth: 38, height: 34, sides: 10, color: ORANGE }),
    async (ctx, id) => {
      await ctx.mcp("delete_objects", { ids: [id] });
      await make(ctx, "cylinder", { width: 38, depth: 38, height: 34, sides: 64, color: ORANGE });
    }, { frame: 64 }),
  toolScene("buildPlates",
    async (ctx) => [
      await make(ctx, "box", { width: 64, depth: 54, height: 2, color: "#c9c2b4" }),
      await make(ctx, "box", { x: -14, z: -6, width: 22, depth: 22, height: 18, elevation: 2, color: BLUE }),
      await make(ctx, "cylinder", { x: 14, z: 8, width: 22, depth: 22, height: 22, elevation: 2, color: ORANGE }),
    ],
    async (ctx, ids) => {
      await ctx.mcp("delete_objects", { ids });
      await make(ctx, "box", { x: -38, width: 60, depth: 54, height: 2, color: "#c9c2b4" });
      await make(ctx, "box", { x: 38, width: 60, depth: 54, height: 2, color: "#c9c2b4" });
      await make(ctx, "box", { x: -38, width: 24, depth: 24, height: 18, elevation: 2, color: BLUE });
      await make(ctx, "cylinder", { x: 38, width: 24, depth: 24, height: 22, elevation: 2, color: ORANGE });
    }, { frame: 136, apart: true }),

  // Shape library help cards (stage 2): before/after scenes where a second state says more than the tile alone.
  toolScene("shape-box",
    (ctx) => make(ctx, "box", { width: 42, depth: 36, height: 28 }),
    (ctx, id) => ctx.mcp("update_object", { id, boxFrame: true, color: ORANGE })),
  toolScene("shape-cylinder",
    (ctx) => make(ctx, "cylinder", { width: 38, depth: 38, height: 28 }),
    (ctx, id) => ctx.mcp("update_object", { id, cylinderAngle: 240, color: ORANGE })),
  toolScene("shape-shapedCylinder",
    (ctx) => make(ctx, "shapedCylinder", { width: 40, depth: 40, height: 22 }),
    (ctx, id) => ctx.mcp("update_object", { id, shapedTop: 9, shapedBottom: -6, shapedWall: 6, color: ORANGE })),
  toolScene("shape-slot",
    (ctx) => make(ctx, "slot", { width: 52, depth: 24, height: 14 }),
    (ctx, id) => ctx.mcp("update_object", { id, slotEndRatio: 0.45, color: ORANGE })),
  toolScene("shape-sector",
    (ctx) => make(ctx, "sector", { width: 44, depth: 44, height: 10, sectorAngle: 210 }),
    (ctx, id) => ctx.mcp("update_object", { id, sectorAngle: 240, sectorInnerDiameter: 22, sectorEndRadius: 4, color: ORANGE })),
  toolScene("shape-egg",
    (ctx) => make(ctx, "egg", { width: 30, depth: 30, height: 42 }),
    (ctx, id) => ctx.mcp("update_object", { id, eggParts: "screw", color: ORANGE }), { frame: 82, apart: true }),
  toolScene("shape-arrow",
    (ctx) => make(ctx, "arrow", { width: 46, depth: 22, height: 8 }),
    (ctx, id) => ctx.mcp("update_object", { id, arrowStyle: "curved", arrowDouble: true, arrowAngle: 210, color: ORANGE }), { face: "front-right-top", frame: 64 }),
  toolScene("shape-loft",
    (ctx) => make(ctx, "loft", { width: 40, depth: 40, height: 34, loftBottomOutline: "rectangle", loftBottomWidth: 40, loftBottomDepth: 40, loftTopOutline: "circle", loftTopWidth: 22, loftTopDepth: 22 }),
    (ctx, id) => ctx.mcp("update_object", { id, loftWall: 3, loftSmooth: 100, color: ORANGE })),
  toolScene("shape-bentTube",
    (ctx) => make(ctx, "bentTube", { width: 44, depth: 44, height: 22 }),
    (ctx, id) => ctx.mcp("update_object", { id, bentTubeProfile: "uChannel", color: ORANGE }), { frame: 76, apart: true }),
  toolScene("shape-counterbore",
    async (ctx) => {
      const plate = await make(ctx, "box", { width: 34, depth: 26, height: 16, color: BLUE });
      const cutter = await make(ctx, "counterbore", { screwHoleSize: "M10", height: 16, elevation: 18, color: ORANGE, hole: false });
      await ctx.mcp("update_object", { id: cutter, hole: false });
      return { plate, cutter };
    },
    async (ctx, { plate, cutter }) => {
      await ctx.mcp("update_object", { id: cutter, elevation: 0, hole: true });
      const cut = await make(ctx, "box", { z: 14, width: 48, depth: 28, height: 24, elevation: -4, hole: true });
      await ctx.mcp("group_objects", { ids: [plate, cutter, cut] });
    }, { frame: 56, apart: true }),
  toolScene("shape-countersink",
    async (ctx) => {
      const plate = await make(ctx, "box", { width: 34, depth: 26, height: 16, color: BLUE });
      const cutter = await make(ctx, "countersink", { screwHoleSize: "M12", height: 16, elevation: 18, color: ORANGE, hole: false });
      await ctx.mcp("update_object", { id: cutter, hole: false });
      return { plate, cutter };
    },
    async (ctx, { plate, cutter }) => {
      await ctx.mcp("update_object", { id: cutter, elevation: 0, hole: true });
      const cut = await make(ctx, "box", { z: 14, width: 48, depth: 28, height: 24, elevation: -4, hole: true });
      await ctx.mcp("group_objects", { ids: [plate, cutter, cut] });
    }, { frame: 56, apart: true }),
  toolScene("shape-thread",
    (ctx) => make(ctx, "thread", { threadRole: "screw", threadDiameter: 16, threadPitch: 2, height: 30 }),
    async (ctx, id) => {
      await ctx.mcp("update_object", { id, x: -16 });
      await make(ctx, "thread", { x: 16, threadRole: "nut", threadDiameter: 16, threadPitch: 2, color: ORANGE });
    }, { frame: 68, apart: true }),
  toolScene("shape-hinge",
    (ctx) => make(ctx, "hinge", { width: 46, depth: 40, height: 10, hingeAngle: 0 }),
    (ctx, id) => ctx.mcp("update_object", { id, hingeAngle: 120, color: ORANGE }), { frame: 64 }),
  toolScene("shape-spring",
    (ctx) => make(ctx, "spring", { width: 28, depth: 28, height: 36 }),
    (ctx, id) => ctx.mcp("update_object", { id, springForm: "flat", width: 52, depth: 24, height: 8, color: ORANGE }), { frame: 68, apart: true }),
  toolScene("shape-gear",
    (ctx) => make(ctx, "gear", { teeth: 16, height: 10 }),
    async (ctx, id) => {
      await ctx.mcp("update_object", { id, x: -16 });
      await make(ctx, "gear", { x: 16, teeth: 16, height: 10, rotation: 11.25, color: ORANGE });
    }, { frame: 76, apart: true }),
  toolScene("shape-text",
    (ctx) => make(ctx, "text", { text: "ABC", height: 6 }),
    (ctx, id) => ctx.mcp("update_object", { id, text: "ABC", textCurved: true, textRadius: 24, color: ORANGE }), { face: "front-right-top", frame: 72, apart: true }),
  toolScene("shape-pipeClamp",
    (ctx) => make(ctx, "pipeClamp", { pipeClampDiameter: 22, pipeClampParts: "onePiece" }),
    (ctx, id) => ctx.mcp("update_object", { id, pipeClampParts: "twoHalves", pipeClampDiameter2: 16, color: ORANGE }), { frame: 84, apart: true }),
  toolScene("shape-profileBar",
    (ctx) => make(ctx, "profileBar", { width: 22, depth: 52, height: 22, profileBarType: "i" }),
    (ctx, id) => ctx.mcp("update_object", { id, profileBarType: "slotted", color: ORANGE }), { frame: 68, apart: true }),
  toolScene("shape-patties",
    (ctx) => make(ctx, "box", { width: 56, depth: 56, height: 3, color: BLUE }),
    async (ctx, id) => {
      await ctx.mcp("delete_objects", { ids: [id] });
      await make(ctx, "patties", {
        width: 56, depth: 56, height: 3, color: ORANGE,
        patties: { pattern: "warp", mode: "stencil", count: 5, gap: 2.0, bulge: 45, frame: 3.5 },
      });
    }, { face: "front-right-top", frame: 68 }),
  toolScene("shape-threadInsert",
    async (ctx) => {
      const plate = await make(ctx, "box", { width: 32, depth: 24, height: 18, color: BLUE });
      const insert = await make(ctx, "knurl", { width: 10, depth: 10, height: 11, elevation: 22, knurlPattern: "diamond", knurlCount: 16, knurlDepth: 0.7, color: ORANGE });
      return { plate, insert };
    },
    async (ctx, { plate, insert }) => {
      await ctx.mcp("delete_objects", { ids: [insert] });
      const res = await ctx.mcp("thread_insert", { targetId: plate, targetFace: "top", size: "M8" });
      const host = res.object?.id ?? res.id ?? (await all(ctx))[0];
      const cut = await make(ctx, "box", { z: 14, width: 48, depth: 28, height: 26, elevation: -4, hole: true });
      await ctx.mcp("group_objects", { ids: [host, cut] });
    }, { frame: 56, apart: true }),
  // The jig comes out as it prints, on its top; here it is turned over and held above the part it was made for.
  toolScene("shape-drillJig",
    async (ctx) => {
      const ids = [await make(ctx, "box", { width: 64, depth: 36, height: 14, color: BLUE })];
      for (const x of [-20, 0, 20]) ids.push(await make(ctx, "cylinder", { x, width: 5, depth: 5, height: 20, elevation: -3, hole: true }));
      return (await ctx.mcp("group_objects", { ids })).object.id;
    },
    async (ctx, id) => {
      const { object, size } = await ctx.mcp("drilling_jig", { targetId: id, holes: true, size: "M5", corner: "bottomRight" });
      await ctx.mcp("update_object", { id: object.id, rotationX: 180, x: 32 + 5 - size.width / 2, z: 18 + 5 - size.depth / 2, elevation: 18, color: ORANGE });
    }, { frame: 80 }),
  toolScene("shape-screwBoss",
    (ctx) => make(ctx, "screwBoss", { screwBossFastener: "insert", screwBossSize: "M5", screwBossDiameter: 12, height: 22, screwBossGussets: 0, color: BLUE }),
    (ctx, id) => ctx.mcp("update_object", { id, screwBossGussets: 4, width: 28, depth: 28, screwBossGussetHeight: 17, screwBossGussetThickness: 2.2, color: ORANGE }), { frame: 48, apart: true }),
  toolScene("shape-rib",
    async (ctx) => {
      const floor = await make(ctx, "box", { x: 0, z: 0, width: 46, depth: 46, height: 5, elevation: 0, color: BLUE });
      const wall = await make(ctx, "box", { x: -20.5, z: 0, width: 5, depth: 46, height: 30, elevation: 5, color: BLUE });
      const res = await ctx.mcp("group_objects", { ids: [floor, wall] });
      return res.object?.id ?? res.id ?? (await all(ctx))[0];
    },
    async (ctx) => {
      for (const z of [-12, 12]) {
        await make(ctx, "rib", {
          x: -7, z, elevation: 5,
          width: 22, depth: 4, height: 24,
          ribStyle: "gusset", ribFoot: false, color: ORANGE,
        });
      }
    }, { face: "front-right-top", frame: 66 }),
  toolScene("shape-foldingHandle",
    async (ctx) => {
      const base = await make(ctx, "box", { x: 0, z: 0, width: 78, depth: 46, height: 10, elevation: 0, color: BLUE });
      const res = await ctx.mcp("create_folding_handle", { mount: "external", span: 40, reach: 28, grip: 9, armWidth: 7, thickness: 7, pin: 3.5, play: 0.3 });
      const handleId = res.object?.id ?? res.id;
      await ctx.mcp("update_object", { id: handleId, elevation: 10 });
      await ctx.mcp("ungroup_objects", { ids: [handleId] });
      const shapes = (await ctx.mcp("get_scene")).shapes.filter((s) => s.id !== base);
      const handleNames = new Set(["Eye", "Arm", "Bar"]);
      for (const part of shapes) {
        await ctx.mcp("update_object", { id: part.id, color: handleNames.has(part.name) ? ORANGE : BLUE });
      }
      return { base };
    },
    async (ctx, { base }) => {
      const shapes = (await ctx.mcp("get_scene")).shapes.filter((s) => s.id !== base);
      const eye = shapes.find((s) => s.name === "Eye");
      const arms = shapes.filter((s) => s.name === "Arm");
      const bar = shapes.find((s) => s.name === "Bar");
      if (!eye || !arms.length || !bar) throw new Error("folding handle parts not found");
      const pinZ = eye.position.z;
      const pinY = arms[0].position.elevation + arms[0].dimensions.height / 2;
      for (const part of [...arms, bar]) {
        const minDz = part.position.z - part.dimensions.depth / 2 - pinZ;
        await ctx.mcp("update_object", {
          id: part.id,
          z: pinZ,
          elevation: pinY + minDz,
          depth: part.dimensions.height,
          height: part.dimensions.depth,
        });
      }
    }, { face: "front-right-top", frame: 86 }),
]);

function settingScene(id, before, after, opts) {
  const [, fn] = toolScene(id, before, after, opts);
  const name = `setting-${id}`;
  return [name, async (ctx) => {
    if (ctx.language !== "en") return;
    const origSave = ctx.save;
    ctx.save = (_old, dataUrl) => origSave(name, dataUrl);
    try {
      await fn(ctx);
    } finally {
      ctx.save = origSave;
    }
  }];
}

export const settingScenes = Object.fromEntries([
  settingScene("corner-fillet",
    (ctx) => make(ctx, "roundedBox", { width: 42, depth: 36, height: 24, cornerFillet: 0, topBottomFillet: 0 }),
    (ctx, id) => ctx.mcp("update_object", { id, cornerFillet: 10, color: ORANGE }), { frame: 64 }),
  settingScene("top-bottom-fillet",
    (ctx) => make(ctx, "roundedBox", { width: 42, depth: 36, height: 24, cornerFillet: 4, topBottomFillet: 0 }),
    (ctx, id) => ctx.mcp("update_object", { id, topBottomFillet: 6, color: ORANGE }), { frame: 64 }),
  settingScene("box-frame",
    (ctx) => make(ctx, "box", { width: 42, depth: 42, height: 32 }),
    (ctx, id) => ctx.mcp("update_object", { id, boxFrame: true, boxFrameX: 28, boxFrameY: 28, boxFrameZ: 20, color: ORANGE }), { frame: 66 }),
  settingScene("cylinder-angle",
    (ctx) => make(ctx, "cylinder", { width: 40, depth: 40, height: 24, cylinderAngle: 360 }),
    (ctx, id) => ctx.mcp("update_object", { id, cylinderAngle: 240, color: ORANGE }), { frame: 64 }),
  settingScene("sides",
    (ctx) => make(ctx, "cylinder", { width: 40, depth: 40, height: 24, sides: 8 }),
    (ctx, id) => ctx.mcp("update_object", { id, sides: 48, color: ORANGE }), { frame: 64 }),
  settingScene("top-radius",
    (ctx) => make(ctx, "cone", { width: 40, depth: 40, height: 32, topRadius: 0 }),
    (ctx, id) => ctx.mcp("update_object", { id, topRadius: 12, color: ORANGE }), { frame: 64 }),
  settingScene("bent-tube-bend",
    (ctx) => make(ctx, "bentTube", { bentTubeSize: 12, bentTubeWall: 2.5, bentTubeSegments: [{ length: 42, bendAngle: 0, bendRadius: 16, roll: 0 }] }),
    (ctx, id) => ctx.mcp("update_object", { id, bentTubeSegments: [{ length: 22, bendAngle: 90, bendRadius: 16, roll: 0 }, { length: 20, bendAngle: 0, bendRadius: 16, roll: 0 }], color: ORANGE }), { frame: 74, apart: true }),
  settingScene("wall-thickness",
    (ctx) => make(ctx, "tube", { width: 36, depth: 36, height: 22, bevel: 1.2 }),
    (ctx, id) => ctx.mcp("update_object", { id, bevel: 6, color: ORANGE }), { frame: 60 }),
  settingScene("twist",
    (ctx) => make(ctx, "loft", { width: 34, depth: 34, height: 38, loftBottomOutline: "rectangle", loftBottomWidth: 34, loftBottomDepth: 34, loftTopOutline: "rectangle", loftTopWidth: 34, loftTopDepth: 34, loftTwist: 0 }),
    (ctx, id) => ctx.mcp("update_object", { id, loftTwist: 60, color: ORANGE }), { frame: 68 }),
  settingScene("clearance",
    async (ctx) => {
      const host = await make(ctx, "box", { width: 44, depth: 32, height: 18, color: BLUE });
      const peg = await make(ctx, "cylinder", { width: 18, depth: 18, height: 22, elevation: 0, color: ORANGE });
      return { host, peg };
    },
    async (ctx, { host, peg }) => {
      await ctx.mcp("cut_out", { partId: peg, hostId: host, clearance: 1.8 });
      await ctx.mcp("update_object", { id: peg, elevation: 8 });
    }, { frame: 64 }),
  settingScene("gear-teeth",
    (ctx) => make(ctx, "gear", { teeth: 10, height: 10 }),
    (ctx, id) => ctx.mcp("update_object", { id, teeth: 24, color: ORANGE }), { face: "front-right-top", frame: 68, apart: true }),
  settingScene("gear-helix",
    (ctx) => make(ctx, "gear", { teeth: 18, height: 18, gearType: "spur" }),
    (ctx, id) => ctx.mcp("update_object", { id, gearType: "helical", helixAngle: 30, color: ORANGE }), { frame: 64 }),
  settingScene("hirth-profile",
    (ctx) => make(ctx, "hirth", { width: 42, depth: 42, height: 20, teeth: 8, toothSize: 7 }),
    (ctx, id) => ctx.mcp("update_object", { id, hirthSteepFlank: 90, color: ORANGE }), { face: "front", frame: 60 }),
  settingScene("text-arc",
    (ctx) => make(ctx, "text", { text: "LAYER", height: 6 }),
    (ctx, id) => ctx.mcp("update_object", { id, textCurved: true, textRadius: 24, color: ORANGE }), { face: "front-right-top", frame: 74, apart: true }),
  settingScene("text-silhouette",
    (ctx) => make(ctx, "text", { text: "BOA", height: 8, silhouette: false }),
    (ctx, id) => ctx.mcp("update_object", { id, silhouette: true, color: ORANGE }), { face: "front-right-top", frame: 68 }),
  settingScene("screw-slot",
    async (ctx) => {
      const plate = await make(ctx, "box", { width: 46, depth: 26, height: 16, color: BLUE });
      const cutter = await make(ctx, "counterbore", { screwHoleSize: "M8", height: 16, hole: true });
      const cut = await make(ctx, "box", { z: 14, width: 56, depth: 28, height: 24, elevation: -4, hole: true });
      await ctx.mcp("group_objects", { ids: [plate, cutter, cut] });
      return null;
    },
    async (ctx) => {
      await ctx.clearScene();
      const plate = await make(ctx, "box", { width: 46, depth: 26, height: 16, color: ORANGE });
      const cutter = await make(ctx, "counterbore", { screwHoleSize: "M8", height: 16, hole: true });
      await ctx.mcp("update_object", { id: cutter, screwHoleSlot: true });
      const cut = await make(ctx, "box", { z: 14, width: 56, depth: 28, height: 24, elevation: -4, hole: true });
      await ctx.mcp("group_objects", { ids: [plate, cutter, cut] });
    }, { frame: 60 }),
  settingScene("screw-both-sides",
    async (ctx) => {
      const plate = await make(ctx, "box", { width: 38, depth: 26, height: 16, color: BLUE });
      const cutter = await make(ctx, "countersink", { screwHoleSize: "M12", height: 16, hole: true });
      const cut = await make(ctx, "box", { z: 14, width: 50, depth: 28, height: 24, elevation: -4, hole: true });
      await ctx.mcp("group_objects", { ids: [plate, cutter, cut] });
      return null;
    },
    async (ctx) => {
      await ctx.clearScene();
      const plate = await make(ctx, "box", { width: 38, depth: 26, height: 16, color: ORANGE });
      const cutter = await make(ctx, "doubleCountersink", { screwHoleSize: "M12", height: 16, hole: true });
      const cut = await make(ctx, "box", { z: 14, width: 50, depth: 28, height: 24, elevation: -4, hole: true });
      await ctx.mcp("group_objects", { ids: [plate, cutter, cut] });
    }, { frame: 56 }),
  settingScene("shell-openings",
    async (ctx) => {
      const box = await make(ctx, "box", { width: 44, depth: 36, height: 26 });
      const hollowed = await ctx.mcp("hollow_object", { id: box, thickness: 3, openings: "top" });
      return hollowed.object?.id ?? hollowed.id ?? box;
    },
    async (ctx) => {
      await ctx.clearScene();
      const box = await make(ctx, "box", { width: 44, depth: 36, height: 26, color: ORANGE });
      await ctx.mcp("hollow_object", { id: box, thickness: 3, openings: ["top", "front"] });
    }, { frame: 66 }),
  settingScene("chamfer",
    (ctx) => make(ctx, "box", { width: 44, depth: 38, height: 24 }),
    async (ctx, id) => {
      await ctx.mcp("update_object", { id, color: ORANGE });
      await ctx.mcp("apply_edge_treatment", { id, kind: "chamfer", edgeIds: "top", amount: 6 });
    }, { frame: 64 }),
  settingScene("chamfer-vs-fillet",
    async (ctx) => {
      const box = await make(ctx, "box", { width: 44, depth: 38, height: 24 });
      await ctx.mcp("apply_edge_treatment", { id: box, kind: "chamfer", edgeIds: "top", amount: 6 });
      return null;
    },
    async (ctx) => {
      await ctx.clearScene();
      const box = await make(ctx, "box", { width: 44, depth: 38, height: 24, color: ORANGE });
      await ctx.mcp("apply_edge_treatment", { id: box, kind: "fillet", edgeIds: "top", amount: 6 });
    }, { frame: 64 }),
  settingScene("edge-concave",
    async (ctx) => {
      const box = await make(ctx, "box", { width: 44, depth: 38, height: 24 });
      await ctx.mcp("apply_edge_treatment", { id: box, kind: "fillet", edgeIds: "top", amount: 7 });
      return null;
    },
    async (ctx) => {
      await ctx.clearScene();
      const box = await make(ctx, "box", { width: 44, depth: 38, height: 24, color: ORANGE });
      await ctx.mcp("apply_edge_treatment", { id: box, kind: "fillet", edgeIds: "top", amount: 7, concave: true });
    }, { frame: 64 }),
  settingScene("array-circle",
    (ctx) => make(ctx, "cylinder", { x: 22, width: 12, depth: 12, height: 18 }),
    (ctx, id) => ctx.mcp("array_objects", { ids: [id], mode: "circle", count: 6, angle: 360, centerX: 0, centerY: 0 }), { frame: 76, apart: true }),
  settingScene("slope-angle",
    (ctx) => make(ctx, "box", { width: 42, depth: 34, height: 28 }),
    (ctx, id) => ctx.mcp("update_object", { id, slopeEnd: 8, color: ORANGE }), { frame: 64 }),
  settingScene("torus-hollow",
    (ctx) => make(ctx, "torus", { width: 44, depth: 44, height: 16, torusRingAngle: 210, torusHollow: false, rotation: 160 }),
    (ctx, id) => ctx.mcp("update_object", { id, torusHollow: true, torusWall: 2.2, color: ORANGE }), { frame: 62 }),
  settingScene("knurl-chamfer",
    (ctx) => make(ctx, "knurl", { width: 32, depth: 32, height: 28, knurlChamfer: 0 }),
    (ctx, id) => ctx.mcp("update_object", { id, knurlChamfer: 3.5, color: ORANGE }), { frame: 58 }),
  settingScene("egg-open-wall",
    (ctx) => make(ctx, "egg", { eggParts: "hinge", eggOpenWall: false }),
    (ctx, id) => ctx.mcp("update_object", { id, eggOpenWall: true, eggPointedCeiling: false, color: ORANGE }), { face: "front-top", frame: 76 }),
  settingScene("bell-end",
    (ctx) => make(ctx, "tube", { width: 28, depth: 28, height: 48, bevel: 2.5 }),
    (ctx, id) => ctx.mcp("update_object", { id, bellEnd: "start", bellDepth: 15, bellClearance: 0.2, color: ORANGE }), { frame: 58 }),
  settingScene("curved-branch",
    (ctx) => make(ctx, "pipeFitting", { pipeFittingType: "tee", pipeFittingEndADiameter: 32, pipeFittingEndBDiameter: 32, pipeFittingEndCDiameter: 32, pipeFittingEndALength: 16, pipeFittingEndBLength: 16, pipeFittingEndCLength: 16 }),
    (ctx, id) => ctx.mcp("update_object", { id, pipeFittingCurvedBranch: true, color: ORANGE }), { face: "front-right-top", frame: 108 }),
  // The same socket further from the bend, by a straight pipe.
  settingScene("centre-to-opening",
    (ctx) => make(ctx, "pipeFitting", { pipeFittingType: "elbow", pipeFittingEndADiameter: 32, pipeFittingEndBDiameter: 32, pipeFittingEndALength: 16, pipeFittingEndBLength: 16 }),
    (ctx, id) => ctx.mcp("update_object", { id, pipeFittingEndACentre: 120, color: ORANGE }), { face: "front-right-top", frame: 150 }),
  settingScene("thread-start-angle",
    (ctx) => make(ctx, "thread", { threadRole: "screw", threadHead: "hex", threadDiameter: 18, threadPitch: 4, height: 32, threadStartAngle: 0 }),
    (ctx, id) => ctx.mcp("update_object", { id, threadStartAngle: 180, color: ORANGE }), { face: "front", frame: 58 }),
  settingScene("match-threads",
    async (ctx) => {
      const body = await make(ctx, "thread", { threadRole: "nut", threadHead: "hex", threadDiameter: 18, threadPitch: 4, height: 14, elevation: 12, color: BLUE });
      const screw = await make(ctx, "thread", { threadRole: "screw", threadHead: "hex", threadDiameter: 18, threadPitch: 4, height: 32, elevation: 0, color: ORANGE });
      return { body, screw };
    },
    async (ctx, { body, screw }) => {
      await ctx.mcp("match_threads", { ids: [body, screw] });
    }, { face: "front-right-top", frame: 60 }),
]);

Object.assign(toolScenes, diagramScenes);

/** Before/after scenes for guide features that have no button in TOOL_CARDS. */
export const guideFeatureScenes = Object.fromEntries([
  toolScene("fitTest",
    async (ctx) => {
      const res = await ctx.mcp("printer_play", { makeFitTest: true, pinBase: false });
      const bundleId = res.fitTest?.object?.id ?? res.fitTest?.id ?? (await all(ctx))[0];
      await ctx.mcp("ungroup_objects", { ids: [bundleId] });
      const shapes = (await ctx.mcp("get_scene")).shapes;
      const plate = shapes.reduce((best, s) => ((s.width ?? 0) > (best.width ?? 0) ? s : best));
      const pin = shapes.find((s) => s.id !== plate.id);
      await ctx.mcp("update_object", { id: plate.id, color: BLUE });
      if (pin) await ctx.mcp("update_object", { id: pin.id, color: ORANGE });
      return { plateId: plate.id, pinId: pin?.id, holes: res.fitTest?.holes ?? [] };
    },
    async (ctx, { plateId, pinId, holes }) => {
      if (!pinId) return;
      const plate = (await ctx.mcp("get_scene")).shapes.find((s) => s.id === plateId);
      const mid = holes[3] ?? holes[Math.floor(holes.length / 2)];
      const targetX = typeof mid?.x === "number" ? mid.x : (plate?.x ?? 0);
      const targetZ = typeof mid?.z === "number" ? mid.z : (plate?.z ?? 0);
      await ctx.mcp("update_object", { id: pinId, x: targetX, z: targetZ, elevation: 0 });
    }, { face: "front-right-top", frame: 76 }),
  toolScene("sketchFill",
    async (ctx) => {
      const outer = await make(ctx, "roundedBox", { width: 46, depth: 46, height: 10, cornerFillet: 8, color: BLUE });
      const hole = await make(ctx, "cylinder", { width: 20, depth: 20, height: 18, elevation: -4, hole: true });
      const grouped = await ctx.mcp("group_objects", { ids: [outer, hole] });
      const tmpId = grouped.object?.id ?? grouped.id ?? (await all(ctx))[0];
      const sketch = await ctx.mcp("sketch_from_outline", { ids: [tmpId], height: 10, color: BLUE });
      const sketchId = sketch.object?.id ?? sketch.id;
      await ctx.mcp("delete_objects", { ids: [tmpId] });
      return sketchId;
    },
    (ctx, id) => ctx.mcp("update_object", { id, stroke: { width: 3.5, align: "inside" }, color: ORANGE }), { frame: 64 }),
]);

Object.assign(guideFeatureScenes, guideDiagramScenes);
