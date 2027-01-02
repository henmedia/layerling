// The pictures of the user guide. Each scene builds one situation in the
// running editor and takes its screenshots. `ctx` comes from
// guide-screenshots.mjs: ctx.t(key) is the interface's own wording in the
// current language, ctx.mcp(action, params) drives the editor, ctx.shot(name)
// writes docs/guide/images/<language>/<name>.webp.

import { readFileSync } from "node:fs";

const BLUE = "#3f8fd2";
const ORANGE = "#e0793a";
const GREEN = "#5aa469";

/** Opens the editor on an empty plate. */
async function freshEditor(ctx) {
  await ctx.goto("/?editor=1");
  await ctx.clearScene();
}

/** The status pill fades by itself; waiting keeps it out of the picture. */
async function quiet(ctx, ms = 4500) {
  await ctx.wait(ms);
}

async function create(ctx, params) {
  // Named the way the editor names a shape a person drops in, in the reader's language.
  const name = params.name ?? ctx.t(`shape.${params.kind}`);
  const created = await ctx.mcp("create_shape", { ...params, name });
  return created.object?.id ?? created.id;
}

async function select(ctx, ids) {
  await ctx.mcp("select_objects", { ids });
  await ctx.wait(500);
}

/** Waits until an expression holds in the page, at most half a minute: on a busy machine a fixed wait takes the picture too early. */
async function until(ctx, expression, what) {
  for (let waited = 0; waited < 30000; waited += 500) {
    if (await ctx.evaluate(expression)) return;
    await ctx.wait(500);
  }
  throw new Error(`${what} did not come`);
}

/** Drags an element, such as the title bar of a tool window, by so many pixels. */
async function dragBy(ctx, selector, dx, dy) {
  const at = await ctx.evaluate(`(() => { const box = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return box ? [box.x + box.width / 2, box.y + box.height / 2] : null; })()`);
  if (!at) throw new Error(`Nothing to drag at ${selector}`);
  const send = (type, x, y, buttons) => ctx.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 });
  await ctx.mouse(...at, "move");
  await send("mousePressed", at[0], at[1], 1);
  for (let step = 1; step <= 6; step += 1) await send("mouseMoved", at[0] + (dx * step) / 6, at[1] + (dy * step) / 6, 1);
  await send("mouseReleased", at[0] + dx, at[1] + dy, 0);
  await ctx.wait(500);
}

/**
 * Frames areas of the editor and names them with the interface's own words, for the labelled overview.
 * `top` cuts the frame off above (the ribbon without the title row); `place` puts the name below, left or right of it.
 */
async function labelAreas(ctx, areas) {
  const named = areas.map((area) => ({ ...area, text: ctx.t(area.key) }));
  const missing = await ctx.evaluate(`(() => {
    const areas = ${JSON.stringify(named)};
    const layer = document.createElement("div");
    layer.style.cssText = "position:fixed;inset:0;z-index:100000;pointer-events:none;font:600 13px system-ui,sans-serif";
    document.body.append(layer);
    const missing = [];
    for (const area of areas) {
      const element = document.querySelector(area.selector);
      const box = element?.getBoundingClientRect();
      if (!box || box.width === 0) { missing.push(area.selector); continue; }
      const top = Math.max(box.top, area.top ?? 0);
      const frame = document.createElement("div");
      frame.style.cssText = "position:absolute;border:2px solid #d9480f;border-radius:8px;box-sizing:border-box;"
        + "left:" + (box.left + 1) + "px;top:" + (top + 1) + "px;width:" + (box.width - 2) + "px;height:" + (box.bottom - top - 2) + "px";
      const label = document.createElement("div");
      label.textContent = area.text;
      label.style.cssText = "position:absolute;z-index:1;background:#d9480f;color:#fff;padding:2px 8px;border-radius:6px;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.25)";
      layer.append(frame, label);
      const size = label.getBoundingClientRect();
      const middle = (box.left + box.right) / 2;
      const position = area.place === "right" ? [box.right + 8, (top + box.bottom - size.height) / 2]
        : area.place === "left" ? [box.left - size.width - 8, top + 12]
        : [Math.max(4, Math.min(innerWidth - size.width - 4, area.selector === ".view-cube" || area.selector === ".camera-controls" ? box.left : middle - size.width / 2)), box.bottom + 3];
      label.style.left = position[0] + "px";
      label.style.top = position[1] + "px";
    }
    return missing;
  })()`);
  if (missing.length) throw new Error(`Not on screen: ${missing.join(", ")}`);
}

/** A small, good-looking starting point: a plate with a few bodies, `right` mm along X and as far back, which is to the right in the view. */
async function sampleParts(ctx, right = 0) {
  const box = await create(ctx, { kind: "box", x: -20 + right, z: -right, width: 30, depth: 30, height: 20, color: BLUE });
  const cylinder = await create(ctx, { kind: "cylinder", x: 22 + right, z: 4 - right, width: 26, depth: 26, height: 30, color: ORANGE });
  return { box, cylinder };
}

export const scenes = {
  async "start-page"(ctx) {
    await ctx.goto("/", 5000);
    await ctx.shot("start-page");
  },

  async "editor-overview"(ctx) {
    await freshEditor(ctx);
    // The cylinder: the caption speaks of its diameter and height.
    const { cylinder } = await sampleParts(ctx);
    await select(ctx, [cylinder]);
    await quiet(ctx);
    await ctx.shot("editor-overview");
  },

  async "editor-areas"(ctx) {
    await freshEditor(ctx);
    const { box } = await sampleParts(ctx, 18);
    await ctx.wait(2500);
    await ctx.click(ctx.t("editor.tool.showOutliner"));
    await select(ctx, [box]);
    await quiet(ctx);
    // The status pill is hidden for every other picture; here it is one of the areas, so a copy puts a message in it.
    await ctx.evaluate(`[...document.querySelectorAll("style")].filter((style) => style.textContent.includes(".editor-status{display:none")).forEach((style) => style.remove()); true`);
    await ctx.key("c", 2);
    await labelAreas(ctx, [
      { selector: ".secondary-toolbar", key: "area.ribbon", top: 42, place: "below" },
      { selector: ".view-cube", key: "view.cube", place: "below" },
      { selector: ".camera-controls", key: "camera.controls", place: "below" },
      { selector: ".editor-status", key: "area.statusMessage", place: "right" },
      { selector: ".outliner-panel", key: "area.objectList", place: "below" },
      { selector: ".shape-inspector", key: "inspector.properties", place: "left" },
    ]);
    await ctx.shot("editor-areas");
  },

  async "shape-menu"(ctx) {
    await freshEditor(ctx);
    const { box, cylinder } = await sampleParts(ctx);
    // Two custom shapes, so the picture shows that section filled.
    await ctx.mcp("save_custom_shape", { ids: [box, cylinder], name: ctx.language === "de" ? "Halter" : "Bracket", location: "browser" });
    await ctx.mcp("save_custom_shape", { ids: [cylinder], name: ctx.language === "de" ? "Abstandshülse" : "Spacer", location: "browser" });
    await select(ctx, []);
    await ctx.clickSelector(".shape-menu-trigger");
    await ctx.wait(3000);
    await until(ctx, `[...document.images].every((image) => image.complete)`, "The pictures of the shapes");
    await ctx.wait(1000);
    await ctx.shot("shape-menu");
  },

  async "hole-before"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 40, height: 20, color: BLUE });
    const hole = await create(ctx, { kind: "cylinder", x: 0, z: 0, width: 16, depth: 16, height: 30, color: ORANGE });
    await ctx.mcp("update_object", { id: hole, hole: true });
    await select(ctx, [hole]);
    await quiet(ctx);
    await ctx.shot("hole-before");
    await ctx.mcp("group_objects", { ids: [box, hole] });
    await ctx.wait(2500);
    await select(ctx, []);
    await ctx.shot("hole-after");
  },

  async "fillet-tool"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 40, height: 25, color: BLUE });
    await select(ctx, [box]);
    await ctx.click(ctx.t("editor.tool.fillet"));
    await ctx.wait(3000);
    await until(ctx, `[...document.querySelectorAll("button")].some((button) => button.textContent.trim() === ${JSON.stringify(ctx.t("edge.allSharpEdges"))} && !button.disabled)`, "The list of edges");
    // The lines along the edges come after the list, and at times only once the view is drawn again: the pointer crosses the empty plate.
    await ctx.wait(2500);
    await ctx.mouse(400, 640, "move");
    await ctx.mouse(420, 660, "move");
    await ctx.wait(1500);
    await ctx.shot("fillet-tool");
    await ctx.click(ctx.t("edge.allSharpEdges"));
    await ctx.setField(ctx.t("edge.radius"), 4);
    await ctx.wait(3500);
    await ctx.shot("fillet-preview");
  },

  async "hollow-tool"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 44, depth: 44, height: 30, color: GREEN });
    await select(ctx, [box]);
    // A taller window: the wall, the open sides and the inner edges, which the caption names, in one picture.
    await ctx.setViewportSize(ctx.WIDTH, 1180);
    try {
      await ctx.click(ctx.t("editor.tool.hollow"));
      await ctx.wait(3000);
      await ctx.shot("hollow-panel");
    } finally {
      await ctx.setViewportSize(ctx.WIDTH, ctx.HEIGHT);
    }
  },

  async "hollow-result"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 44, depth: 44, height: 30, color: GREEN });
    await ctx.mcp("hollow_object", { id: box, thickness: 3, openings: "top", edges: "round" });
    await ctx.wait(5000);
    await select(ctx, []);
    await ctx.shot("hollow-result");
  },

  // The Hollow tool leaves any side open: a drawer slot from a box.
  async "hollow-sides"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 44, depth: 44, height: 30, color: GREEN });
    await ctx.mcp("hollow_object", { id: box, thickness: 3, openings: ["front"], edges: "round" });
    await ctx.wait(5000);
    await select(ctx, []);
    await ctx.shot("hollow-sides");
  },

  // A group cut with a hole, in its parts' colours (the Multicolor switch).
  async "group-multicolor"(ctx) {
    await freshEditor(ctx);
    const body = await create(ctx, { kind: "box", x: 0, z: 0, width: 44, depth: 44, height: 24, color: ORANGE });
    const peg = await create(ctx, { kind: "cylinder", x: 12, z: -12, width: 18, depth: 18, height: 40, color: BLUE });
    const hole = await create(ctx, { kind: "cylinder", x: -8, z: 8, width: 18, depth: 18, height: 40, color: GREEN });
    await ctx.mcp("update_object", { id: hole, hole: true });
    const group = await ctx.mcp("group_objects", { ids: [body, peg, hole] });
    const id = group.object?.id ?? group.id;
    await ctx.mcp("update_object", { id, multicolor: true });
    await ctx.wait(4000);
    await select(ctx, [id]);
    await ctx.wait(1500);
    await ctx.shot("group-multicolor");
  },

  // A plate made 40 mm longer whose group keeps its holes and small parts (Discussion #526): the corner holes
  // stay round, 5 mm from the corners, the slot stays in the middle, and the setting shows in the group's card.
  async "group-keep-parts"(ctx) {
    await freshEditor(ctx);
    const plate = await create(ctx, { kind: "box", x: 0, z: 0, width: 100, depth: 60, height: 4, color: BLUE });
    const holes = [];
    for (const [x, z] of [[-42, -22], [42, -22], [-42, 22], [42, 22]]) holes.push(await create(ctx, { kind: "cylinder", x, z, width: 6, depth: 6, height: 4, color: GREEN }));
    holes.push(await create(ctx, { kind: "box", x: 0, z: 0, width: 24, depth: 6, height: 4, color: GREEN }));
    for (const hole of holes) await ctx.mcp("update_object", { id: hole, hole: true });
    const group = await ctx.mcp("group_objects", { ids: [plate, ...holes] });
    const id = group.object?.id ?? group.id;
    await ctx.mcp("update_object", { id, groupResize: "keepParts", width: 140 });
    await ctx.wait(2500);
    await select(ctx, [id]);
    await ctx.click(ctx.t("view.top"));
    await ctx.wait(1500);
    await ctx.click(ctx.t("camera.focusSelection")).catch(() => {});
    await quiet(ctx, 3000);
    await ctx.shot("group-keep-parts");
  },

  // Align faces: the part that moves is selected and the tool is open.
  async "mate-faces"(ctx) {
    await freshEditor(ctx);
    const left = await create(ctx, { kind: "box", x: -26, z: 0, width: 30, depth: 30, height: 24, color: BLUE });
    await create(ctx, { kind: "box", x: 24, z: 6, width: 30, depth: 30, height: 30, color: ORANGE, rotation: 20 });
    await select(ctx, [left]);
    await ctx.click(ctx.t("editor.tool.mateFaces"));
    await ctx.wait(1500);
    await ctx.shot("mate-faces");
  },

  // A turned body shows its angles under it, and the Rotation card in its settings takes them.
  async "rotation-card"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 36, depth: 24, height: 20, color: GREEN, rotation: 35, rotationX: 0, rotationZ: 12 });
    await select(ctx, [box]);
    await ctx.wait(1500);
    await ctx.evaluate(`(() => { const card = [...document.querySelectorAll("button, summary, h3, strong")].find((el) => el.textContent.trim() === ${JSON.stringify(ctx.t("inspector.rotation"))}); card?.click(); return Boolean(card); })()`);
    await ctx.wait(1000);
    await ctx.evaluate(`(() => { const card = [...document.querySelectorAll("button, summary, h3, strong")].find((el) => el.textContent.trim() === ${JSON.stringify(ctx.t("inspector.rotation"))}); card?.scrollIntoView({ block: "start" }); return Boolean(card); })()`);
    await ctx.wait(600);
    await ctx.shot("rotation-card");
  },

  // Circle with two layers: the tick for the gap between the pieces shows only where there are spacings to count.
  async "pattern-tool"(ctx) {
    await freshEditor(ctx);
    const post = await create(ctx, { kind: "cylinder", x: 24, z: 0, width: 9, depth: 9, height: 8, color: ORANGE });
    await select(ctx, [post]);
    await ctx.click(ctx.t("editor.tool.array"));
    // The development server builds the panel the first time it is opened.
    await ctx.wait(3000);
    await ctx.click(ctx.t("array.mode.circle"));
    await ctx.wait(800);
    await setSliderValue(ctx, ctx.t("array.count"), 10);
    await setSliderValue(ctx, ctx.t("array.layers"), 2);
    await setSliderValue(ctx, ctx.t("array.layerSpacing"), 16);
    // Back to the top of the window, where Circle and the tick are.
    await ctx.evaluate(`[...document.querySelectorAll(".array-panel, .array-panel *")].forEach((element) => { element.scrollTop = 0; }); true`);
    await quiet(ctx, 1500);
    await ctx.shot("pattern-tool");
  },

  async "object-list"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 40, height: 20, name: ctx.language === "de" ? "Grundplatte" : "Base plate", color: BLUE });
    const hole = await create(ctx, { kind: "cylinder", x: 0, z: 0, width: 14, depth: 14, height: 30, name: ctx.language === "de" ? "Bohrung" : "Bore", color: ORANGE });
    await ctx.mcp("update_object", { id: hole, hole: true });
    await create(ctx, { kind: "sphere", x: 45, z: 5, width: 20, depth: 20, height: 20, color: GREEN });
    const grouped = await ctx.mcp("group_objects", { ids: [box, hole] });
    await ctx.wait(2500);
    // The caption calls the group by the name a new group has, not by its first part's.
    await ctx.mcp("update_object", { id: grouped.object?.id ?? grouped.id, name: ctx.t("shape.group") });
    await ctx.click(ctx.t("editor.tool.showOutliner"));
    await ctx.wait(1000);
    await ctx.shot("object-list");
  },

  async "settings-printer"(ctx) {
    await freshEditor(ctx);
    await sampleParts(ctx);
    await ctx.evaluate(`window.dispatchEvent(new Event("layerling:open-workspace-settings")); true`);
    await ctx.wait(1000);
    await ctx.click(ctx.t("workspace.workplane"), "button, [role=tab]");
    await ctx.wait(800);
    await ctx.chooseOption("Bambu Lab A1");
    await ctx.shot("settings-workplane");
  },

  async "export-panel"(ctx) {
    await freshEditor(ctx);
    const { box } = await sampleParts(ctx);
    await select(ctx, [box]);
    await ctx.click(ctx.t("editor.export"));
    await ctx.wait(1200);
    await ctx.shot("export-panel");
  },

  async "import-panel"(ctx) {
    await freshEditor(ctx);
    await ctx.click(ctx.t("editor.import"));
    await ctx.wait(1200);
    await ctx.shot("import-panel");
  },

  async "shortcuts"(ctx) {
    await freshEditor(ctx);
    await sampleParts(ctx);
    await ctx.click(ctx.t("editor.keyboardShortcuts"));
    await ctx.wait(1000);
    await ctx.shot("shortcuts");
  },

  async "curved-text"(ctx) {
    await freshEditor(ctx);
    await create(ctx, { kind: "cylinder", x: 0, z: 0, width: 64, depth: 64, height: 4, color: BLUE });
    const text = await create(ctx, { kind: "text", x: 0, z: 0, elevation: 4, height: 3, text: "layerling", color: ORANGE });
    await ctx.mcp("update_object", { id: text, textCurved: true, textRadius: 20, textSize: 8 });
    await select(ctx, [text]);
    await ctx.click(ctx.t("view.top"));
    await ctx.wait(1500);
    await ctx.reveal(ctx.t("prop.textFlipped"));
    await ctx.shot("curved-text");
  },

  // A name tag turned over: the card's Back side with its text, and the text sunk into the underside.
  async "name-tag-back"(ctx) {
    await freshEditor(ctx);
    // Capitals: the plate is one block then, and two lines fit on it.
    const text = await create(ctx, { kind: "text", x: 0, z: 0, height: 2, text: "ANNA", color: "#ffffff" });
    await ctx.mcp("layer_text", { id: text, keyring: true, back: { text: "0151 2345678\nanna@example.com", fill: "#ffffff" } });
    await ctx.wait(2500);
    const tag = (await ctx.mcp("get_scene")).shapes?.[0]?.id;
    await select(ctx, [tag]);
    await ctx.click(ctx.t("tagBack.back"));
    await ctx.wait(800);
    // With Back chosen the editor itself shows the tag turned over; from above its underside is seen.
    await ctx.click(ctx.t("view.top"));
    await quiet(ctx, 3000);
    await ctx.shot("name-tag-back");
  },

  // Split into several pieces at once: four on a box 100 mm tall, as the chapter's example has it.
  async "split-pieces"(ctx) {
    await freshEditor(ctx);
    const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 40, height: 100, color: BLUE });
    await select(ctx, [box]);
    await ctx.click(ctx.t("camera.focusSelection")).catch(() => {});
    await ctx.click(ctx.t("camera.zoomOut")).catch(() => {});
    await ctx.click(ctx.t("editor.tool.split"));
    await ctx.wait(1200);
    // The field after the label "Pieces": setField would take the first field of the panel, the plane's position.
    const set = await ctx.evaluate(`(() => {
      const wanted = ${JSON.stringify(ctx.t("split.pieces"))};
      const label = [...document.querySelectorAll("label, span, div, strong")].find((candidate) => candidate.children.length === 0 && candidate.textContent.trim() === wanted && candidate.getBoundingClientRect().width > 0);
      if (!label) return "no label";
      const input = [...document.querySelectorAll("input:not([type=range]):not([type=checkbox])")].find((candidate) => label.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (!input) return "no input";
      input.focus();
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value").set.call(input, "4");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      input.blur();
      label.scrollIntoView({ block: "center" });
      return "ok";
    })()`);
    if (set !== "ok") throw new Error(`split-pieces: ${set}`);
    await quiet(ctx, 2500);
    await ctx.shot("split-pieces");
  },

  async "thread-screw"(ctx) {
    await freshEditor(ctx);
    const screw = await create(ctx, { kind: "thread", threadRole: "screw", threadDiameter: 8, height: 30, color: ORANGE });
    await select(ctx, [screw]);
    await quiet(ctx, 1500);
    await ctx.shot("thread-screw");
  },
};


/** Opens the sketch editor for an extruded sketch and draws an L-shaped outline. */
async function drawOutline(ctx) {
  await ctx.goto("/?editor=1");
  await ctx.click(ctx.t("editor.modeSketch"));
  await ctx.wait(1500);
  // The "Sketch to 3D" menu is gone: the sketch ribbon offers the extrude button itself.
  await ctx.click(ctx.t("sketch.extrude"), undefined, true);
  await ctx.wait(2500);
  const points = [[430, 250], [640, 250], [640, 400], [540, 400], [540, 560], [430, 560], [430, 250]];
  for (const [x, y] of points) await ctx.mouse(x, y);
}

scenes["sketch"] = async (ctx) => {
  await drawOutline(ctx);
  await ctx.shot("sketch-outline");
  await ctx.click(ctx.t("sketch.filletCorner"));
  await ctx.setField(ctx.t("sketch.filletRadius"), 12);
  await ctx.shot("sketch-fillet");
  await ctx.clickSelector("button[aria-label='" + ctx.t("sketch.apply") + "']").catch(() => ctx.click(ctx.t("sketch.apply")));
  await ctx.wait(800);
  await ctx.click(ctx.t("sketch.finishSketch"));
  await ctx.wait(3500);
  await ctx.shot("sketch-result");
};

// Trace on a drawn house with a tree behind it (scripts/guide-assets/trace-house.webp, free to use): traced as the
// object with the threshold lowered for its light wall, the tree cut away with the magnetic lasso, the eight window
// panes picked as holes; then the house as a body. Points are given in the picture's 1254-pixel original.
const TRACE_HOUSE = readFileSync(new URL("./guide-assets/trace-house.webp", import.meta.url)).toString("base64");
// Round the tree well outside its edge: drawn along it, a thin strip of the tree stayed standing.
const TRACE_HOUSE_LASSO = [
  [441, 414], [446, 340], [478, 223], [432, 138], [353, 79], [262, 67], [170, 93], [87, 176], [16, 303], [6, 445],
  [6, 598], [46, 728], [107, 820], [188, 812], [200, 818], [196, 866], [193, 930], [194, 998], [226, 998], [229, 950],
  [236, 922], [270, 920], [274, 800], [274, 684], [222, 680], [172, 676], [166, 660], [250, 586], [340, 503], [441, 414],
];
const TRACE_HOUSE_PANES = [[355, 733], [455, 733], [355, 830], [455, 830], [810, 733], [910, 733], [810, 830], [910, 830]];

scenes["trace-house"] = async (ctx) => {
  await ctx.goto("/?editor=1");
  await ctx.click(ctx.t("editor.modeSketch"));
  await ctx.wait(1500);
  await ctx.click(ctx.t("sketch.extrude"), undefined, true);
  await ctx.wait(2500);
  await ctx.click(ctx.t("sketch.select"));
  // The picture as if chosen with Add image.
  await ctx.evaluate(`(() => {
    const bytes = Uint8Array.from(atob(${JSON.stringify(TRACE_HOUSE)}), (character) => character.charCodeAt(0));
    const input = document.querySelector('input.hidden-file-input[accept^="image/png"]');
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], "house.webp", { type: "image/webp" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  await ctx.wait(2500);
  await ctx.key("f");
  await ctx.wait(1200);
  await ctx.click(ctx.t("sketch.traceImage"));
  await ctx.wait(3500);
  await ctx.click(ctx.t("sketch.traceObject"));
  await ctx.wait(2000);
  await ctx.setField(ctx.t("sketch.traceThreshold"), 4);
  await ctx.wait(2500);
  const box = JSON.parse(await ctx.evaluate(`JSON.stringify(document.querySelector(".sketch-reference-images image").getBoundingClientRect())`));
  const at = ([x, y]) => [box.x + (box.width * x) / 1254, box.y + (box.height * y) / 1254];
  await ctx.click(ctx.t("sketch.traceLasso"));
  await ctx.wait(1200);
  for (const point of TRACE_HOUSE_LASSO) await ctx.mouse(...at(point));
  await ctx.wait(2500);
  await ctx.chooseOption(ctx.t("sketch.traceTrim"));
  await ctx.wait(2000);
  await ctx.click(ctx.t("sketch.tracePickAreas"));
  for (const point of TRACE_HOUSE_PANES) {
    await ctx.mouse(...at(point));
    await ctx.wait(700);
  }
  await ctx.click(ctx.t("sketch.tracePickAreas"));
  await ctx.wait(1500);
  await ctx.mouse(box.x + box.width + 40, box.y + box.height + 40, "move");
  await ctx.shot("trace-house");
  await ctx.click(ctx.t("sketch.traceApply"));
  await ctx.wait(3000);
  // Off the picture, so the new points are no longer selected and Finish sketch builds the body.
  await ctx.mouse(box.x + box.width + 60, box.y + box.height / 2);
  await ctx.wait(800);
  await ctx.click(ctx.t("sketch.finishSketch"));
  // Building the exact body from the traced curves takes a while: wait until the sketch ribbon has gone.
  for (let tries = 0; tries < 60; tries += 1) {
    await ctx.wait(1000);
    if (!(await ctx.evaluate(`Boolean(document.querySelector(".sketch-edit-section"))`))) break;
  }
  await ctx.wait(1500);
  await ctx.click(ctx.t("camera.focusSelection")).catch(() => {});
  await ctx.wait(1500);
  await ctx.mcp("select_objects", { ids: [] }).catch(() => {});
  await quiet(ctx, 2000);
  await ctx.shot("trace-house-body");
};

// A straight side bent into a curve, with its two handles.
scenes["sketch-curve"] = async (ctx) => {
  await drawOutline(ctx);
  await ctx.mouse(485, 560);
  await ctx.wait(600);
  await ctx.click(ctx.t("sketch.curveLine"));
  await ctx.wait(800);
  await ctx.shot("sketch-curve");
};

scenes["tape-measure"] = async (ctx) => {
  await freshEditor(ctx);
  const { box } = await sampleParts(ctx);
  await select(ctx, []);
  await ctx.clickSelector(".tape-trigger");
  await ctx.wait(800);
  await ctx.shot("tape-menu");
};

scenes["open-group"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 40, height: 20, name: ctx.language === "de" ? "Grundplatte" : "Base plate", color: BLUE });
  const hole = await create(ctx, { kind: "cylinder", x: 0, z: 0, width: 14, depth: 14, height: 30, name: ctx.language === "de" ? "Bohrung" : "Bore", color: ORANGE });
  await ctx.mcp("update_object", { id: hole, hole: true });
  await ctx.mcp("group_objects", { ids: [box, hole] });
  await ctx.wait(2500);
  // The object list is open from the start; a click is needed only when it was hidden.
  await ctx.click(ctx.t("editor.tool.showOutliner")).catch(() => {});
  await ctx.click(ctx.t("group.edit"));
  await ctx.wait(2500);
  await ctx.shot("open-group");
};

scenes["align"] = async (ctx) => {
  await freshEditor(ctx);
  const a = await create(ctx, { kind: "box", x: -20, z: -10, width: 30, depth: 20, height: 15, color: BLUE });
  // A box, not a cylinder: the outline of a selected cylinder is drawn as many thin lines and looks striped in the picture.
  const b = await create(ctx, { kind: "box", x: 25, z: 15, width: 24, depth: 24, height: 25, color: ORANGE });
  await select(ctx, [a, b]);
  await ctx.click(ctx.t("editor.tool.align"));
  await ctx.wait(1200);
  await ctx.shot("align");
};

scenes["printer-overhang"] = async (ctx) => {
  await freshEditor(ctx);
  await create(ctx, { kind: "box", x: 0, z: 0, width: 210, depth: 50, height: 30, color: BLUE });
  await ctx.evaluate(`window.dispatchEvent(new Event("layerling:open-workspace-settings")); true`);
  await ctx.wait(1000);
  await ctx.click(ctx.t("workspace.workplane"), "button, [role=tab]");
  // The A1 mini, as the guide says: its plate is narrower than the box, the A1's is not.
  await ctx.chooseOption("Bambu Lab A1 mini");
  await ctx.click(ctx.t("workspace.close"));
  await ctx.wait(1500);
  await ctx.click(ctx.t("view.top"));
  await ctx.wait(1500);
  await ctx.click(ctx.t("camera.home"));
  await ctx.wait(1500);
  await ctx.click(ctx.t("camera.zoomOut"));
  await ctx.click(ctx.t("camera.zoomOut"));
  await ctx.wait(1500);
  await ctx.mcp("select_objects", { ids: [] });
  await ctx.shot("printer-overhang");
};

scenes["print-check"] = async (ctx) => {
  await freshEditor(ctx);
  // A tray open at the top: walls of 2 mm, the one on the right only 0.6 mm - too thin for a 0.4 mm nozzle.
  const tray = await create(ctx, { kind: "box", x: 0, z: 0, width: 30, depth: 20, height: 20, color: "#c9ced6" });
  const hollow = await create(ctx, { kind: "box", x: 0.7, z: 0, elevation: 2, width: 27.4, depth: 16, height: 20, hole: true });
  const group = await ctx.mcp("group_objects", { ids: [tray, hollow] });
  await ctx.mcp("update_object", { id: group.object?.id ?? group.id, name: ctx.t("shape.box") });
  await ctx.mcp("select_objects", { ids: [] });
  await ctx.evaluate(`localStorage.setItem("layerling.printCheck", JSON.stringify({ nozzle: 0.4 })); true`);
  await ctx.click(ctx.t("editor.tool.printCheck"));
  await ctx.wait(6000);
  // The thin walls are in the view already: hidden and shown again, the camera goes to them.
  await ctx.click(`${ctx.t("printCheck.hide")}: ${ctx.t("printCheck.thin.title")}`);
  await ctx.click(`${ctx.t("printCheck.show")}: ${ctx.t("printCheck.thin.title")}`);
  await quiet(ctx, 3000);
  await ctx.shot("print-check");
  await ctx.key("Escape");
};

scenes.paint = async (ctx) => {
  await freshEditor(ctx);
  // A box painted with the three tools: its top filled, a round patch on the front, a star drawn round on the side.
  const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 40, height: 30, color: "#1c7ed6" });
  const star = Array.from({ length: 24 }, (_, index) => {
    const angle = (index / 24) * Math.PI * 2;
    const reach = index % 2 ? 4 : 10;
    return [Math.cos(angle) * reach, 15 + Math.sin(angle) * reach];
  });
  await ctx.mcp("paint_object", { id: box, strokes: [
    { mode: "fill", color: "#f2cf10", point: [0, 30, 0] },
    { mode: "circle", color: "#ffffff", point: [0, 15, 20], diameter: 14 },
    { mode: "lasso", color: "#2f9e44", view: "right", outline: star },
  ] });
  await select(ctx, [box]);
  await ctx.click(ctx.t("paint.title"));
  await quiet(ctx, 4500);
  await ctx.shot("paint");
  await ctx.key("Escape");
};

scenes["editor-dark"] = async (ctx) => {
  await freshEditor(ctx);
  await sampleParts(ctx);
  await ctx.evaluate(`localStorage.setItem("layerling.theme", "dark"); true`);
  try {
    await ctx.goto("/?editor=1", 6000);
    await ctx.clearScene();
    await sampleParts(ctx);
    await select(ctx, []);
    await ctx.shot("editor-dark");
  } finally {
    await ctx.evaluate(`localStorage.setItem("layerling.theme", "light"); true`);
  }
};

scenes["quick-guide"] = async (ctx) => {
  await freshEditor(ctx);
  await sampleParts(ctx);
  await ctx.click(ctx.t("editor.guide"));
  await ctx.wait(1200);
  await ctx.shot("quick-guide");
};

/** Switches the settings switch for edge lines on, through the open settings window. */
async function switchEdgeLinesOn(ctx) {
  const done = await ctx.evaluate(`(() => {
    const wanted = ${JSON.stringify(ctx.t("workspace.edgeLines"))};
    const row = [...document.querySelectorAll(".workspace-modal-body label, .workspace-modal-body div")].find((element) =>
      element.textContent.trim().startsWith(wanted) && element.querySelector("input[type=checkbox]"));
    const box = row?.querySelector("input[type=checkbox]");
    if (!box) return false;
    if (!box.checked) box.click();
    return true;
  })()`);
  if (!done) throw new Error("Edge lines switch not found");
  await ctx.wait(800);
}

/** Types a value into a panel slider's number field, which takes it when the field is left. */
async function setSliderValue(ctx, label, value) {
  const done = await ctx.evaluate(`(() => {
    const wanted = ${JSON.stringify(label)};
    const name = [...document.querySelectorAll(".array-panel label, .array-panel span, .array-panel div")].find((element) =>
      element.children.length < 3 && element.textContent.trim() === wanted && element.getBoundingClientRect().width > 0);
    let scope = name;
    let input = null;
    // The element itself first: a slider without a unit matches with its whole row, and one step up is the panel, whose first field is another slider's.
    for (let depth = 0; depth < 5 && !input; depth += 1) {
      input = scope?.querySelector("input:not([type=range]):not([type=checkbox])");
      scope = scope?.parentElement;
    }
    if (!input) return false;
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, ${JSON.stringify(String(value))});
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.blur();
    return true;
  })()`);
  if (!done) throw new Error(`Slider "${label}" not found`);
  await ctx.wait(700);
}

scenes["pattern-spiral"] = async (ctx) => {
  await freshEditor(ctx);
  const post = await create(ctx, { kind: "box", x: 22, z: 0, width: 10, depth: 10, height: 6, color: ORANGE });
  await select(ctx, [post]);
  await ctx.click(ctx.t("editor.tool.array"));
  // The development server builds the panel the first time it is opened.
  await ctx.wait(3000);
  await ctx.click(ctx.t("array.mode.circle"));
  await ctx.wait(800);
  await setSliderValue(ctx, ctx.t("array.count"), 14);
  await setSliderValue(ctx, ctx.t("array.rise"), 3);
  await setSliderValue(ctx, ctx.t("array.radiusChange"), 1);
  // The caption names the rise and the radius change: both in view, in every language.
  await ctx.evaluate(`[...document.querySelectorAll(".array-panel, .array-panel *")].forEach((element) => { element.scrollTop = element.scrollHeight; }); true`);
  await ctx.wait(1500);
  await ctx.shot("pattern-spiral");
};

scenes["property-reset"] = async (ctx) => {
  // A taller window, so the arrows and the two buttons at the bottom of Properties are in one picture.
  const width = ctx.WIDTH ?? 1280;
  const height = ctx.HEIGHT ?? 800;
  const setSize = ctx.setViewportSize
    ?? ((w, h) => ctx.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w + 640, screenHeight: h + 400 }));
  await setSize(width, 1180);
  try {
    await freshEditor(ctx);
    // A cone as the toolbar makes it, then two values moved away from their defaults: each gets its arrow.
    const cone = await create(ctx, { kind: "cone", x: 0, z: 0, color: BLUE });
    await ctx.mcp("update_object", { id: cone, height: 34, topRadius: 5 });
    await select(ctx, [cone]);
    await quiet(ctx);
    await ctx.shot("property-reset");
  } finally {
    await setSize(width, height);
  }
};

scenes["settings-appearance"] = async (ctx) => {
  await freshEditor(ctx);
  await sampleParts(ctx);
  await ctx.evaluate(`window.dispatchEvent(new Event("layerling:open-workspace-settings")); true`);
  await ctx.wait(1000);
  await ctx.click(ctx.t("workspace.appearance"), "button, [role=tab]");
  await ctx.wait(800);
  await switchEdgeLinesOn(ctx);
  // Down to what the caption names: the colours of the light theme and the switch for the edge lines.
  // The window is always 650 px high, too little for all three in languages with longer texts: for this picture it is taller.
  await ctx.setViewportSize(ctx.WIDTH, 1180);
  try {
    await ctx.evaluate(`document.querySelector(".workspace-modal-card").style.height = "740px"; true`);
    await ctx.wait(800);
    const row = await ctx.evaluate(`(() => {
      const wanted = ${JSON.stringify(ctx.t("workspace.backgroundColor"))};
      const name = [...document.querySelectorAll(".workspace-modal-body *")].find((element) => element.children.length === 0 && element.textContent.trim() === wanted);
      name?.scrollIntoView({ block: "start" });
      return Boolean(name);
    })()`);
    if (!row) throw new Error("Background colour not found");
    await ctx.wait(800);
    await ctx.shot("settings-appearance");
  } finally {
    await ctx.setViewportSize(ctx.WIDTH, ctx.HEIGHT);
  }
};

scenes["edge-lines"] = async (ctx) => {
  await freshEditor(ctx);
  await ctx.evaluate(`window.dispatchEvent(new Event("layerling:open-workspace-settings")); true`);
  await ctx.wait(1000);
  await ctx.click(ctx.t("workspace.appearance"), "button, [role=tab]");
  await ctx.wait(800);
  await switchEdgeLinesOn(ctx);
  await ctx.click(ctx.t("workspace.close"));
  await ctx.wait(800);
  await create(ctx, { kind: "box", x: -34, z: 0, width: 28, depth: 28, height: 24, color: "#1f3a5f" });
  await create(ctx, { kind: "cylinder", x: 4, z: 0, width: 28, depth: 28, height: 24, color: "#2e5e3e" });
  await create(ctx, { kind: "cone", x: 42, z: 0, width: 28, depth: 28, height: 24, color: "#6b1f2a" });
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("edge-lines");
};

scenes["motor-shaft-bore"] = async (ctx) => {
  await freshEditor(ctx);
  const pulley = await create(ctx, { kind: "pulley", x: 0, z: 0, color: ORANGE });
  await select(ctx, [pulley]);
  // A pulley is small beside the grid: zoom in so its toothed rim and bore can be seen.
  for (let step = 0; step < 3; step += 1) await ctx.click(ctx.t("camera.zoomIn"));
  await ctx.wait(1500);
  // The shaft list names the motors in every language alike (NEMA 17, 28BYJ-48 ...), so the entry is found by its name.
  await ctx.chooseOption("NEMA 17");
  await ctx.wait(1000);
  // The bore settings lie further down the property panel: bring them into the picture.
  await ctx.evaluate(`(() => { const select = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.textContent.includes("NEMA 17"))); select?.scrollIntoView({ block: "center" }); return true; })()`);
  await quiet(ctx, 1500);
  await ctx.shot("motor-shaft-bore");
};

scenes["pulley-belts-keyway"] = async (ctx) => {
  await freshEditor(ctx);
  // Side by side across the picture, without flanges, so the teeth of the three belts can be compared.
  const keyway = { kind: "pulley", centerHoleSize: 10, boreForm: "keyway", pulleyHubHeight: 0, pulleyFlange: 0 };
  await create(ctx, { ...keyway, x: -20, z: 36, pulleyGroove: "gt2", teeth: 50, color: ORANGE });
  const middle = await create(ctx, { ...keyway, x: 6, z: 10, pulleyGroove: "htd5", teeth: 20, color: BLUE });
  await create(ctx, { ...keyway, x: 32, z: -16, pulleyGroove: "t5", teeth: 20, color: ORANGE });
  await select(ctx, [middle]);
  await ctx.click(ctx.t("camera.zoomIn"));
  await ctx.wait(1500);
  // The keyway's own fields lie further down the property panel.
  await ctx.evaluate(`(() => { const select = [...document.querySelectorAll("select")].find((s) => [...s.options].some((o) => o.textContent.includes("NEMA 17"))); select?.scrollIntoView({ block: "start" }); return true; })()`);
  await quiet(ctx, 1500);
  await ctx.shot("pulley-belts-keyway");
};

scenes["section-view"] = async (ctx) => {
  await freshEditor(ctx);
  // Right of the middle, where the tool window does not cover it.
  const box = await create(ctx, { kind: "box", x: 26, z: -26, width: 44, depth: 44, height: 24, color: BLUE });
  const hole = await create(ctx, { kind: "cylinder", x: 26, z: -26, width: 18, depth: 18, height: 30, color: ORANGE });
  await ctx.mcp("update_object", { id: hole, hole: true });
  await ctx.mcp("group_objects", { ids: [box, hole] });
  await ctx.wait(2500);
  await select(ctx, []);
  // "View" with its two switches: from the front its X cuts across the width. Held still (Turn with the view off), the
  // cut stays there while the view goes back to the corner, so the picture shows the cut face from the side.
  await ctx.click(ctx.t("view.front"));
  await ctx.wait(1500);
  await ctx.click(ctx.t("camera.sectionView"));
  await ctx.wait(1500);
  // Down by its title bar: at its button the window grows upwards, and with the two switches its title goes behind the ribbon in German or French.
  await dragBy(ctx, ".section-popover-title", 44, 40);
  await ctx.click(ctx.t("camera.sectionOrientationView"), ".section-orientation-btn");
  await ctx.click("X", ".section-axis-btn");
  await ctx.click(ctx.t("camera.sectionFollowView"), ".section-view-options label");
  await ctx.click(ctx.t("camera.home"));
  // The half towards the reader goes, not the one behind the cut.
  await ctx.click(ctx.t("camera.sectionFlip"));
  await ctx.evaluate(`document.activeElement?.blur(); true`);
  await quiet(ctx, 2500);
  await ctx.shot("section-view");
};

scenes["settings-ribbon"] = async (ctx) => {
  await freshEditor(ctx);
  await ctx.evaluate(`window.dispatchEvent(new Event("layerling:open-workspace-settings")); true`);
  await ctx.wait(1000);
  await ctx.click(ctx.t("workspace.ribbon"), "button, [role=tab]");
  await ctx.wait(1000);
  await ctx.shot("settings-ribbon");
};

scenes["editor-silver"] = async (ctx) => {
  // The theme is chosen before the one load of the editor, so no second load is needed.
  await ctx.evaluate(`localStorage.setItem("layerling.theme", "silver"); true`);
  try {
    await freshEditor(ctx);
    await sampleParts(ctx);
    await select(ctx, []);
    await ctx.shot("editor-silver");
  } finally {
    await ctx.evaluate(`localStorage.setItem("layerling.theme", "light"); true`);
  }
};

// Chapter 8: the text settings, a name tag on two lines on a plate, and the QR code window.
scenes["text-settings"] = async (ctx) => {
  await freshEditor(ctx);
  const text = await create(ctx, { kind: "text", x: 0, z: 0, height: 3, text: "layerling", color: ORANGE });
  await select(ctx, [text]);
  await ctx.wait(1500);
  await ctx.reveal(ctx.t("prop.font"));
  await quiet(ctx, 1500);
  await ctx.shot("text-settings");
};

scenes["name-tag-plate"] = async (ctx) => {
  await freshEditor(ctx);
  const text = await create(ctx, { kind: "text", x: 0, z: 0, height: 2, text: "Anna Maria", color: "#ffffff" });
  await ctx.mcp("layer_text", { id: text, keyring: true });
  await ctx.wait(2500);
  const tag = (await ctx.mcp("get_scene")).shapes?.[0]?.id;
  await select(ctx, [tag]);
  await ctx.wait(1500);
  await ctx.click(ctx.t("nameTag.twoLines"));
  await ctx.wait(1500);
  await ctx.click(ctx.t("nameTag.plate"));
  await ctx.wait(2500);
  await ctx.reveal(ctx.t("nameTag.plate"));
  await quiet(ctx, 1500);
  await ctx.shot("name-tag-plate");
};

scenes["qr-code"] = async (ctx) => {
  await freshEditor(ctx);
  await ctx.clickSelector(".shape-menu-trigger");
  await ctx.wait(1000);
  await ctx.click(ctx.t("shape.qrCode"));
  await ctx.wait(1500);
  // The one text area of the QR window, found without its label (a label can be set out differently in a language).
  await ctx.evaluate(`(() => { const area = document.querySelector("textarea"); if (!area) return false; area.focus(); const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; setter.call(area, "https://layerling.com"); area.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  await ctx.wait(2000);
  await ctx.shot("qr-code");
};
scenes["light-letters"] = async (ctx) => {
  await freshEditor(ctx);
  await ctx.clickSelector(".shape-menu-trigger");
  await ctx.wait(1000);
  await ctx.click(ctx.t("shape.lightLetters"));
  await ctx.wait(3000);
  // Down to the notes under the picture.
  await ctx.evaluate(`document.querySelector(".light-letters-panel .top-action-body").scrollTop = 130; true`);
  await ctx.wait(500);
  await ctx.shot("light-letters");
};
// Chapter 10: the framing square placed beside a body, and the protractor measuring an angle on the plate.
scenes["framing-square"] = async (ctx) => {
  await freshEditor(ctx);
  await create(ctx, { kind: "box", x: 0, z: 0, width: 50, depth: 30, height: 16, color: BLUE });
  await select(ctx, []);
  await ctx.click(ctx.t("camera.cornerRulerTool"));
  await ctx.wait(800);
  await ctx.mouse(480, 520);
  await ctx.wait(1500);
  await quiet(ctx, 2000);
  await ctx.shot("framing-square");
};

scenes["protractor"] = async (ctx) => {
  await freshEditor(ctx);
  await create(ctx, { kind: "box", x: -10, z: -6, width: 40, depth: 24, height: 12, color: BLUE });
  await select(ctx, []);
  await ctx.click(ctx.t("view.top"));
  await ctx.wait(1500);
  await ctx.click(ctx.t("camera.protractor"));
  await ctx.wait(800);
  await ctx.mouse(560, 470);
  await ctx.mouse(780, 470);
  await ctx.mouse(700, 280);
  await ctx.wait(1500);
  await quiet(ctx, 2000);
  await ctx.shot("protractor");
};
// Chapter 9: a loft as a hose adapter: square at the bottom, round at the top, a wall, straight collars and a smooth transition.
scenes["loft"] = async (ctx) => {
  await freshEditor(ctx);
  const loft = await create(ctx, { kind: "loft", x: 0, z: 0, height: 50, color: BLUE });
  await ctx.mcp("update_object", {
    id: loft,
    loftBottomOutline: "rectangle", loftBottomWidth: 40, loftBottomDepth: 40, loftBottomCorner: 5,
    loftTopOutline: "round", loftTopWidth: 22, loftTopDepth: 22,
    loftWall: 2, loftBottomLip: 6, loftTopLip: 10, loftSmooth: 100,
  });
  await ctx.wait(2500);
  await select(ctx, [loft]);
  await ctx.wait(1500);
  await ctx.reveal(ctx.t("prop.loftSmooth"));
  await quiet(ctx, 2000);
  await ctx.shot("loft");
};
// Pictures for sections that had none: a tool or a shape a reader wants to see before reading about it.

/** Brings the selected part into the middle of the picture and as large as it fits. */
async function frameSelection(ctx) {
  await ctx.click(ctx.t("camera.focusSelection"));
  await ctx.wait(1500);
}

/** One shape of the library with its settings beside it. */
function shapeScene(name, params) {
  scenes[name] = async (ctx) => {
    await freshEditor(ctx);
    const id = await create(ctx, { x: 0, z: 0, ...params });
    await ctx.wait(2500);
    await select(ctx, [id]);
    await frameSelection(ctx);
    await quiet(ctx);
    await ctx.shot(name);
  };
}

// Chapter 3
shapeScene("vase", { kind: "vase", color: BLUE });
shapeScene("picture-frame", { kind: "pictureFrame", color: ORANGE });
shapeScene("pipe-clamp", { kind: "pipeClamp", color: ORANGE });

scenes["surface-texture"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "cylinder", x: -28, z: 0, width: 40, depth: 40, height: 45, color: BLUE });
  const cup = await create(ctx, { kind: "cylinder", x: 28, z: 0, width: 40, depth: 40, height: 45, color: ORANGE });
  await ctx.mcp("texture_surface", { id: box, pattern: "honeycomb" });
  await ctx.mcp("texture_surface", { id: cup, pattern: "knurl" });
  await ctx.wait(3000);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("surface-texture");
};

scenes["loose-bricks"] = async (ctx) => {
  await freshEditor(ctx);
  const wall = await create(ctx, { kind: "box", x: 0, z: 0, width: 62, depth: 14, height: 42, color: "#d8cdb8" });
  const window = await create(ctx, { kind: "box", x: -9, z: 0, elevation: 14, width: 16, depth: 40, height: 16, hole: true });
  const cut = await ctx.mcp("boolean_cut", { solidIds: [wall], holeIds: [window] });
  const { object } = await ctx.mcp("texture_surface", {
    id: cut.object.id, pattern: "bricks", patternPart: true, brickLoose: true, spacing: 11, brickHeight: 5, brickJoint: 0.8, depth: 1.6, patternColor: "#b4553c",
  });
  // A few bricks at the upper corner taken away, two in another colour, one pushed out.
  const { partIds } = await ctx.mcp("open_group", { id: object.id });
  const { objects } = await ctx.mcp("list_objects");
  const front = objects.filter((one) => partIds.includes(one.id) && one.kind === "box" && one.position.z > 6).map((one) => ({ id: one.id, x: one.position.x, y: one.position.elevation + one.dimensions.height / 2, z: one.position.z }));
  const gone = front.filter((one) => one.x > 16 && one.x - 16 + (one.y - 26) * 1.2 > 14);
  await ctx.mcp("delete_objects", { ids: gone.map((one) => one.id) });
  const left = front.filter((one) => !gone.includes(one));
  const near = (x, y) => left.reduce((best, one) => (Math.hypot(one.x - x, one.y - y) < Math.hypot(best.x - x, best.y - y) ? one : best));
  await ctx.mcp("update_object", { id: near(14, 12).id, color: "#d98a5f" });
  await ctx.mcp("update_object", { id: near(-24, 33).id, color: "#8c3b2a" });
  const pushed = near(8, 20);
  await ctx.mcp("update_object", { id: pushed.id, z: pushed.z + 4 });
  await ctx.mcp("close_group", {});
  await select(ctx, [object.id]);
  await ctx.wait(1500);
  await frameSelection(ctx);
  await ctx.click(ctx.t("inspector.surfaceTexture"));
  await ctx.reveal(ctx.t("inspector.surfaceBrickLoose"));
  await quiet(ctx);
  await ctx.shot("loose-bricks");
};

// Chapter 4
scenes["hole-pattern"] = async (ctx) => {
  await freshEditor(ctx);
  const plate = await create(ctx, { kind: "box", x: 0, z: 0, width: 70, depth: 50, height: 6, color: BLUE });
  await ctx.mcp("perforate_face", { targetId: plate, targetFace: "top", form: "hexagon", size: 6, spacing: 8, arrangement: "staggered", margin: 4 });
  await ctx.wait(3000);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("hole-pattern");
};

scenes["history-view"] = async (ctx) => {
  await freshEditor(ctx);
  const { box, cylinder } = await sampleParts(ctx);
  await ctx.mcp("update_object", { id: box, height: 34 });
  await ctx.mcp("move_object", { id: cylinder, x: 30, z: -12 });
  await create(ctx, { kind: "cone", x: 0, z: 34, width: 20, depth: 20, height: 24, color: GREEN });
  await ctx.mcp("set_history_view", { index: 3 });
  await ctx.wait(1500);
  await ctx.shot("history-view");
  await ctx.mcp("set_history_view", { open: false });
};

// Chapter 2
scenes["build-plates"] = async (ctx) => {
  await freshEditor(ctx);
  const { cylinder } = await sampleParts(ctx);
  await ctx.mcp("build_plates", { action: "add" });
  await ctx.mcp("build_plates", { action: "move_objects", ids: [cylinder], plate: 2 });
  await select(ctx, []);
  await ctx.click(ctx.t("camera.home"));
  for (let step = 0; step < 4; step += 1) await ctx.click(ctx.t("camera.zoomOut"));
  await quiet(ctx);
  await ctx.shot("build-plates");
  await ctx.mcp("build_plates", { action: "remove", plate: 2 });
};

// Chapter 6
scenes["lid"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "box", x: -30, z: 0, width: 50, depth: 40, height: 26, color: BLUE });
  const hollow = await ctx.mcp("hollow_object", { id: box, thickness: 2, openings: ["top"] });
  await ctx.mcp("make_lid", { ids: [hollow.object?.id ?? hollow.id ?? box] });
  await ctx.wait(3000);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("lid");
};

scenes["mold"] = async (ctx) => {
  await freshEditor(ctx);
  const ball = await create(ctx, { kind: "sphere", x: 0, z: 0, width: 36, depth: 36, height: 36, color: ORANGE });
  await ctx.mcp("make_mold", { ids: [ball], kind: "twoPart" });
  await ctx.wait(4000);
  await select(ctx, ((await ctx.mcp("get_scene")).shapes ?? []).map((shape) => shape.id));
  await frameSelection(ctx);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("mold");
};

// Chapter 8
scenes["stencil"] = async (ctx) => {
  await freshEditor(ctx);
  const plate = await create(ctx, { kind: "box", x: 0, z: 0, width: 90, depth: 36, height: 2, color: BLUE });
  const text = await create(ctx, { kind: "text", x: 0, z: 0, height: 6, text: "BOAT", color: ORANGE });
  await ctx.mcp("update_object", { id: text, hole: true });
  await ctx.mcp("stencil_bridges", { ids: [plate, text] });
  await ctx.wait(2500);
  await select(ctx, [(await ctx.mcp("get_scene")).shapes?.[0]?.id]);
  await frameSelection(ctx);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("stencil");
};

scenes["icon-tag"] = async (ctx) => {
  await freshEditor(ctx);
  const heart = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 21 C5 15 2 12 2 8 A5 5 0 0 1 12 6 A5 5 0 0 1 22 8 C22 12 19 15 12 21 Z"/></svg>`;
  await ctx.mcp("layer_icon", { svg: heart, name: ctx.t("shape.iconTag"), width: 40, keyring: true });
  await ctx.wait(3000);
  const tag = (await ctx.mcp("get_scene")).shapes?.[0]?.id;
  await select(ctx, [tag]);
  await frameSelection(ctx);
  await quiet(ctx);
  await ctx.shot("icon-tag");
};

// Chapter 9
shapeScene("gear", { kind: "gear", color: ORANGE });
shapeScene("gridfinity", { kind: "gridfinity", color: BLUE });
shapeScene("hinge", { kind: "hinge", color: BLUE });
shapeScene("snap-fit", { kind: "snapFit", rotation: 90, color: ORANGE });

scenes["jigsaw-puzzle"] = async (ctx) => {
  await freshEditor(ctx);
  const plate = await create(ctx, { kind: "roundedBox", x: -62, z: 0, width: 110, depth: 90, height: 3, color: BLUE });
  await create(ctx, { kind: "heart", x: -62, z: 0, elevation: 2.5, width: 62, depth: 62, height: 2, rotation: 180, color: ORANGE });
  const ids = (await ctx.mcp("get_scene")).shapes.map((shape) => shape.id);
  await ctx.mcp("jigsaw_puzzle", { ids: ids.length ? ids : [plate], columns: 4, rows: 3, tray: true });
  await ctx.wait(6000);
  await select(ctx, (await ctx.mcp("get_scene")).shapes.map((shape) => shape.id));
  await frameSelection(ctx);
  await select(ctx, []);
  await ctx.click(ctx.t("camera.zoomIn"));
  await quiet(ctx);
  await ctx.shot("jigsaw-puzzle");
};

scenes["flexi-joints"] = async (ctx) => {
  await freshEditor(ctx);
  const body = await create(ctx, { kind: "box", x: 0, z: 0, width: 110, depth: 22, height: 10, color: GREEN });
  await ctx.mcp("flexi_joints", { ids: [body] });
  await ctx.wait(4000);
  await select(ctx, [(await ctx.mcp("get_scene")).shapes?.[0]?.id]);
  await frameSelection(ctx);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("flexi-joints");
};

// Chapter 10
scenes["notes"] = async (ctx) => {
  await freshEditor(ctx);
  const { box } = await sampleParts(ctx);
  await ctx.mcp("add_note", { objectId: box, text: "M4 × 12" });
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("notes");
};

// Chapter 11
scenes["support-rib"] = async (ctx) => {
  await freshEditor(ctx);
  // A plate standing on its long edge at 45 degrees, as such a part prints; the rib goes under the face that looks down.
  const part = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 50, height: 5, rotationZ: 45, color: BLUE });
  await ctx.mcp("update_object", { id: part, elevation: (45 * Math.SQRT1_2 - 5) / 2 });
  await ctx.mcp("support_rib", { targetId: part, targetFace: "bottom" });
  await ctx.wait(2500);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("support-rib");
};

scenes["layer-view"] = async (ctx) => {
  await freshEditor(ctx);
  const ball = await create(ctx, { kind: "sphere", x: 0, z: 0, width: 50, depth: 50, height: 50, color: BLUE });
  await select(ctx, [ball]);
  await ctx.click(ctx.t("editor.tool.layerCheck"));
  await ctx.wait(4000);
  await ctx.shot("layer-view");
};

// Chapter 3
shapeScene("keyhole", { kind: "keyhole", color: ORANGE });

// Chapter 6
scenes["outward-fillet"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 30, depth: 30, height: 24, color: BLUE });
  await ctx.mcp("apply_edge_treatment", { id: box, kind: "fillet", edgeIds: "bottom", amount: 4, outward: true });
  await ctx.wait(3000);
  await select(ctx, [box]);
  await frameSelection(ctx);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("outward-fillet");
};

// Chapter 13
scenes["command-search"] = async (ctx) => {
  await freshEditor(ctx);
  await sampleParts(ctx);
  await ctx.key("k", 2);
  await ctx.wait(1500);
  await ctx.shot("command-search");
};

// New in December: a building brick with its settings, the preview mode, and text on its own curve.
scenes["building-bricks"] = async (ctx) => {
  await freshEditor(ctx);
  const plate = await create(ctx, { kind: "brick", x: 0, z: 14, brickType: "block", brickLength: 4, brickWidth: 2, brickPlates: 1, color: GREEN });
  const brick = await create(ctx, { kind: "brick", x: 0, z: -6, brickType: "block", brickLength: 4, brickWidth: 2, brickPlates: 3, color: ORANGE });
  await select(ctx, [brick]);
  await ctx.wait(2000);
  await quiet(ctx, 1500);
  await ctx.shot("building-bricks");
};

scenes["preview-mode"] = async (ctx) => {
  await freshEditor(ctx);
  await sampleParts(ctx);
  await select(ctx, []);
  await ctx.key("p", 3);
  await ctx.wait(2500);
  await ctx.shot("preview-mode");
  await ctx.key("Escape");
  await ctx.wait(800);
};

scenes["text-path"] = async (ctx) => {
  await freshEditor(ctx);
  const text = await create(ctx, { kind: "text", x: 0, z: 0, height: 3, text: "layerling", color: ORANGE });
  await ctx.mcp("update_object", { id: text, textPath: { points: [[-40, 0], [-20, 10], [0, 0], [20, -10], [40, 0]] } });
  await select(ctx, [text]);
  await ctx.click(ctx.t("view.top"));
  await ctx.wait(2500);
  await ctx.reveal(ctx.t("prop.textPath"));
  await quiet(ctx, 1500);
  await ctx.shot("text-path");
};
// December: more shapes with their settings, the handles of a shape, and the tool insert window.
shapeScene("skadis", { kind: "skadis", color: BLUE });
shapeScene("port", { kind: "port", color: ORANGE });
shapeScene("counterbore", { kind: "counterbore", color: ORANGE });
shapeScene("arch-part", { kind: "archPart", color: BLUE });

scenes["handles"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 40, depth: 30, height: 22, color: BLUE });
  await select(ctx, [box]);
  for (let step = 0; step < 2; step += 1) await ctx.click(ctx.t("camera.zoomIn"));
  await ctx.wait(1500);
  await quiet(ctx, 2000);
  await ctx.shot("handles");
};

scenes["tool-insert"] = async (ctx) => {
  await freshEditor(ctx);
  // Two shapes selected: the window offers to take their outlines as the tools.
  const { box, cylinder } = await sampleParts(ctx);
  await select(ctx, [box, cylinder]);
  await ctx.clickSelector(".shape-menu-trigger");
  await ctx.wait(1000);
  await ctx.click(ctx.t("shape.toolInsert"));
  // The window is loaded when it is first opened, which takes longer with several languages at once.
  await until(ctx, `document.body.innerText.includes(${JSON.stringify(ctx.t("toolInsert.fromSelection"))})`, "The tool insert window");
  await ctx.wait(2000);
  await ctx.shot("tool-insert");
};
// December, second batch: scaling by percent, pushing a face out, and the intersection of two bodies.
scenes["scale-percent"] = async (ctx) => {
  await freshEditor(ctx);
  const { box, cylinder } = await sampleParts(ctx);
  await select(ctx, [box, cylinder]);
  await ctx.key("k", 2);
  await ctx.wait(1000);
  await ctx.evaluate(`(() => { const input = [...document.querySelectorAll('input')].filter((candidate) => (candidate.type === 'text' || candidate.type === 'search') && candidate.getBoundingClientRect().width > 0).pop(); if (!input) return false; input.focus(); const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; setter.call(input, ${JSON.stringify(ctx.t("scalePercent.title"))}); input.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  await ctx.wait(1000);
  await ctx.key("Enter");
  await ctx.wait(2000);
  await ctx.shot("scale-percent");
};

scenes["face-tool"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 44, depth: 44, height: 18, color: BLUE });
  await select(ctx, [box]);
  await ctx.wait(1000);
  await ctx.click(ctx.t("faceTool.title"));
  await ctx.wait(1000);
  await ctx.mouse(640, 360);
  await ctx.wait(2000);
  await ctx.shot("face-tool");
};

scenes["intersect"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "box", x: -6, z: 0, width: 36, depth: 36, height: 24, color: BLUE });
  const ball = await create(ctx, { kind: "sphere", x: 8, z: 0, width: 40, depth: 40, height: 40, color: ORANGE });
  await select(ctx, [box, ball]);
  await ctx.wait(1500);
  await ctx.click(ctx.t("editor.tool.intersect"));
  await ctx.wait(3000);
  await quiet(ctx, 1500);
  await ctx.shot("intersect");
};
// Blend: a ball on a post on a plate flow into each other, with the width and the detail in the settings.
scenes["blend"] = async (ctx) => {
  await freshEditor(ctx);
  const ids = [
    await create(ctx, { kind: "box", x: 0, z: 0, width: 56, depth: 44, height: 8, color: BLUE }),
    await create(ctx, { kind: "cylinder", x: 0, z: 0, elevation: 0, width: 14, depth: 14, height: 34, color: BLUE }),
    await create(ctx, { kind: "sphere", x: 0, z: 0, elevation: 28, width: 24, depth: 24, height: 24, color: BLUE }),
  ];
  const made = await ctx.mcp("blend_objects", { ids, radius: 10 });
  await select(ctx, [made.object.id]);
  await ctx.wait(1500);
  await frameSelection(ctx);
  await ctx.reveal(ctx.t("inspector.blendRadius"));
  await quiet(ctx);
  await ctx.shot("blend");
};
// The side count of a round shape: eight sides beside a smooth cylinder, with the Sides slider in the settings.
scenes["side-count"] = async (ctx) => {
  await freshEditor(ctx);
  const rough = await create(ctx, { kind: "cylinder", x: -24, z: 0, width: 36, depth: 36, height: 26, color: ORANGE });
  await create(ctx, { kind: "cylinder", x: 24, z: 0, width: 36, depth: 36, height: 26, color: BLUE });
  await ctx.mcp("update_object", { id: rough, sides: 8 });
  await select(ctx, [rough]);
  await ctx.wait(2500);
  await ctx.reveal(ctx.t("prop.sides"));
  await quiet(ctx, 1500);
  await ctx.shot("side-count");
};

// Chapter 2: the 3D mouse in the settings, scrolled to its report for a problem. Not recorded: without a mouse it would say 0.
scenes["space-mouse-report"] = async (ctx) => {
  await freshEditor(ctx);
  await sampleParts(ctx);
  await select(ctx, []);
  await ctx.evaluate(`window.dispatchEvent(new Event("layerling:open-workspace-settings")); true`);
  await ctx.wait(1000);
  await ctx.click(ctx.t("workspace.controls"), "button, [role=tab]");
  await ctx.wait(1500);
  await ctx.evaluate(`document.querySelector(".workspace-space-mouse-report")?.scrollIntoView({ block: "center" }); true`);
  await ctx.wait(600);
  await ctx.shot("space-mouse-report");
};

// Chapter 3: the two kinds of the arrow, the curved one selected with its settings beside it.
scenes["arrow-shape"] = async (ctx) => {
  await freshEditor(ctx);
  await create(ctx, { kind: "arrow", x: 0, z: -34, color: BLUE });
  // Turned round, so that its tip points at the reader and not away behind the ring.
  const curved = await create(ctx, { kind: "arrow", x: 0, z: 8, rotation: 180, arrowStyle: "curved", color: ORANGE });
  await select(ctx, [curved]);
  await quiet(ctx);
  await ctx.shot("arrow-shape");
};

// Chapter 3: several flat shapes wrapped together, standing on the wall of one cylinder.
scenes["wrap-together"] = async (ctx) => {
  await freshEditor(ctx);
  const flat = [
    await create(ctx, { kind: "heart", x: -18, z: 0, width: 14, depth: 14, height: 2, rotation: 180, color: "#d64550" }),
    await create(ctx, { kind: "star", x: 0, z: 0, width: 17, depth: 17, height: 2, starInnerSize: 7.5, color: "#f2b705" }),
    await create(ctx, { kind: "polygon", x: 18, z: 0, width: 14, depth: 14, height: 2, color: GREEN }),
  ];
  const wrapped = await ctx.mcp("wrap_around_cylinder", { ids: flat, diameter: 50 });
  const { x, z } = wrapped.objects[0].position;
  const cylinder = await create(ctx, { kind: "cylinder", x, z, width: 50, depth: 50, height: 40, color: BLUE });
  await ctx.mcp("move_object", { id: cylinder, x, z });
  // Turned towards the view's corner, about the shared axis.
  for (const shape of wrapped.objects) await ctx.mcp("update_object", { id: shape.id, elevation: 12, rotation: 45 });
  await select(ctx, [...flat, cylinder]);
  await frameSelection(ctx);
  await select(ctx, []);
  await quiet(ctx);
  await ctx.shot("wrap-together");
};

// Chapter 8: the underside of a name tag with its cable channel.
scenes["name-tag-cable"] = async (ctx) => {
  await freshEditor(ctx);
  const text = await create(ctx, { kind: "text", x: 0, z: 0, height: 2, text: "ANNA", color: "#ffffff" });
  await ctx.mcp("layer_text", { id: text, plate: true, cable: { diameter: 5 }, layers: [
    { grow: 0, height: 1, color: "#ffffff" },
    { grow: 3, height: 7, color: BLUE },
  ] });
  await ctx.wait(2500);
  const tag = (await ctx.mcp("get_scene")).shapes?.[0]?.id;
  await select(ctx, [tag]);
  // Turned over, so its underside is seen with light on it; from below the plate's grid runs across it.
  await ctx.mcp("update_object", { id: tag, rotationX: 180 });
  await ctx.click(ctx.t("camera.focusSelection"));
  await ctx.wait(1500);
  await ctx.reveal(ctx.t("nameTag.cable"));
  await quiet(ctx, 2500);
  await ctx.shot("name-tag-cable");
};

// Chapter 9: a U channel round a corner, with the lid that is printed beside it.
scenes["u-channel-lid"] = async (ctx) => {
  await freshEditor(ctx);
  const channel = await create(ctx, { kind: "bentTube", x: 0, z: -16, color: BLUE });
  await ctx.mcp("update_object", {
    id: channel, bentTubeProfile: "uChannel", bentTubeSize: 12, bentTubeProfileWidth: 14, bentTubeWall: 2,
    bentTubeSegments: [{ length: 40, bendAngle: 60, bendRadius: 16, roll: 0 }, { length: 25, bendAngle: 0, bendRadius: 16, roll: 0 }],
  });
  await ctx.wait(1500);
  await select(ctx, [channel]);
  await ctx.click(ctx.t("prop.uChannelLid"));
  await ctx.wait(2000);
  const both = ((await ctx.mcp("get_scene")).shapes ?? []).map((shape) => shape.id);
  await ctx.mcp("update_object", { id: both.find((id) => id !== channel), color: ORANGE });
  await select(ctx, both);
  await frameSelection(ctx);
  await select(ctx, [channel]);
  await ctx.reveal(ctx.t("prop.uChannelLid"));
  await quiet(ctx, 2500);
  await ctx.shot("u-channel-lid");
};

// New shapes of December: some are plain kinds, three are library entries that only the tile places.
shapeScene("bearing", { kind: "bearing", color: "#7f8f9e" });
shapeScene("braille", { kind: "braille", brailleText: "layerling", color: BLUE });

function libraryTileScene(name, key) {
  scenes[name] = async (ctx) => {
    await freshEditor(ctx);
    await ctx.clickSelector(".shape-menu-trigger");
    await ctx.wait(1200);
    await ctx.click(ctx.t(key));
    await ctx.wait(3500);
    await frameSelection(ctx);
    await quiet(ctx);
    await ctx.shot(name);
  };
}
libraryTileScene("energy-chain", "shape.energyChain");
libraryTileScene("french-cleat", "shape.frenchCleat");
libraryTileScene("drawer-cabinet", "shape.drawerCabinet");
libraryTileScene("linear-rail", "shape.linearRail");
libraryTileScene("stepper-motor", "shape.stepperMotor");
libraryTileScene("fan", "shape.fan");
// A tyre with the rim laid in beside it from the tyre's own card.
scenes["tyre-rim"] = async (ctx) => {
  await freshEditor(ctx);
  const tyre = await create(ctx, { kind: "tyre", x: 0, z: 0, color: "#3a3f46" });
  await ctx.wait(2500);
  await select(ctx, [tyre]);
  await frameSelection(ctx);
  await ctx.clickSelector('[data-testid="wheel-add-companion"]');
  await ctx.wait(3000);
  await frameSelection(ctx);
  await quiet(ctx);
  await ctx.shot("tyre-rim");
};
// The egg in one piece with its crack behind, the two halves that screw together before it, whose settings show.
scenes["egg"] = async (ctx) => {
  await freshEditor(ctx);
  const cracked = await create(ctx, { kind: "egg", x: 0, z: -44, eggParts: "crack", color: "#4f9fd0" });
  const halves = await create(ctx, { kind: "egg", x: 0, z: 14, eggParts: "screw", color: "#e8b84a" });
  await ctx.wait(3000);
  await select(ctx, [cracked, halves]);
  await frameSelection(ctx);
  await select(ctx, [halves]);
  await ctx.reveal(ctx.t("prop.eggParts"));
  await quiet(ctx);
  await ctx.shot("egg");
};
// A hinged egg with an open Voronoi wall, open halves beside each other, its open-wall settings shown.
scenes["egg-open-wall"] = async (ctx) => {
  await freshEditor(ctx);
  const hinged = await create(ctx, { kind: "egg", x: 0, z: 0, eggParts: "hinge", eggOpenWall: true, eggPointedCeiling: false, color: "#e8b84a" });
  await ctx.wait(3000);
  await select(ctx, [hinged]);
  await frameSelection(ctx);
  await ctx.reveal(ctx.t("shell.openWall"));
  await quiet(ctx);
  await ctx.shot("egg-open-wall");
};
// The nine sections of the profile bar in two rows, their front ends to the viewer; the slotted one shows its settings.
scenes["profile-bar"] = async (ctx) => {
  await freshEditor(ctx);
  const colors = { i: "#4f9fd0", t: "#e8b84a", u: "#6fb36f", c: "#c9a27a", z: "#c97b63", l: "#8d7fc7", omega: "#d98cae", slotted: "#9aa3ab", insert: "#5fb3a8" };
  const places = { i: [-68, -44], t: [-34, -44], u: [0, -44], c: [34, -44], z: [68, -44], l: [-62, 32], omega: [-22, 32], slotted: [18, 32], insert: [56, 32] };
  const ids = [];
  for (const [type, [x, z]] of Object.entries(places)) {
    ids.push(await create(ctx, { kind: "profileBar", profileBarType: type, x, z, color: colors[type] }));
  }
  await ctx.wait(3000);
  await select(ctx, ids);
  await frameSelection(ctx);
  await select(ctx, [ids[Object.keys(places).indexOf("slotted")]]);
  await ctx.reveal(ctx.t("prop.profileBarType"));
  await quiet(ctx);
  await ctx.shot("profile-bar");
};
// The slotted extrusion with its two fillers beside it, the solid one and the strip that snaps in; the settings show their switches (Discussion #3039).
scenes["profile-bar-fillers"] = async (ctx) => {
  await freshEditor(ctx);
  const bar = await create(ctx, { kind: "profileBar", profileBarType: "slotted", x: 0, z: 0, color: "#9aa3ab" });
  const ids = async () => ((await ctx.mcp("get_scene")).shapes ?? []).map((shape) => shape.id);
  for (const [name, color, x] of [["prop.profileBarFill", "#e8b84a", 22], ["prop.profileBarSnap", "#5fb3a8", 38]]) {
    const before = new Set(await ids());
    await select(ctx, [bar]);
    await ctx.click(ctx.t(name));
    await ctx.wait(1500);
    const made = (await ids()).find((id) => !before.has(id));
    await ctx.mcp("update_object", { id: made, color, x });
  }
  await select(ctx, await ids());
  await frameSelection(ctx);
  await select(ctx, [bar]);
  await ctx.reveal(ctx.t("prop.profileBarSnap"));
  await quiet(ctx);
  await ctx.shot("profile-bar-fillers");
};
// The six corrugated sheets side by side, their section to the viewer; the Ag panel shows its settings (Discussions #2824 and #3159).
scenes["corrugated-sheet"] = async (ctx) => {
  await freshEditor(ctx);
  const colors = { wave: "#4f9fd0", trapezoid: "#c97b63", rib: "#6fb36f", rPanel: "#d9a441", agPanel: "#a983c9", seam: "#9aa3ab" };
  const pitches = { wave: 12, trapezoid: 20, rib: 30, rPanel: 30, agPanel: 30, seam: 20 };
  const places = { wave: [-66, -34], trapezoid: [0, -34], rib: [66, -34], seam: [-66, 34], rPanel: [0, 34], agPanel: [66, 34] };
  const ids = [];
  for (const [type, [x, z]] of Object.entries(places)) {
    ids.push(await create(ctx, { kind: "corrugatedSheet", corrugatedType: type, height: 5, corrugatedPitch: pitches[type], x, z, color: colors[type] }));
  }
  await ctx.wait(3000);
  await select(ctx, ids);
  await frameSelection(ctx);
  await select(ctx, [ids[5]]);
  await ctx.reveal(ctx.t("prop.corrugatedPitch"));
  await quiet(ctx);
  await ctx.shot("corrugated-sheet");
};
// The six cuts of the gemstone in two rows; the emerald one shows its settings (Discussion #3161).
scenes["gemstone"] = async (ctx) => {
  await freshEditor(ctx);
  const cuts = { round: ["#4f9fd0", 1], emerald: ["#3f9f6b", 1.4], princess: ["#c94f6d", 1], pear: ["#e8b84a", 1.5], marquise: ["#8d7fc7", 1.8], cabochon: ["#5fb3a8", 1] };
  const ids = [];
  for (const [index, [cut, [color, long]]] of Object.entries(cuts).entries()) {
    ids.push(await create(ctx, { kind: "gemstone", gemCut: cut, width: 24, depth: 24 * long, height: 10, x: -34 + (index % 3) * 34, z: index < 3 ? -28 : 26, color }));
  }
  await ctx.wait(3000);
  await select(ctx, ids);
  await frameSelection(ctx);
  await select(ctx, [ids[1]]);
  await ctx.reveal(ctx.t("prop.gemFlatBack"));
  await quiet(ctx);
  await ctx.shot("gemstone");
};
// The four turning knob grips side by side: star, wing, pointer and fluted, with the star knob's settings on the right (Discussion #3116).
scenes["turning-knob"] = async (ctx) => {
  await freshEditor(ctx);
  const starId = await create(ctx, { kind: "turningKnob", turningKnobGrip: "star", turningKnobDiameter: 40, turningKnobLobes: 6, turningKnobCollarHeight: 3.5, turningKnobCenter: "hex", turningKnobHexSize: "M6", turningKnobPocketSide: "collar", x: -48, z: -18, color: "#4f9fd0" });
  const wingId = await create(ctx, { kind: "turningKnob", turningKnobGrip: "wing", turningKnobLength: 48, turningKnobHubDiameter: 24, turningKnobCollarHeight: 3.5, turningKnobCenter: "hex", turningKnobHexSize: "M6", turningKnobPocketSide: "collar", x: 12, z: -18, color: "#e0793a" });
  const pointerId = await create(ctx, { kind: "turningKnob", turningKnobGrip: "pointer", turningKnobLength: 38, turningKnobHubDiameter: 24, turningKnobCollarHeight: 3.5, turningKnobCenter: "shaft", centerHoleSize: 6, boreForm: "d", boreFlat: 5.2, x: -38, z: 32, color: "#5aa469" });
  const flutedId = await create(ctx, { kind: "turningKnob", turningKnobGrip: "fluted", turningKnobDiameter: 38, turningKnobFlutes: 24, turningKnobFluteDepth: 1, turningKnobCollarHeight: 3.5, turningKnobCenter: "insert", turningKnobInsertSize: "M4", x: 22, z: 32, color: "#8e7cc3" });
  await ctx.wait(3000);
  await select(ctx, [starId, wingId, pointerId, flutedId]);
  await frameSelection(ctx);
  await select(ctx, [starId]);
  await ctx.reveal(ctx.t("prop.turningKnobCenter"));
  await quiet(ctx);
  await ctx.shot("turning-knob");
};
// All five shelf connector types (corner, T, cross, straight, standing 3D corner) plus an axis-parallel 3D corner with three short wooden boards in its pockets (Discussion #3181).
scenes["shelf-connector"] = async (ctx) => {
  await freshEditor(ctx);
  const cornerId = await create(ctx, { kind: "shelfConnector", shelfConnectorType: "corner", shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorBaseScrews: true, x: -96, z: -64, color: "#4a6fa5" });
  const tId = await create(ctx, { kind: "shelfConnector", shelfConnectorType: "t", shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true, x: -14, z: -68, color: "#e0793a" });
  // Axis-parallel 3D corner (default 18 mm boards, 0.4 mm clearance, 3 mm wall, 30 mm arm -> E = 54.4, b = 24.4) with three short wooden boards seated in its pockets.
  const cx = 96;
  const cz = -72;
  const wood = "#c89763";
  const boardLen = 53.9;
  const boardThick = 18;
  const corner3dBoxId = await create(ctx, { kind: "shelfConnector", shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: false, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorSideScrews: true, x: cx, z: cz, color: "#2f8f83" });
  const boardBottomId = await create(ctx, { kind: "box", x: cx + 24.25, z: cz + 24.25, elevation: 3.2, width: boardLen, depth: boardLen, height: boardThick, color: wood });
  const boardSideId = await create(ctx, { kind: "box", x: cx - 15.0, z: cz + 24.25, elevation: 24.5, width: boardThick, depth: boardLen, height: boardLen, color: wood });
  const boardBackId = await create(ctx, { kind: "box", x: cx + 24.25, z: cz - 15.0, elevation: 24.5, width: boardLen, depth: boardThick, height: boardLen, color: wood });
  const crossId = await create(ctx, { kind: "shelfConnector", shelfConnectorType: "cross", shelfConnectorBrace: "straight", shelfConnectorBraceSize: 8, shelfConnectorBaseScrews: true, x: -98, z: 32, color: "#5aa469" });
  const straightId = await create(ctx, { kind: "shelfConnector", shelfConnectorType: "straight", shelfConnectorBaseScrews: true, shelfConnectorSideScrews: true, x: -14, z: 58, color: "#8e7cc3" });
  const corner3dStandId = await create(ctx, { kind: "shelfConnector", shelfConnectorType: "corner3d", shelfConnectorStandOnCorner: true, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 8, shelfConnectorSideScrews: true, x: 84, z: 68, color: "#2f8f83" });
  await ctx.wait(3000);
  await select(ctx, [cornerId, tId, corner3dBoxId, boardBottomId, boardSideId, boardBackId, crossId, straightId, corner3dStandId]);
  await frameSelection(ctx);
  await select(ctx, [corner3dStandId]);
  await ctx.reveal(ctx.t("prop.shelfConnectorStandOnCorner"));
  await quiet(ctx);
  await ctx.shot("shelf-connector");
};
// Pipe fittings: an elbow with two sizes and a wye with three sizes (Discussion #3212).
scenes["pipe-fitting"] = async (ctx) => {
  await freshEditor(ctx);
  const elbowId = await create(ctx, {
    kind: "pipeFitting",
    pipeFittingType: "elbow",
    pipeFittingAngle: 90,
    pipeFittingEndAConnection: "socket",
    pipeFittingEndADiameter: 60,
    pipeFittingEndALength: 22,
    pipeFittingEndBConnection: "socket",
    pipeFittingEndBDiameter: 40,
    pipeFittingEndBLength: 22,
    pipeFittingWall: 2.4,
    x: -68,
    z: 0,
    color: "#5b7c99",
  });
  const wyeId = await create(ctx, {
    kind: "pipeFitting",
    pipeFittingType: "wye",
    pipeFittingAngle: 45,
    pipeFittingEndAConnection: "socket",
    pipeFittingEndADiameter: 60,
    pipeFittingEndALength: 22,
    pipeFittingEndBConnection: "socket",
    pipeFittingEndBDiameter: 50,
    pipeFittingEndBLength: 22,
    pipeFittingEndCConnection: "socket",
    pipeFittingEndCDiameter: 38,
    pipeFittingEndCLength: 22,
    pipeFittingWall: 2.4,
    x: 58,
    z: 0,
    color: "#e0793a",
  });
  await ctx.wait(2500);
  await select(ctx, [elbowId, wyeId]);
  await frameSelection(ctx);
  await select(ctx, [wyeId]);
  await ctx.reveal(ctx.t("prop.pipeFittingWall"));
  await quiet(ctx);
  await ctx.shot("pipe-fitting");
};

// Lattice tower: an assembled mast (base plate, section, top) beside single parts (Discussion #3211).
scenes["lattice-tower"] = async (ctx) => {
  await freshEditor(ctx);
  const baseId = await create(ctx, {
    kind: "latticeTower",
    towerPart: "basePlate",
    towerPlan: "triangle",
    x: -36,
    z: 0,
    elevation: 0,
    color: "#5b7c99",
  });
  const sectionId = await create(ctx, {
    kind: "latticeTower",
    towerPart: "section",
    towerPlan: "triangle",
    towerBracing: "rungs",
    towerHeight: 80,
    towerBay: 25,
    x: -36,
    z: 0,
    elevation: 3,
    color: "#4f9fd0",
  });
  const topId = await create(ctx, {
    kind: "latticeTower",
    towerPart: "top",
    towerPlan: "triangle",
    towerBracing: "rungs",
    towerHeight: 45,
    towerBay: 20,
    towerTaper: 24,
    x: -36,
    z: 0,
    elevation: 83,
    color: "#e0793a",
  });
  const squareSectionId = await create(ctx, {
    kind: "latticeTower",
    towerPart: "section",
    towerPlan: "square",
    towerBracing: "cross",
    towerHeight: 70,
    towerBay: 22,
    x: 24,
    z: -12,
    elevation: 0,
    color: "#4a9b7f",
  });
  const topPlateId = await create(ctx, {
    kind: "latticeTower",
    towerPart: "topPlate",
    towerPlan: "triangle",
    x: 24,
    z: 34,
    elevation: 0,
    color: "#d98c3f",
  });
  const spareBaseId = await create(ctx, {
    kind: "latticeTower",
    towerPart: "basePlate",
    towerPlan: "triangle",
    x: 68,
    z: 14,
    elevation: 0,
    color: "#7a8a99",
  });
  await ctx.wait(2500);
  await select(ctx, [baseId, sectionId, topId, squareSectionId, topPlateId, spareBaseId]);
  await frameSelection(ctx);
  await select(ctx, [sectionId]);
  await ctx.reveal(ctx.t("latticeTower.part"));
  await quiet(ctx);
  await ctx.shot("lattice-tower");
};
// A dome, a dish, a ring and a bean out of the one shape (Discussion #3065).
scenes["shaped-cylinder"] = async (ctx) => {
  await freshEditor(ctx);
  const base = { kind: "shapedCylinder", width: 40, depth: 40 };
  const ids = [
    await create(ctx, { ...base, x: 32, z: 32, height: 20, shapedTop: 9, color: "#4f9fd0" }),
    await create(ctx, { ...base, x: 28, z: -26, height: 10, shapedTop: -6, shapedBottomMode: "follow", color: "#e8b84a" }),
    await create(ctx, { ...base, x: -28, z: 26, height: 14, shapedTop: 3, shapedWall: 6, color: "#6fb36f" }),
    await create(ctx, { ...base, x: -26, z: -26, width: 46, depth: 34, height: 14, shapedTop: 4, shapedSide: -45, shapedWidest: 45, shapedFullness: 20, color: "#d98cae" }),
  ];
  await ctx.wait(2500);
  await select(ctx, ids);
  await frameSelection(ctx);
  await select(ctx, [ids[0]]);
  await ctx.reveal(ctx.t("prop.shapedTop"));
  await quiet(ctx);
  await ctx.shot("shaped-cylinder");
};
// A straight track, one with a flat floor, a curve and a spiral (Discussion #2919); the curve shows its settings.
scenes["marble-track"] = async (ctx) => {
  await freshEditor(ctx);
  const ids = [
    await create(ctx, { kind: "marbleTrack", x: -62, z: 62, color: "#4f9fd0" }),
    await create(ctx, { kind: "marbleTrack", x: -62, z: 24, marbleTrackFloor: "flat", color: "#e8b84a" }),
    await create(ctx, { kind: "marbleTrack", x: 45, z: 50, marbleTrackType: "curve", marbleTrackAngle: 135, marbleTrackSlope: 10, marbleTrackTurn: "right", color: "#6fb36f" }),
    await create(ctx, { kind: "marbleTrack", x: 5, z: -58, marbleTrackType: "curve", marbleTrackAngle: 990, marbleTrackRadius: 38, marbleTrackSlope: 11, color: "#d98cae" }),
  ];
  await ctx.wait(2500);
  await select(ctx, ids);
  await frameSelection(ctx);
  await select(ctx, [ids[2]]);
  await ctx.reveal(ctx.t("marbleTrack.type"));
  await quiet(ctx);
  await ctx.shot("marble-track");
};
// The snap peg is the Nordic Hook shape with its part set to Snap Peg, so it is made that way.
scenes["skadis-snap-peg"] = async (ctx) => {
  await freshEditor(ctx);
  const peg = await create(ctx, { kind: "skadis", x: 0, z: 0, skadisPart: "snapPeg", color: BLUE });
  await ctx.mcp("update_object", { id: peg, skadisPart: "snapPeg" });
  await ctx.wait(2500);
  await select(ctx, [peg]);
  await frameSelection(ctx);
  await quiet(ctx);
  await ctx.shot("skadis-snap-peg");
};

// Sections that had no picture until the thirty-fifth check.

/** Frames these parts, then selects `shown` alone (nothing by default). */
async function frameParts(ctx, ids, shown = []) {
  await select(ctx, ids);
  await frameSelection(ctx);
  await select(ctx, shown);
}

/** Opens a tool that the shape library holds, by its tile. */
async function openFromLibrary(ctx, label) {
  await ctx.clickSelector(".shape-menu-trigger");
  await ctx.wait(1200);
  await ctx.click(label);
  await ctx.wait(1500);
}

/** Clicks the picture at a place given in the editor's 1280 x 800 window, moving there first as a hand does. */
async function pickAt(ctx, x, y) {
  await ctx.mouse(x - 6, y - 4, "move");
  await ctx.mouse(x, y, "move");
  await ctx.mouse(x, y);
  await ctx.wait(1200);
}

// Chapter 2: the workplane lying on a slope, and a cylinder put onto it.
scenes["workplane-on-slope"] = async (ctx) => {
  await freshEditor(ctx);
  const ramp = await create(ctx, { kind: "box", x: 0, z: 0, width: 60, depth: 50, height: 36, color: BLUE });
  await ctx.mcp("update_object", { id: ramp, slopeSide: "front", slopeEnd: 10 });
  await ctx.wait(1500);
  await ctx.mcp("set_workplane", { id: ramp, face: "top" });
  const pin = await create(ctx, { kind: "cylinder", x: 0, z: 0, width: 16, depth: 16, height: 14, color: ORANGE });
  await ctx.wait(1500);
  await frameParts(ctx, [ramp, pin]);
  await quiet(ctx);
  await ctx.shot("workplane-on-slope");
  await ctx.mcp("set_workplane", { reset: true });
};

scenes["detail-level"] = async (ctx) => {
  await freshEditor(ctx);
  const { box } = await sampleParts(ctx, 28);
  await select(ctx, [box]);
  await ctx.click(ctx.t("detail.title"), undefined, true);
  await until(ctx, `Boolean(document.querySelector(".detail-popover"))`, "The detail level window");
  await quiet(ctx, 2000);
  await ctx.shot("detail-level");
  await ctx.key("Escape");
};

// Chapter 3
scenes["slope-and-narrow"] = async (ctx) => {
  await freshEditor(ctx);
  const sloped = await create(ctx, { kind: "box", x: -24, z: 24, width: 34, depth: 46, height: 28, color: BLUE });
  await ctx.mcp("update_object", { id: sloped, slopeSide: "front", slopeEnd: 8 });
  const boat = await create(ctx, { kind: "box", x: 26, z: -26, width: 30, depth: 64, height: 16, color: ORANGE });
  await ctx.mcp("update_object", { id: boat, narrowSide: "front", narrowEnd: 4, narrowBoth: true, narrowCurve: 0.5 });
  await ctx.wait(2500);
  await frameParts(ctx, [sloped, boat], [sloped]);
  await ctx.click(ctx.t("inspector.slope"));
  await ctx.reveal(ctx.t("prop.slopeEnd"));
  await quiet(ctx);
  await ctx.shot("slope-and-narrow");
};

scenes["vase-drawing"] = async (ctx) => {
  await freshEditor(ctx);
  const vase = await create(ctx, { kind: "vase", x: 0, z: 0, color: BLUE });
  await ctx.wait(2500);
  await select(ctx, [vase]);
  await frameSelection(ctx);
  await ctx.click(ctx.t("inspector.vaseDraw"));
  await ctx.wait(2500);
  await quiet(ctx, 2000);
  await ctx.shot("vase-drawing");
};

// The six roof types over the same house, gable to shed.
scenes["house-roofs"] = async (ctx) => {
  await freshEditor(ctx);
  const colors = { gable: "#4f9fd0", hip: "#e8b84a", halfHip: "#6fb36f", gambrel: "#c97b63", mansard: "#8d7fc7", shed: "#d98cae" };
  const ids = [];
  for (const [index, [type, color]] of Object.entries(colors).entries()) {
    // Two rows across the view: to the right is +x and -z there, towards the reader +x and +z.
    const [right, near] = [(index % 3 - 1) * 58, index < 3 ? -34 : 34];
    ids.push(await create(ctx, { kind: "houseRoof", houseRoofType: type, width: 48, depth: 40, ...(type === "shed" ? { houseRoofPitch: 22 } : {}), x: right + near, z: near - right, color }));
  }
  await ctx.wait(2500);
  await frameParts(ctx, ids);
  await ctx.click(ctx.t("camera.zoomIn"));
  await quiet(ctx);
  await ctx.shot("house-roofs");
};

scenes["model-railway-parts"] = async (ctx) => {
  await freshEditor(ctx);
  const ids = [
    await create(ctx, { kind: "cagedLadder", height: 34, ladderCageEnd: 31, x: -10, z: 10, color: "#7f8f9e" }),
    await create(ctx, { kind: "entryStairs", x: 0, z: 0, color: ORANGE }),
    await create(ctx, { kind: "gratingPlatform", x: 12, z: -12, color: BLUE }),
  ];
  await ctx.wait(2500);
  await frameParts(ctx, ids);
  await ctx.click(ctx.t("camera.zoomIn"));
  await quiet(ctx);
  await ctx.shot("model-railway-parts");
};

// Chapter 4
scenes["mirror"] = async (ctx) => {
  await freshEditor(ctx);
  const wedge = await create(ctx, { kind: "wedge", x: 0, z: 0, width: 40, depth: 30, height: 26, color: BLUE });
  await select(ctx, [wedge]);
  await frameSelection(ctx);
  await ctx.click(ctx.t("camera.zoomOut"));
  await ctx.click(ctx.t("editor.tool.mirror"));
  await until(ctx, `document.querySelectorAll(".mirror-handle").length === 3`, "The mirror arrows");
  await quiet(ctx, 2000);
  await ctx.shot("mirror");
  await ctx.key("Escape");
};

// A part on its base, see-through: the ring lies in the middle of the joint, and the part on top gets the same pocket.
scenes["magnet-pocket"] = async (ctx) => {
  await freshEditor(ctx);
  const base = await create(ctx, { kind: "box", x: 0, z: 0, width: 44, depth: 44, height: 12, color: BLUE });
  const upper = await create(ctx, { kind: "cylinder", x: 0, z: 0, elevation: 12.4, width: 28, depth: 28, height: 20, color: ORANGE });
  await ctx.mcp("update_object", { id: upper, transparent: true });
  await frameParts(ctx, [base, upper], [base]);
  await openFromLibrary(ctx, ctx.t("magnetPocket.title"));
  await until(ctx, `Boolean(document.querySelector(".magnet-pocket-panel"))`, "The magnet pocket window");
  await ctx.chooseOption("10 \u00d7 3");
  // The base's top beside the upper part first; the middle, which that part covers, by the button.
  await pickAt(ctx, 480, 555);
  await ctx.wait(1500);
  await ctx.click(ctx.t("threadInsert.center"));
  await until(ctx, `Boolean(document.querySelector(".magnet-pocket-panel .primary:not(:disabled)"))`, "The spot for the magnet");
  await ctx.mouse(300, 700, "move");
  await ctx.wait(2500);
  await ctx.shot("magnet-pocket");
};

// A ring, clicked anywhere on top: the circle takes its middle and runs through the middle of its wall.
scenes["several-holes"] = async (ctx) => {
  await freshEditor(ctx);
  const disc = await create(ctx, { kind: "cylinder", x: 0, z: 0, width: 80, depth: 80, height: 14, color: BLUE });
  const bore = await create(ctx, { kind: "cylinder", x: 0, z: 0, elevation: -3, width: 44, depth: 44, height: 20, hole: true });
  const ring = (await ctx.mcp("group_objects", { ids: [disc, bore] })).object.id;
  await frameParts(ctx, [ring], [ring]);
  await openFromLibrary(ctx, ctx.t("threadInsert.title"));
  await until(ctx, `Boolean(document.querySelector(".thread-insert-panel"))`, "The thread insert window");
  await pickAt(ctx, 480, 500);
  await ctx.wait(1500);
  await ctx.chooseOption(ctx.t("spots.arrangement.circle"));
  await until(ctx, `Boolean(document.querySelector(".thread-insert-panel .primary:not(:disabled)"))`, "The spots of the circle");
  await ctx.mouse(300, 720, "move");
  await ctx.wait(2500);
  await ctx.shot("several-holes");
};

// Chapter 6
scenes["cable-channel"] = async (ctx) => {
  await freshEditor(ctx);
  const body = await create(ctx, { kind: "box", x: 0, z: 0, width: 74, depth: 64, height: 36, color: BLUE });
  await ctx.setViewportSize(ctx.WIDTH, 980);
  try {
    await select(ctx, [body]);
    await frameSelection(ctx);
    await ctx.click(ctx.t("editor.tool.cableChannel"));
    await until(ctx, `Boolean(document.querySelector(".cable-channel-panel"))`, "The cable channel window");
    await ctx.wait(1500);
    await pickAt(ctx, 300, 560);
    await pickAt(ctx, 720, 580);
    await ctx.wait(4000);
    await ctx.shot("cable-channel");
  } finally {
    await ctx.setViewportSize(ctx.WIDTH, ctx.HEIGHT);
  }
};

scenes["delete-faces"] = async (ctx) => {
  await freshEditor(ctx);
  const box = await create(ctx, { kind: "box", x: 0, z: 0, width: 50, depth: 40, height: 20, color: BLUE });
  const boss = await create(ctx, { kind: "cylinder", x: 0, z: 0, width: 20, depth: 20, height: 32, color: BLUE });
  const group = await ctx.mcp("group_objects", { ids: [box, boss] });
  await ctx.wait(2000);
  await select(ctx, [group.object?.id ?? group.id]);
  await frameSelection(ctx);
  await ctx.click(ctx.t("editor.tool.deleteFace"));
  await ctx.wait(4000);
  await pickAt(ctx, 480, 420);
  await pickAt(ctx, 480, 340);
  await ctx.mouse(300, 660, "move");
  await ctx.wait(1500);
  await ctx.shot("delete-faces");
};

// Chapter 7: a channel swept round two corners, its sketch and the body.
scenes["sweep"] = async (ctx) => {
  await freshEditor(ctx);
  const { object } = await ctx.mcp("sweep_sketch", { path: [[-40, 25], [-40, -20], [10, -20], [40, 10]], section: { kind: "rectangle", width: 12, height: 10, wall: 2 }, color: ORANGE });
  await ctx.wait(2500);
  await frameParts(ctx, [object.id]);
  await quiet(ctx);
  await ctx.shot("sweep-body");
  await select(ctx, [object.id]);
  await ctx.click(ctx.t("inspector.editSketch"));
  await ctx.wait(3500);
  for (let step = 0; step < 3; step += 1) await ctx.click(ctx.t("sketch.zoomIn"));
  await ctx.shot("sweep-sketch");
};

// Chapter 9
scenes["knurls"] = async (ctx) => {
  await freshEditor(ctx);
  const ids = [
    await create(ctx, { kind: "knurl", x: -20, z: 20, knurlPattern: "straight", color: BLUE }),
    await create(ctx, { kind: "knurl", x: 0, z: 0, knurlPattern: "diamond", color: ORANGE }),
    await create(ctx, { kind: "knurl", x: 20, z: -20, knurlPattern: "round", color: GREEN }),
  ];
  await ctx.wait(2500);
  await frameParts(ctx, ids);
  await ctx.click(ctx.t("camera.zoomIn"));
  await quiet(ctx);
  await ctx.shot("knurls");
};

// On a box and its lid as it sits closed: the seam runs between the two pins, behind the clip.
scenes["latch"] = async (ctx) => {
  await freshEditor(ctx);
  const ids = [
    await create(ctx, { kind: "box", x: 0, z: 0, width: 46, depth: 34, height: 24, color: BLUE }),
    await create(ctx, { kind: "box", x: 0, z: 0, elevation: 24, width: 46, depth: 34, height: 15, color: GREEN }),
    await create(ctx, { kind: "latch", x: 0, z: 0, elevation: 11, color: ORANGE }),
  ];
  await ctx.wait(2000);
  const { objects } = await ctx.mcp("list_objects");
  await ctx.mcp("update_object", { id: ids[2], z: 17 + objects.find((one) => one.id === ids[2]).dimensions.depth / 2 });
  await ctx.wait(1500);
  await frameParts(ctx, ids);
  await quiet(ctx);
  await ctx.shot("latch");
};

shapeScene("vesa-plate", { kind: "vesaPlate", color: BLUE });

// Chapter 10: a pin in its bore with too little room and a second one with enough; the tight row is clicked.
scenes["clearance-check"] = async (ctx) => {
  await freshEditor(ctx);
  const plate = await create(ctx, { kind: "box", x: 0, z: 0, width: 60, depth: 34, height: 12, color: BLUE });
  const bores = [];
  for (const x of [-15, 15]) bores.push(await create(ctx, { kind: "cylinder", x, z: 0, width: 16, depth: 16, height: 12, hole: true }));
  const group = await ctx.mcp("group_objects", { ids: [plate, ...bores] });
  const base = group.object?.id ?? group.id;
  await ctx.mcp("update_object", { id: base, name: ctx.t("shape.box") });
  const pins = [
    await create(ctx, { kind: "cylinder", x: -15, z: 0, width: 15.6, depth: 15.6, height: 26, color: ORANGE, name: `${ctx.t("shape.cylinder")} 1` }),
    await create(ctx, { kind: "cylinder", x: 15, z: 0, width: 15, depth: 15, height: 26, color: GREEN, name: `${ctx.t("shape.cylinder")} 2` }),
  ];
  await ctx.wait(2000);
  await frameParts(ctx, [base, ...pins]);
  await ctx.click(ctx.t("editor.tool.clearance"));
  await until(ctx, `Boolean(document.querySelector(".clearance-row.tight"))`, "The pair that is too tight");
  await ctx.clickSelector(".clearance-row.tight");
  await ctx.wait(1500);
  await ctx.click(ctx.t("camera.zoomOut"));
  await ctx.wait(3000);
  await ctx.shot("clearance-check");
};

// A board drawn here, no photo of a real one: lying on the plate as a reference image, four standoffs on its holes.
scenes["reference-image"] = async (ctx) => {
  await freshEditor(ctx);
  const base64 = await ctx.evaluate(`(() => {
    // 85 x 56 mm at 12 pixels a millimetre.
    const canvas = document.createElement("canvas");
    canvas.width = 1020;
    canvas.height = 672;
    const pen = canvas.getContext("2d");
    pen.scale(12, 12);
    const box = (color, x, y, width, height) => { pen.fillStyle = color; pen.fillRect(x, y, width, height); };
    const dot = (color, x, y, radius) => { pen.fillStyle = color; pen.beginPath(); pen.arc(x, y, radius, 0, Math.PI * 2); pen.fill(); };
    box("#1f7a4d", 0, 0, 85, 56);
    pen.strokeStyle = "#3aa06b";
    pen.lineWidth = 0.5;
    for (let line = 0; line < 9; line += 1) {
      pen.beginPath();
      pen.moveTo(12, 14 + line * 1.4);
      pen.lineTo(26 + line, 14 + line * 1.4);
      pen.lineTo(34 + line, 24 + line * 1.4);
      pen.lineTo(66, 24 + line * 1.4);
      pen.stroke();
    }
    for (let pin = 0; pin < 20; pin += 1) for (const row of [3, 5.5]) { box("#1b1b1b", 13 + pin * 2.54, row - 1.2, 2.4, 2.4); dot("#e8c25a", 14.2 + pin * 2.54, row, 0.6); }
    box("#22262b", 27, 18, 16, 16);
    box("#22262b", 50, 20, 10, 13);
    box("#c4c9ce", 72, 12, 13, 14);
    box("#c4c9ce", 72, 31, 13, 14);
    box("#c4c9ce", 10, 48, 9, 8);
    box("#c4c9ce", 32, 46, 15, 10);
    for (const [x, y] of [[20, 40], [24, 40], [56, 44], [60, 44], [64, 44]]) box("#d8b98a", x, y, 2, 3.4);
    for (const [x, y] of [[4, 4], [81, 4], [4, 52], [81, 52]]) { dot("#e8c25a", x, y, 3); dot("#fdfbf5", x, y, 1.5); }
    return canvas.toDataURL("image/png").split(",")[1];
  })()`);
  const { object } = await ctx.mcp("reference_image", { base64, fileName: "board.png", name: ctx.t("referenceImage.title"), width: 85, x: 0, z: 0, opacity: 0.6 });
  for (const [x, z] of [[-38.5, -24], [38.5, -24], [-38.5, 24], [38.5, 24]]) await create(ctx, { kind: "tube", x, z, width: 7, depth: 7, height: 6, wallThickness: 2, color: ORANGE });
  await ctx.wait(2000);
  await frameParts(ctx, [object.id], [object.id]);
  await ctx.reveal(ctx.t("referenceImage.seeThrough"));
  await quiet(ctx);
  await ctx.shot("reference-image");
};

// Chapter 12: the drawing itself, as the SVG export writes it, shown on a page of its own.
scenes["drawing-sheet"] = async (ctx) => {
  await freshEditor(ctx);
  await ctx.mcp("rename_project", { name: { de: "Halter", ar: "حامل" }[ctx.language] ?? "Bracket" });
  const plate = await create(ctx, { kind: "box", x: 0, z: 0, width: 70, depth: 45, height: 12, color: BLUE });
  const tower = await create(ctx, { kind: "box", x: -23, z: 0, width: 24, depth: 45, height: 30, color: BLUE });
  const holes = [];
  for (const [x, z] of [[0, -13], [20, -13], [0, 13], [20, 13]]) holes.push(await create(ctx, { kind: "cylinder", x, z, width: 6, depth: 6, height: 40, hole: true }));
  // One bore from front to back through the upright part, so that two of the views have bores.
  const across = await create(ctx, { kind: "cylinder", x: -25, z: 0, width: 8, depth: 8, height: 60, hole: true });
  await ctx.mcp("update_object", { id: across, rotationX: 90, elevation: 20 - 30 });
  holes.push(across);
  const group = await ctx.mcp("group_objects", { ids: [plate, tower, ...holes] });
  await ctx.wait(2500);
  const { svg } = await ctx.mcp("export_drawing", { ids: [group.object?.id ?? group.id], format: "svg", drawingNumber: "1", revision: "A", drawnBy: "" });
  await ctx.evaluate(`(() => {
    const sheet = document.createElement("div");
    sheet.id = "guide-sheet";
    sheet.style.cssText = "position:fixed;inset:0;z-index:100000;background:#fff;display:flex;align-items:center;justify-content:center";
    sheet.innerHTML = ${JSON.stringify(svg)}.replace(/^<\\?xml[^>]*>/, "");
    const picture = sheet.querySelector("svg");
    picture.style.cssText = "height:100%;width:auto;max-width:100%";
    document.body.append(sheet);
    return true;
  })()`);
  await ctx.wait(800);
  await ctx.shot("drawing-sheet");
};

// A brick wall with loose bricks and a sphere over a corner, then the Ruin tool open on both.
scenes["ruin"] = async (ctx) => {
  await freshEditor(ctx);
  const wall = await create(ctx, { kind: "box", x: 0, z: 0, width: 80, depth: 10, height: 44, color: "#b5654a" });
  await ctx.mcp("texture_surface", { id: wall, pattern: "bricks", spacing: 8, depth: 1.2, patternPart: true, brickLoose: true });
  await ctx.wait(6000);
  const ball = await create(ctx, { kind: "sphere", x: 28, z: 0, width: 34, depth: 34, height: 34, color: ORANGE });
  const ids = (await ctx.mcp("get_scene")).shapes?.map((shape) => shape.id) ?? [];
  await select(ctx, ids.length ? ids : [wall, ball]);
  await ctx.wait(1500);
  await ctx.click(ctx.t("editor.tool.ruin"));
  await ctx.wait(5000);
  await quiet(ctx, 1500);
  await ctx.shot("ruin");
};
// A box with the Moulding tool open and all its top edges taken, so the preview shows the cornice.
scenes["moulding"] = async (ctx) => {
  await freshEditor(ctx);
  const wall = await create(ctx, { kind: "box", x: 0, z: 0, width: 50, depth: 40, height: 28, color: "#d9c7a8" });
  await select(ctx, [wall]);
  await ctx.wait(1500);
  await ctx.click(ctx.t("editor.tool.moulding"));
  await ctx.wait(2000);
  await ctx.click(ctx.t("edge.topEdges"));
  await ctx.wait(4000);
  await quiet(ctx, 1500);
  await ctx.shot("moulding");
};