// Code-drawn before/after pictures for sketch tools and view bar tools (Discussion #3140).
// Drawn on a 592x270 canvas with the same warm ground (#f6f1e7) and orange arrow (#cc7011)
// as the 3D tool pictures in guide-tool-scenes.mjs, using sketch mode's own colours and no words.
import { toolPictureName } from "./build-guide.mjs";

const WIDTH = 592;
const HEIGHT = 270;

/**
 * Shared drawing helpers injected into the browser canvas evaluator.
 * Left pane: x in [18, 258] (centre 138, 135).
 * Right pane: x in [334, 574] (centre 454, 135).
 * Arrow: centred at (296, 135).
 */
const CANVAS_PRELUDE = `
const W = ${WIDTH}, H = ${HEIGHT};
const canvas = document.createElement("canvas");
canvas.width = W; canvas.height = H;
const c = canvas.getContext("2d");
c.lineCap = "round"; c.lineJoin = "round";
c.fillStyle = "#f6f1e7";
c.fillRect(0, 0, W, H);

const LINE = "#603c17";
const ACCENT = "#ce7416";
const HANDLE = "#f08036";
const GUIDE = "#079bc6";
const RED = "#d63031";
const BLUE = "#3f8fd2";
const BLUE_DARK = "#2c6ea8";
const BLUE_LIGHT = "#6bb1e8";
const ORANGE = "#e0793a";
const ORANGE_DARK = "#b85c24";
const ORANGE_LIGHT = "#f2a069";
const GREEN = "#5aa469";
const FILL_TINT = "rgba(224, 121, 58, 0.13)";
const BLUE_TINT = "rgba(63, 143, 210, 0.16)";
const GRID = "rgba(92, 57, 20, 0.11)";

function arrow() {
  const x = W / 2, y = H / 2;
  c.fillStyle = "#cc7011";
  c.beginPath();
  c.moveTo(x - 20, y - 6); c.lineTo(x, y - 6); c.lineTo(x, y - 17); c.lineTo(x + 20, y);
  c.lineTo(x, y + 17); c.lineTo(x, y + 6); c.lineTo(x - 20, y + 6);
  c.closePath(); c.fill();
}

function grid(ox, oy, w, h, step = 22) {
  c.save();
  c.strokeStyle = GRID;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = ox; x <= ox + w; x += step) { c.moveTo(x, oy); c.lineTo(x, oy + h); }
  for (let y = oy; y <= oy + h; y += step) { c.moveTo(ox, y); c.lineTo(ox + w, y); }
  c.stroke();
  c.restore();
}

function pt(x, y, { r = 5.5, selected = false, kind = "circle", color = LINE } = {}) {
  c.save();
  c.fillStyle = selected ? "#ffb24b" : "#ffffff";
  c.strokeStyle = selected ? "#9d4d00" : color;
  c.lineWidth = selected ? 2.6 : 2.2;
  c.beginPath();
  if (kind === "diamond") {
    c.moveTo(x, y - r - 1); c.lineTo(x + r + 1, y); c.lineTo(x, y + r + 1); c.lineTo(x - r - 1, y); c.closePath();
  } else if (kind === "square") {
    c.rect(x - r, y - r, r * 2, r * 2);
  } else {
    c.arc(x, y, r, 0, Math.PI * 2);
  }
  c.fill(); c.stroke();
  c.restore();
}

function handle(px, py, hx, hy, selected = false) {
  c.save();
  c.strokeStyle = HANDLE; c.lineWidth = 2;
  c.beginPath(); c.moveTo(px, py); c.lineTo(hx, hy); c.stroke();
  c.fillStyle = selected ? HANDLE : "#ffffff";
  c.strokeStyle = selected ? "#ffffff" : HANDLE;
  c.lineWidth = 2.4;
  c.beginPath(); c.arc(hx, hy, 4.8, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore();
}

function dashed(x1, y1, x2, y2, color = GUIDE, lw = 2.2, dash = [7, 5]) {
  c.save();
  c.strokeStyle = color; c.lineWidth = lw; c.setLineDash(dash);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  c.restore();
}

function poly(pts, { close = false, fill = null, stroke = LINE, lw = 3.2, dash = null } = {}) {
  c.save();
  c.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  if (close) c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) {
    c.strokeStyle = stroke; c.lineWidth = lw;
    if (dash) c.setLineDash(dash);
    c.stroke();
  }
  c.restore();
}

function isoBox(cx, cy, wx, wy, hz, topC = BLUE_LIGHT, leftC = BLUE, rightC = BLUE_DARK) {
  const dx = wx * 0.86, dy = wx * 0.44;
  const ex = wy * 0.86, ey = wy * 0.44;
  const t0 = [cx, cy - hz - dy];
  const t1 = [cx + dx, cy - hz];
  const t2 = [cx + dx - ex, cy - hz + ey];
  const t3 = [cx - ex, cy - hz - dy + ey];
  const b1 = [t1[0], t1[1] + hz];
  const b2 = [t2[0], t2[1] + hz];
  const b3 = [t3[0], t3[1] + hz];
  poly([t0, t1, t2, t3], { close: true, fill: topC, stroke: null });
  poly([t3, t2, b2, b3], { close: true, fill: leftC, stroke: null });
  poly([t2, t1, b1, b2], { close: true, fill: rightC, stroke: null });
  return { t0, t1, t2, t3, b1, b2, b3 };
}
`;

function diagramScene(id, body) {
  return [toolPictureName(id), async (ctx) => {
    if (ctx.language !== "en") return;
    const dataUrl = await ctx.evaluate(`(() => {
      ${CANVAS_PRELUDE}
      arrow();
      ${body}
      return canvas.toDataURL("image/webp", 0.86);
    })()`);
    ctx.save(toolPictureName(id), dataUrl);
  }];
}

export const diagramScenes = Object.fromEntries([
  // --- Sketch drawing tools ---
  diagramScene("sketch-line", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    const L = [[60, 196], [116, 74], [218, 134]];
    dashed(L[1][0], L[1][1], L[2][0], L[2][1], ACCENT, 2.5);
    poly(L.slice(0, 2), { stroke: LINE, lw: 3.5 });
    pt(L[0][0], L[0][1], { kind: "diamond" });
    pt(L[1][0], L[1][1], { kind: "diamond" });
    pt(L[2][0], L[2][1], { selected: true });
    const R = [[376, 196], [432, 74], [534, 134], [486, 206]];
    poly(R, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.5 });
    R.forEach(([x, y]) => pt(x, y, { kind: "diamond" }));
  `),

  diagramScene("sketch-arc", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: 3 points with dashed arc preview
    c.save(); c.strokeStyle = ACCENT; c.lineWidth = 2.6; c.setLineDash([7, 5]);
    c.beginPath(); c.arc(138, 178, 92, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.restore();
    pt(56, 136, { kind: "diamond" });
    pt(220, 136, { kind: "diamond" });
    pt(138, 86, { selected: true });
    // Right: solid arc with endpoints
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.8;
    c.beginPath(); c.arc(454, 178, 92, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); c.restore();
    pt(372, 136, { kind: "diamond" });
    pt(536, 136, { kind: "diamond" });
  `),

  diagramScene("sketch-bezier", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: dragging handles on a point
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(56, 198); c.bezierCurveTo(64, 96, 128, 72, 180, 118); c.stroke(); c.restore();
    handle(180, 118, 130, 82, false);
    handle(180, 118, 230, 154, true);
    pt(56, 198); pt(180, 118, { selected: true });
    // Right: completed S-curve with handles
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(368, 198);
    c.bezierCurveTo(376, 92, 434, 68, 466, 126);
    c.bezierCurveTo(498, 184, 542, 162, 548, 74);
    c.stroke(); c.restore();
    handle(466, 126, 434, 72, false);
    handle(466, 126, 498, 180, false);
    pt(368, 198); pt(466, 126); pt(548, 74);
  `),

  diagramScene("sketch-smooth", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    const L = [[54, 188], [102, 82], [164, 182], [220, 86]];
    poly(L, { stroke: ACCENT, lw: 2, dash: [5, 5] });
    L.forEach(([x, y], i) => pt(x, y, { selected: i === 3 }));
    const R = [[370, 188], [418, 82], [480, 182], [536, 86]];
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.6;
    c.beginPath(); c.moveTo(370, 188);
    c.bezierCurveTo(382, 120, 400, 82, 418, 82);
    c.bezierCurveTo(444, 82, 456, 182, 480, 182);
    c.bezierCurveTo(504, 182, 520, 130, 536, 86);
    c.stroke(); c.restore();
    R.forEach(([x, y]) => pt(x, y));
  `),

  diagramScene("sketch-freehand", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: hand-drawn orange wobbly stroke
    c.save(); c.strokeStyle = ACCENT; c.lineWidth = 3.2;
    c.beginPath();
    const raw = [[54,180],[68,142],[82,110],[102,84],[124,78],[144,96],[158,128],[172,158],[194,164],[216,144],[228,104]];
    raw.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.stroke(); c.restore();
    // Right: cleaned smooth curve with few points
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(370, 180);
    c.bezierCurveTo(386, 108, 416, 74, 444, 82);
    c.bezierCurveTo(474, 92, 482, 168, 514, 164);
    c.bezierCurveTo(532, 160, 540, 132, 546, 102);
    c.stroke(); c.restore();
    pt(370, 180); pt(444, 82); pt(514, 164); pt(546, 102);
  `),

  diagramScene("sketch-construction", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: dashed blue construction cross
    dashed(48, 135, 228, 135, GUIDE, 2.8, [9, 6]);
    dashed(138, 48, 138, 222, GUIDE, 2.8, [9, 6]);
    c.save(); c.strokeStyle = GUIDE; c.lineWidth = 2.4;
    c.beginPath(); c.arc(138, 135, 11, 0, Math.PI * 2); c.stroke(); c.restore();
    // Right: circle + outline snapped to construction crossing
    dashed(364, 135, 544, 135, GUIDE, 2.2, [8, 6]);
    dashed(454, 48, 454, 222, GUIDE, 2.2, [8, 6]);
    poly([[398, 86], [510, 86], [510, 184], [398, 184]], { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    c.save(); c.fillStyle = "#f6f1e7"; c.strokeStyle = LINE; c.lineWidth = 3.2;
    c.beginPath(); c.arc(454, 135, 28, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
    pt(454, 135, { color: GUIDE });
  `),

  diagramScene("sketch-from-middle", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: click middle point and drag to one side
    dashed(138, 135, 214, 95, ACCENT, 2.6, [6, 5]);
    pt(138, 135, { selected: true });
    pt(214, 95, { color: ACCENT });
    // Right: symmetric line grown equally to both sides
    poly([[378, 175], [454, 135], [530, 95]], { stroke: LINE, lw: 3.8 });
    pt(378, 175, { kind: "diamond" });
    pt(454, 135, { selected: true });
    pt(530, 95, { kind: "diamond" });
  `),

  diagramScene("sketch-bezier-split", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: smooth point with aligned handles
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(52, 196); c.bezierCurveTo(68, 108, 92, 92, 138, 92);
    c.bezierCurveTo(184, 92, 208, 108, 224, 196);
    c.stroke(); c.restore();
    handle(138, 92, 82, 92, false);
    handle(138, 92, 194, 92, false);
    pt(138, 92, { selected: true });
    // Right: split handles -> sharp cusp with square point
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(368, 196); c.bezierCurveTo(380, 128, 412, 84, 454, 118);
    c.bezierCurveTo(496, 84, 528, 128, 540, 196);
    c.stroke(); c.restore();
    handle(454, 118, 412, 74, false);
    handle(454, 118, 496, 74, true);
    pt(454, 118, { selected: true, kind: "square" });
  `),

  diagramScene("sketch-import-svg", `
    // Left: clean document sheet with vector curve icon
    c.save();
    c.fillStyle = "#ffffff"; c.strokeStyle = "#b8a993"; c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(76, 46); c.lineTo(170, 46); c.lineTo(202, 78); c.lineTo(202, 224); c.lineTo(76, 224); c.closePath();
    c.fill(); c.stroke();
    c.beginPath(); c.moveTo(170, 46); c.lineTo(170, 78); c.lineTo(202, 78); c.stroke();
    c.strokeStyle = BLUE; c.lineWidth = 4;
    c.beginPath(); c.moveTo(104, 180); c.bezierCurveTo(104, 108, 174, 108, 174, 180); c.closePath(); c.stroke();
    c.restore();
    // Right: imported into sketch grid as editable outline with points & handles
    grid(342, 26, 224, 218);
    c.save(); c.fillStyle = FILL_TINT; c.strokeStyle = LINE; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(392, 188); c.bezierCurveTo(392, 80, 516, 80, 516, 188); c.closePath();
    c.fill(); c.stroke(); c.restore();
    handle(392, 188, 392, 112, false);
    handle(516, 188, 516, 112, false);
    pt(392, 188, { selected: true });
    pt(516, 188, { selected: true });
  `),

  diagramScene("sketch-add-shape", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: miniature palette of shapes (rect, circle, hex)
    c.save(); c.strokeStyle = ACCENT; c.lineWidth = 2.6; c.fillStyle = "rgba(255,255,255,0.85)";
    c.fillRect(54, 64, 52, 40); c.strokeRect(54, 64, 52, 40);
    c.beginPath(); c.arc(178, 84, 24, 0, Math.PI * 2); c.fill(); c.stroke();
    const star = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 36 : 16;
      star.push([138 + Math.cos(a) * r, 178 + Math.sin(a) * r]);
    }
    poly(star, { close: true, fill: FILL_TINT, stroke: ACCENT, lw: 2.8 });
    c.restore();
    // Right: placed editable star outline with corner points
    const starR = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 78 : 34;
      starR.push([454 + Math.cos(a) * r, 138 + Math.sin(a) * r]);
    }
    poly(starR, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    starR.forEach(([x, y]) => pt(x, y, { r: 4.4, kind: "diamond" }));
  `),

  diagramScene("sketch-select", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: unselected shape
    const L = [[74, 86], [194, 86], [194, 184], [74, 184]];
    poly(L, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.2 });
    L.forEach(([x, y]) => pt(x, y, { kind: "diamond" }));
    // Right: selected with bounding frame + resize handles
    const R = [[398, 86], [510, 86], [510, 184], [398, 184]];
    poly(R, { close: true, fill: "rgba(255, 178, 75, 0.22)", stroke: "#9d4d00", lw: 3.5 });
    poly([[384, 72], [524, 72], [524, 198], [384, 198]], { close: true, stroke: GUIDE, lw: 1.8, dash: [6, 4] });
    [[384,72],[454,72],[524,72],[524,135],[524,198],[454,198],[384,198],[384,135]].forEach(([x,y]) => pt(x, y, { r: 4.5, kind: "square", color: GUIDE }));
  `),

  diagramScene("sketch-image", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: faint template picture card with mountain/leaf silhouette
    const drawPhoto = (ox, oy, alpha) => {
      c.save(); c.globalAlpha = alpha;
      c.fillStyle = "#d9cfc0"; c.strokeStyle = "#9c8d77"; c.lineWidth = 2;
      c.fillRect(ox, oy, 152, 128); c.strokeRect(ox, oy, 152, 128);
      c.fillStyle = "#7ea8be";
      c.beginPath(); c.arc(ox + 114, oy + 34, 16, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#6c8b68";
      c.beginPath(); c.moveTo(ox + 12, oy + 116); c.lineTo(ox + 58, oy + 46); c.lineTo(ox + 98, oy + 88); c.lineTo(ox + 122, oy + 62); c.lineTo(ox + 142, oy + 116); c.closePath(); c.fill();
      c.restore();
    };
    drawPhoto(62, 71, 0.78);
    // Right: faded template with traced sketch outline on top
    drawPhoto(378, 71, 0.35);
    const traced = [[390, 187], [436, 117], [476, 159], [500, 133], [520, 187]];
    poly(traced, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    traced.forEach(([x, y]) => pt(x, y, { r: 4.8, kind: "diamond" }));
  `),

  diagramScene("sketch-refine", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: plain rectangle with click spot on top edge
    const L = [[66, 94], [210, 94], [210, 186], [66, 186]];
    poly(L, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    L.forEach(([x, y]) => pt(x, y, { kind: "diamond" }));
    c.save(); c.strokeStyle = ACCENT; c.lineWidth = 2.6;
    c.beginPath(); c.arc(138, 94, 11, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(133, 94); c.lineTo(143, 94); c.moveTo(138, 89); c.lineTo(138, 99); c.stroke(); c.restore();
    // Right: added point pulled up into a roof peak
    const R = [[382, 110], [454, 60], [526, 110], [526, 192], [382, 192]];
    poly(R, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    R.forEach(([x, y], i) => pt(x, y, { kind: "diamond", selected: i === 1 }));
  `),

  diagramScene("sketch-chamfer", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    const L = [[72, 74], [204, 74], [204, 196], [72, 196]];
    poly(L, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.6 });
    L.forEach(([x, y], i) => pt(x, y, { kind: "diamond", selected: i === 0 }));
    const R = [[432, 74], [520, 74], [520, 196], [388, 196], [388, 118]];
    dashed(388, 118, 388, 74, GUIDE, 1.8, [5, 4]);
    dashed(388, 74, 432, 74, GUIDE, 1.8, [5, 4]);
    poly(R, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.6 });
    poly([[388, 118], [432, 74]], { stroke: ACCENT, lw: 4 });
    pt(388, 118, { selected: true, kind: "diamond" });
    pt(432, 74, { selected: true, kind: "diamond" });
    pt(520, 74, { kind: "diamond" }); pt(520, 196, { kind: "diamond" }); pt(388, 196, { kind: "diamond" });
  `),

  diagramScene("sketch-fillet", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    const L = [[72, 74], [204, 74], [204, 196], [72, 196]];
    poly(L, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.6 });
    L.forEach(([x, y], i) => pt(x, y, { kind: "diamond", selected: i === 0 }));
    dashed(388, 122, 388, 74, GUIDE, 1.8, [5, 4]);
    dashed(388, 74, 436, 74, GUIDE, 1.8, [5, 4]);
    c.save(); c.fillStyle = FILL_TINT; c.strokeStyle = LINE; c.lineWidth = 3.6;
    c.beginPath(); c.moveTo(436, 74); c.lineTo(520, 74); c.lineTo(520, 196); c.lineTo(388, 196); c.lineTo(388, 122);
    c.arc(436, 122, 48, Math.PI, Math.PI * 1.5); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = ACCENT; c.lineWidth = 4.2;
    c.beginPath(); c.arc(436, 122, 48, Math.PI, Math.PI * 1.5); c.stroke(); c.restore();
    pt(388, 122, { selected: true }); pt(436, 74, { selected: true });
    pt(520, 74, { kind: "diamond" }); pt(520, 196, { kind: "diamond" }); pt(388, 196, { kind: "diamond" });
  `),

  diagramScene("sketch-erase", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: hexagon with one side highlighted red
    const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, i) => [cx + Math.cos(i * Math.PI / 3) * r, cy + Math.sin(i * Math.PI / 3) * r]);
    const L = hex(138, 135, 74);
    poly(L, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    poly([L[4], L[5]], { stroke: RED, lw: 4.6 });
    L.forEach(([x, y]) => pt(x, y, { kind: "diamond" }));
    // Right: hexagon with that side gone
    const R = hex(454, 135, 74);
    poly([R[5], R[0], R[1], R[2], R[3], R[4]], { stroke: LINE, lw: 3.4 });
    R.forEach(([x, y], i) => pt(x, y, { kind: "diamond", color: (i === 4 || i === 5) ? RED : LINE }));
  `),

  diagramScene("sketch-mirror", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: half bracket left of dashed mirror axis
    dashed(166, 44, 166, 226, GUIDE, 2.4, [8, 5]);
    const halfL = [[166, 68], [94, 68], [68, 118], [108, 152], [86, 202], [166, 202]];
    poly(halfL, { stroke: LINE, lw: 3.5 });
    halfL.forEach(([x, y]) => pt(x, y, { r: 4.6, kind: "diamond" }));
    // Right: mirrored symmetric closed outline
    dashed(454, 44, 454, 226, GUIDE, 2, [8, 5]);
    const fullR = [[454, 68], [398, 68], [376, 118], [408, 152], [390, 202], [454, 202], [518, 202], [500, 152], [532, 118], [510, 68]];
    poly(fullR, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.5 });
    fullR.forEach(([x, y]) => pt(x, y, { r: 4.2, kind: "diamond" }));
  `),

  diagramScene("sketch-stroke", `
    grid(26, 26, 224, 218);
    grid(342, 26, 224, 218);
    // Left: thin open S-curve
    c.save(); c.strokeStyle = LINE; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(64, 192); c.bezierCurveTo(64, 80, 212, 190, 212, 78); c.stroke(); c.restore();
    pt(64, 192); pt(212, 78);
    // Right: thickened ribbon stroke body
    c.save();
    c.strokeStyle = ORANGE; c.lineWidth = 26; c.lineCap = "round";
    c.beginPath(); c.moveTo(380, 192); c.bezierCurveTo(380, 80, 528, 190, 528, 78); c.stroke();
    c.strokeStyle = LINE; c.lineWidth = 2; c.setLineDash([5, 5]);
    c.beginPath(); c.moveTo(380, 192); c.bezierCurveTo(380, 80, 528, 190, 528, 78); c.stroke();
    c.restore();
  `),

  diagramScene("sketch-finish", `
    grid(26, 26, 224, 218);
    // Exact same L outline in [0, 1] x [0, 1] coordinates (u right, v down in 2D)
    const Luv = [[0, 0], [0.46, 0], [0.46, 0.54], [1, 0.54], [1, 1], [0, 1]];
    // Left: flat L-shaped sketch outline
    const L2d = Luv.map(([u, v]) => [68 + u * 140, 66 + v * 140]);
    poly(L2d, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    L2d.forEach(([x, y]) => pt(x, y, { r: 4.5, kind: "diamond" }));
    // Right: exact same L extruded into one seamless 3D solid
    const ox = 456, oy = 148, S = 116, H3 = 44;
    const iso = (u, v, z) => [
      ox + (u - 0.5) * S * 0.86 - (v - 0.5) * S * 0.86,
      oy + (u - 0.5) * S * 0.44 + (v - 0.5) * S * 0.44 - z,
    ];
    const top = Luv.map(([u, v]) => iso(u, v, H3));
    const bot = Luv.map(([u, v]) => iso(u, v, 0));
    const wall = (i, j, fill) => poly([top[i], top[j], bot[j], bot[i]], { close: true, fill, stroke: BLUE_DARK, lw: 1.4 });
    // Visible front/side walls of the L:
    // inner vertical leg (1->2, faces +u -> right-facing dark)
    wall(1, 2, BLUE_DARK);
    // inner horizontal step (2->3, faces -v -> hidden from front-bottom)
    // right end of lower arm (3->4, faces +u -> right-facing dark)
    wall(3, 4, BLUE_DARK);
    // front face of lower arm (4->5, faces +v -> front-left medium blue)
    wall(4, 5, BLUE);
    // Seamless single L top face
    poly(top, { close: true, fill: BLUE_LIGHT, stroke: BLUE_DARK, lw: 1.4 });
  `),

  diagramScene("sketch-extrude", `
    grid(26, 26, 224, 218);
    // Left: flat rounded-corner outline
    poly([[74, 86], [202, 86], [202, 184], [74, 184]], { close: true, fill: BLUE_TINT, stroke: LINE, lw: 3.4 });
    [[74,86],[202,86],[202,184],[74,184]].forEach(([x, y]) => pt(x, y, { kind: "diamond" }));
    // Right: pulled upward 3D prism + upward arrow
    isoBox(454, 186, 82, 66, 74, BLUE_LIGHT, BLUE, BLUE_DARK);
    c.save(); c.strokeStyle = ACCENT; c.fillStyle = ACCENT; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(454, 72); c.lineTo(454, 34); c.stroke();
    c.beginPath(); c.moveTo(454, 26); c.lineTo(445, 42); c.lineTo(463, 42); c.closePath(); c.fill();
    c.restore();
  `),

  diagramScene("sketch-revolve", `
    grid(26, 26, 224, 218);
    // Shared exact profile: [radius, y] from top (y=72) to bottom (y=204), closed against axis r=0 (solid!)
    const knots = [
      [34, 72],
      [56, 108],
      [32, 152],
      [52, 204],
    ];
    // Left: axis + solid half profile to its left
    const axisX = 186;
    dashed(axisX, 42, axisX, 228, GUIDE, 2.8, [9, 5]);
    const prof = [[axisX, 72], ...knots.map(([r, y]) => [axisX - r, y]), [axisX, 204]];
    poly(prof, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    prof.forEach(([x, y]) => pt(x, y, { r: 4.3, kind: "diamond" }));
    // Right: exact solid body of revolution matching the same [radius, y] knots
    const cx = 454, tilt = 0.28;
    const drawBand = (rTop, yTop, rBot, yBot, shade) => {
      const g = c.createLinearGradient(cx - Math.max(rTop, rBot), 0, cx + Math.max(rTop, rBot), 0);
      if (shade === "up") {
        g.addColorStop(0, "#2f74b0"); g.addColorStop(0.35, "#7cc0f2"); g.addColorStop(0.72, BLUE); g.addColorStop(1, BLUE_DARK);
      } else {
        g.addColorStop(0, "#225888"); g.addColorStop(0.35, "#59a1db"); g.addColorStop(0.72, "#2f74b0"); g.addColorStop(1, "#1c4a73");
      }
      c.save();
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(cx, yTop, rTop, rTop * tilt, 0, Math.PI, 0, true);
      c.lineTo(cx + rBot, yBot);
      c.ellipse(cx, yBot, rBot, rBot * tilt, 0, 0, Math.PI, false);
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(31, 82, 128, 0.55)";
      c.lineWidth = 1.4;
      c.stroke();
      c.restore();
    };
    // Draw from bottom to top so upper solid rims overlap cleanly
    drawBand(knots[2][0], knots[2][1], knots[3][0], knots[3][1], "up");
    drawBand(knots[1][0], knots[1][1], knots[2][0], knots[2][1], "down");
    drawBand(knots[0][0], knots[0][1], knots[1][0], knots[1][1], "up");
    // Solid flat top cap (filled BLUE_LIGHT, not hollow!)
    c.save();
    c.fillStyle = BLUE_LIGHT;
    c.strokeStyle = BLUE_DARK;
    c.lineWidth = 1.8;
    c.beginPath();
    c.ellipse(cx, knots[0][1], knots[0][0], knots[0][0] * tilt, 0, 0, Math.PI * 2);
    c.fill(); c.stroke();
    c.restore();
  `),

  diagramScene("sketch-sweep", `
    grid(26, 26, 224, 218);
    // Left: filled circular cross-section + dashed curved path
    c.save(); c.strokeStyle = GUIDE; c.lineWidth = 3; c.setLineDash([8, 6]);
    c.beginPath(); c.moveTo(86, 198); c.bezierCurveTo(86, 100, 134, 86, 214, 86); c.stroke(); c.restore();
    c.save(); c.fillStyle = FILL_TINT; c.strokeStyle = LINE; c.lineWidth = 3.2;
    c.beginPath(); c.arc(86, 198, 22, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
    // Right: swept solid 3D elbow rod with solid end face
    c.save();
    c.strokeStyle = BLUE_DARK; c.lineWidth = 42; c.lineCap = "butt";
    c.beginPath(); c.moveTo(396, 204); c.bezierCurveTo(396, 106, 444, 92, 528, 92); c.stroke();
    c.strokeStyle = BLUE; c.lineWidth = 36;
    c.beginPath(); c.moveTo(396, 204); c.bezierCurveTo(396, 106, 444, 92, 528, 92); c.stroke();
    c.strokeStyle = BLUE_LIGHT; c.lineWidth = 12;
    c.beginPath(); c.moveTo(390, 202); c.bezierCurveTo(390, 102, 438, 86, 528, 86); c.stroke();
    // Solid flat end face at the right end (light blue solid disc, not dark hollow bore)
    c.fillStyle = BLUE_LIGHT; c.strokeStyle = BLUE_DARK; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(528, 92, 9, 20.5, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    // Solid bottom cap for clean finish
    c.fillStyle = BLUE_DARK;
    c.beginPath(); c.ellipse(396, 204, 20.5, 6, 0, 0, Math.PI); c.fill();
    c.restore();
  `),

  // --- Mesh simplify (wireframe triangles: dense -> coarse) ---
  diagramScene("simplify", `
    const drawMesh = (cx, cy, r, rings, segs) => {
      c.save();
      c.fillStyle = BLUE_LIGHT;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
      // Shade gradient
      const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, BLUE_LIGHT); g.addColorStop(0.65, BLUE); g.addColorStop(1, BLUE_DARK);
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
      // Clip to sphere and draw wireframe triangles
      c.clip();
      c.strokeStyle = "rgba(255,255,255,0.68)";
      c.lineWidth = rings > 6 ? 1.0 : 1.7;
      const pts = [];
      for (let i = 0; i <= rings; i++) {
        const lat = -Math.PI / 2 + (i / rings) * Math.PI;
        const row = [];
        const y = cy + Math.sin(lat) * r;
        const rr = Math.cos(lat) * r;
        for (let j = 0; j <= segs; j++) {
          const lon = -Math.PI / 2 + (j / segs) * Math.PI;
          row.push([cx + Math.sin(lon) * rr, y]);
        }
        pts.push(row);
      }
      c.beginPath();
      for (let i = 0; i < rings; i++) {
        for (let j = 0; j < segs; j++) {
          const a = pts[i][j], b = pts[i][j + 1], d = pts[i + 1][j], e = pts[i + 1][j + 1];
          c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(e[0], e[1]); c.lineTo(d[0], d[1]); c.closePath();
          c.moveTo(a[0], a[1]); c.lineTo(e[0], e[1]);
        }
      }
      c.stroke();
      c.restore();
    };
    drawMesh(138, 135, 86, 12, 12);
    drawMesh(454, 135, 86, 4, 4);
  `),

  // --- View bar tools (only where a picture helps) ---
  diagramScene("view-projection", `
    // Same cube, exact same orientation (yaw 34 deg, pitch 24 deg): left perspective (converging), right orthographic (parallel)
    const yaw = 0.60, pitch = 0.42;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cam = (x, y, z) => {
      const rx = x * cy + z * sy;
      const rz = -x * sy + z * cy;
      const ry = y * cp - rz * sp;
      const d = y * sp + rz * cp;
      return [rx, ry, d];
    };
    const makeCube = (cx, cy0, persp) => {
      const dist = 4.3;
      const scale = persp ? 185 : 52;
      const P = (x, y, z) => {
        const [rx, ry, d] = cam(x, y, z);
        const f = persp ? scale / (dist - d) : scale;
        return [cx + rx * f, cy0 - ry * f];
      };
      // Cube corners: x in [-1,1], y in [-1,1] (up), z in [-1,1] (towards viewer)
      const fbl = P(-1, -1,  1), fbr = P( 1, -1,  1), ftl = P(-1,  1,  1), ftr = P( 1,  1,  1);
      const bbl = P(-1, -1, -1), bbr = P( 1, -1, -1), btl = P(-1,  1, -1), btr = P( 1,  1, -1);
      // Visible faces: top (ftl, ftr, btr, btl), front (fbl, fbr, ftr, ftl), right (fbr, bbr, btr, ftr) — wait: with +yaw we see left (-x) and front (+z)
      // Check x of bbl vs fbr: rotate(1,0,0) -> (cy, 0, -sy), rotate(0,0,1) -> (sy, 0, cy). So +x is right-back, +z is right-front; -x is left-front!
      // Visible faces: top (y=+1), front (z=+1), left (x=-1)
      poly([ftl, ftr, btr, btl], { close: true, fill: BLUE_LIGHT, stroke: BLUE_DARK, lw: 1.8 });
      poly([fbl, fbr, ftr, ftl], { close: true, fill: BLUE_DARK, stroke: BLUE_DARK, lw: 1.8 });
      poly([bbl, fbl, ftl, btl], { close: true, fill: BLUE, stroke: BLUE_DARK, lw: 1.8 });
      return { fbl, fbr, ftl, ftr, bbl, bbr, btl, btr };
    };
    const ext = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    // Left: perspective cube with converging guide rays along the -z receding edges
    const L = makeCube(146, 146, true);
    const l1 = ext(L.ftl, L.btl, 1.95);
    const l2 = ext(L.ftr, L.btr, 1.95);
    const l3 = ext(L.fbl, L.bbl, 1.95);
    dashed(L.btl[0], L.btl[1], l1[0], l1[1], ACCENT, 1.8, [5, 4]);
    dashed(L.btr[0], L.btr[1], l2[0], l2[1], ACCENT, 1.8, [5, 4]);
    dashed(L.bbl[0], L.bbl[1], l3[0], l3[1], ACCENT, 1.8, [5, 4]);
    // Right: orthographic cube with strictly parallel guide rays along the same -z edges
    const R = makeCube(466, 146, false);
    const r1 = ext(R.ftl, R.btl, 1.75);
    const r2 = ext(R.ftr, R.btr, 1.75);
    const r3 = ext(R.fbl, R.bbl, 1.75);
    dashed(R.btl[0], R.btl[1], r1[0], r1[1], ACCENT, 1.8, [5, 4]);
    dashed(R.btr[0], R.btr[1], r2[0], r2[1], ACCENT, 1.8, [5, 4]);
    dashed(R.bbl[0], R.bbl[1], r3[0], r3[1], ACCENT, 1.8, [5, 4]);
  `),

  diagramScene("view-section", `
    // Isometric projection: u along front-right, v along back-right, z up
    const proj = (ox, oy, u, v, z) => [ox + (u - v) * 0.86, oy + (u + v) * 0.44 - z];
    // Left: solid closed box (u in [0, 84], v in [0, 84], z in [0, 76]) with dashed section plane across the middle
    const oxL = 138, oyL = 148;
    const PL = (u, v, z) => proj(oxL, oyL, u - 42, v - 42, z - 38);
    // Visible faces of closed box: top (z=76), front-left (v=84), front-right (u=84)
    poly([PL(0,0,76), PL(84,0,76), PL(84,84,76), PL(0,84,76)], { close: true, fill: BLUE_LIGHT, stroke: BLUE_DARK, lw: 1.6 });
    poly([PL(0,84,76), PL(84,84,76), PL(84,84,0), PL(0,84,0)], { close: true, fill: BLUE, stroke: BLUE_DARK, lw: 1.6 });
    poly([PL(84,84,76), PL(84,0,76), PL(84,0,0), PL(84,84,0)], { close: true, fill: BLUE_DARK, stroke: BLUE_DARK, lw: 1.6 });
    // Section plane indicator on left box at v = 42
    dashed(PL(-16, 42, 76)[0], PL(-16, 42, 76)[1], PL(100, 42, 76)[0], PL(100, 42, 76)[1], GUIDE, 2.6, [7, 5]);
    dashed(PL(84, 42, 76)[0], PL(84, 42, 76)[1], PL(84, 42, -10)[0], PL(84, 42, -10)[1], GUIDE, 2.6, [7, 5]);

    // Right: same box cut at v = 42 (near half v in [42, 84] is GONE), revealing hatched cut face & open 3D cavity inside!
    const oxR = 458, oyR = 148;
    const PR = (u, v, z) => proj(oxR, oyR, u - 42, v - 42, z - 38);
    // Outer top (v in [0, 42]) and outer right side (u = 84, v in [0, 42])
    poly([PR(0,0,76), PR(84,0,76), PR(84,42,76), PR(0,42,76)], { close: true, fill: BLUE_LIGHT, stroke: BLUE_DARK, lw: 1.6 });
    poly([PR(84,42,76), PR(84,0,76), PR(84,0,0), PR(84,42,0)], { close: true, fill: BLUE_DARK, stroke: BLUE_DARK, lw: 1.6 });

    // Open 3D cavity inside (u in [18, 66], v in [10, 42], z in [16, 60]), clipped cleanly to the cut opening!
    const outerCut = [PR(0,42,76), PR(84,42,76), PR(84,42,0), PR(0,42,0)];
    const innerCut = [PR(18,42,60), PR(66,42,60), PR(66,42,16), PR(18,42,16)];
    c.save();
    c.beginPath();
    innerCut.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    c.closePath();
    c.clip();
    // Fill cavity background with deep back-wall shade, then draw left inner wall (u=18) and floor (z=16)
    poly(innerCut, { close: true, fill: "#1b3a57", stroke: null });
    poly([PR(18,10,60), PR(18,42,60), PR(18,42,16), PR(18,10,16)], { close: true, fill: "#2a5d8a", stroke: "#13293d", lw: 1.4 });
    poly([PR(18,10,16), PR(66,10,16), PR(66,42,16), PR(18,42,16)], { close: true, fill: "#3e7bb0", stroke: "#13293d", lw: 1.4 });
    c.restore();

    // Hatched orange cut face at v = 42 with the cavity punched out (evenodd fill + clip!)
    const traceCutRing = () => {
      c.beginPath();
      outerCut.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
      c.closePath();
      innerCut.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
      c.closePath();
    };
    c.save();
    traceCutRing();
    c.fillStyle = ORANGE_LIGHT;
    c.fill("evenodd");
    c.clip("evenodd");
    c.strokeStyle = "rgba(184, 92, 36, 0.55)";
    c.lineWidth = 1.8;
    for (let k = -90; k < 170; k += 10) {
      c.beginPath();
      c.moveTo(outerCut[0][0] + k, outerCut[0][1] - 10);
      c.lineTo(outerCut[0][0] + k - 48, outerCut[3][1] + 48);
      c.stroke();
    }
    c.restore();
    // Crisp borders on outer cut frame and inner cavity opening
    poly(outerCut, { close: true, stroke: ORANGE_DARK, lw: 2.2 });
    poly(innerCut, { close: true, stroke: ORANGE_DARK, lw: 2.0 });
    // Dashed section plane edge extending past the cut
    dashed(PR(-16, 42, 76)[0], PR(-16, 42, 76)[1], PR(100, 42, 76)[0], PR(100, 42, 76)[1], GUIDE, 2.4, [7, 5]);
  `),

  diagramScene("view-second-view", `
    // Left: single main viewport with model
    c.save(); c.fillStyle = "#ffffff"; c.strokeStyle = "#b8a993"; c.lineWidth = 2.4;
    c.fillRect(36, 46, 204, 178); c.strokeRect(36, 46, 204, 178); c.restore();
    isoBox(138, 176, 56, 48, 50, BLUE_LIGHT, BLUE, BLUE_DARK);
    // Right: main viewport + second floating view window showing top/side angle
    c.save(); c.fillStyle = "#ffffff"; c.strokeStyle = "#b8a993"; c.lineWidth = 2.2;
    c.fillRect(344, 42, 152, 142); c.strokeRect(344, 42, 152, 142); c.restore();
    isoBox(414, 146, 42, 36, 38, BLUE_LIGHT, BLUE, BLUE_DARK);
    // Second window overlapping bottom-right
    c.save();
    c.shadowColor = "rgba(43,33,24,0.22)"; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = "#fffcf6"; c.strokeStyle = ACCENT; c.lineWidth = 2.6;
    c.fillRect(444, 112, 122, 116); c.strokeRect(444, 112, 122, 116);
    c.shadowColor = "transparent";
    c.fillStyle = ACCENT; c.fillRect(444, 112, 122, 16);
    // Top-down view of the same box inside the second window
    c.fillStyle = BLUE; c.fillRect(474, 148, 62, 52);
    c.strokeStyle = BLUE_DARK; c.lineWidth = 2; c.strokeRect(474, 148, 62, 52);
    c.restore();
  `),

  diagramScene("view-workplane", `
    // Isometric block with a broad sloped front face clearly visible to the viewer
    const drawSlope = (cx, cy) => {
      const fl = [cx - 66, cy + 44]; // front-left bottom
      const fr = [cx + 22, cy + 78]; // front-right bottom
      const br = [cx + 78, cy + 36]; // back-right bottom
      const tl = [cx - 16, cy - 42]; // top-left ridge
      const tr = [cx + 72, cy - 8];  // top-right ridge
      // Broad sloped front face facing the viewer
      poly([fl, fr, tr, tl], { close: true, fill: BLUE_LIGHT, stroke: BLUE_DARK, lw: 1.6 });
      // Right vertical triangular side face
      poly([fr, br, tr], { close: true, fill: BLUE_DARK, stroke: BLUE_DARK, lw: 1.6 });
      return { fl, fr, tr, tl };
    };
    drawSlope(134, 146);
    const s = drawSlope(450, 148);
    // Orange workplane grid lying directly on the broad sloped face
    const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const p0 = [s.fl[0] - 10, s.fl[1] + 6];
    const p1 = [s.fr[0] + 10, s.fr[1] + 10];
    const p2 = [s.tr[0] + 10, s.tr[1] - 6];
    const p3 = [s.tl[0] - 10, s.tl[1] - 10];
    poly([p0, p1, p2, p3], { close: true, fill: "rgba(224,121,58,0.22)", stroke: ORANGE, lw: 2.6 });
    for (let t = 0.25; t < 1; t += 0.25) {
      const a0 = lerp(p0, p1, t), a1 = lerp(p3, p2, t);
      dashed(a0[0], a0[1], a1[0], a1[1], ORANGE, 1.5, [4, 3]);
      const b0 = lerp(p0, p3, t), b1 = lerp(p1, p2, t);
      dashed(b0[0], b0[1], b1[0], b1[1], ORANGE, 1.5, [4, 3]);
    }
    isoBox(448, 144, 24, 24, 22, ORANGE_LIGHT, ORANGE, ORANGE_DARK);
  `),

  diagramScene("view-face-sketch", `
    // Left: 3D block with top face highlighted orange and a hole
    const b = isoBox(138, 188, 82, 70, 62, ORANGE_LIGHT, BLUE, BLUE_DARK);
    poly([b.t0, b.t1, b.t2, b.t3], { close: true, fill: ORANGE_LIGHT, stroke: ORANGE_DARK, lw: 2.4 });
    c.save(); c.fillStyle = "#284b6b";
    c.beginPath(); c.ellipse(134, 126, 20, 11, 0, 0, Math.PI * 2); c.fill(); c.restore();
    // Right: 2D sketch outline of that face with its hole
    grid(342, 26, 224, 218);
    poly([[384, 74], [524, 74], [524, 196], [384, 196]], { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.4 });
    c.save(); c.fillStyle = "#f6f1e7"; c.strokeStyle = LINE; c.lineWidth = 3.2;
    c.beginPath(); c.arc(454, 135, 28, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
    [[384,74],[524,74],[524,196],[384,196]].forEach(([x,y]) => pt(x, y, { kind: "diamond" }));
  `),

  diagramScene("view-outline-sketch", `
    // Left: 3D stepped T-shape / silhouette
    isoBox(138, 184, 86, 54, 42, BLUE_LIGHT, BLUE, BLUE_DARK);
    isoBox(138, 142, 42, 42, 46, ORANGE_LIGHT, ORANGE, ORANGE_DARK);
    // Right: flat 2D projected silhouette outline
    grid(342, 26, 224, 218);
    const out = [[378, 92], [530, 92], [530, 178], [378, 178]];
    poly(out, { close: true, fill: FILL_TINT, stroke: LINE, lw: 3.6 });
    out.forEach(([x, y]) => pt(x, y, { kind: "diamond" }));
  `),

  diagramScene("view-look-onto-workplane", `
    // Same 4x4 square workplane grid ([-1,1]x[-1,1]) with a centered 2x2 square shape ([-0.5,0.5]x[-0.5,0.5])
    // Left: tilted isometric view of the exact square plane and square shape
    const ox = 138, oy = 142, S = 74;
    const tp = (u, v) => [ox + (u - v) * S * 0.86, oy + (u + v) * S * 0.44];
    poly([tp(-1,-1), tp(1,-1), tp(1,1), tp(-1,1)], { close: true, fill: "rgba(224,121,58,0.14)", stroke: ORANGE, lw: 2.6 });
    for (const k of [-0.5, 0, 0.5]) {
      const a0 = tp(k, -1), a1 = tp(k, 1);
      const b0 = tp(-1, k), b1 = tp(1, k);
      dashed(a0[0], a0[1], a1[0], a1[1], ORANGE, 1.3, [4, 3]);
      dashed(b0[0], b0[1], b1[0], b1[1], ORANGE, 1.3, [4, 3]);
    }
    poly([tp(-0.5,-0.5), tp(0.5,-0.5), tp(0.5,0.5), tp(-0.5,0.5)], { close: true, fill: BLUE, stroke: BLUE_DARK, lw: 2.2 });

    // Right: straight-on top-down view of the exact same 4x4 grid and 2x2 square shape
    const rx = 366, ry = 48, R = 176;
    poly([[rx, ry], [rx + R, ry], [rx + R, ry + R], [rx, ry + R]], { close: true, fill: "rgba(224,121,58,0.08)", stroke: ORANGE, lw: 2.8 });
    for (const k of [0.25, 0.5, 0.75]) {
      dashed(rx + R * k, ry, rx + R * k, ry + R, ORANGE, 1.3, [4, 3]);
      dashed(rx, ry + R * k, rx + R, ry + R * k, ORANGE, 1.3, [4, 3]);
    }
    poly([[rx + R * 0.25, ry + R * 0.25], [rx + R * 0.75, ry + R * 0.25], [rx + R * 0.75, ry + R * 0.75], [rx + R * 0.25, ry + R * 0.75]], { close: true, fill: BLUE, stroke: BLUE_DARK, lw: 2.2 });
  `),

  diagramScene("view-tape", `
    // Left: plain box
    isoBox(138, 186, 78, 68, 66, BLUE_LIGHT, BLUE, BLUE_DARK);
    // Right: same box with bold measurement line & end ticks between corners
    const b = isoBox(454, 186, 78, 68, 66, BLUE_LIGHT, BLUE, BLUE_DARK);
    c.save(); c.strokeStyle = ACCENT; c.fillStyle = ACCENT; c.lineWidth = 3.2;
    const x1 = b.t3[0], y1 = b.t3[1] - 18, x2 = b.t2[0], y2 = b.t2[1] - 18;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    // Extension ticks
    c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(b.t3[0], b.t3[1]); c.lineTo(x1, y1 - 8); c.moveTo(b.t2[0], b.t2[1]); c.lineTo(x2, y2 - 8); c.stroke();
    pt(b.t3[0], b.t3[1], { r: 4.5, selected: true });
    pt(b.t2[0], b.t2[1], { r: 4.5, selected: true });
    c.restore();
  `),

  diagramScene("view-corner-ruler", `
    // Left: plain box
    isoBox(138, 184, 72, 64, 58, BLUE_LIGHT, BLUE, BLUE_DARK);
    // Right: box with L-shaped framing square & ticks at corner
    isoBox(468, 174, 68, 60, 54, BLUE_LIGHT, BLUE, BLUE_DARK);
    c.save();
    c.fillStyle = "#f2c230"; c.strokeStyle = "#8a5a00"; c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(366, 62); c.lineTo(384, 62); c.lineTo(384, 198); c.lineTo(548, 198); c.lineTo(548, 216); c.lineTo(366, 216); c.closePath();
    c.fill(); c.stroke();
    c.strokeStyle = "#603c17"; c.lineWidth = 1.6;
    for (let y = 78; y <= 192; y += 16) { c.beginPath(); c.moveTo(384, y); c.lineTo(375, y); c.stroke(); }
    for (let x = 400; x <= 536; x += 16) { c.beginPath(); c.moveTo(x, 198); c.lineTo(x, 207); c.stroke(); }
    c.restore();
  `),

  diagramScene("view-protractor", `
    // Left: angled wedge
    poly([[64, 196], [214, 196], [214, 88]], { close: true, fill: BLUE, stroke: BLUE_DARK, lw: 2.4 });
    // Right: wedge with protractor arc measuring the angle
    poly([[376, 196], [534, 196], [534, 88]], { close: true, fill: BLUE, stroke: BLUE_DARK, lw: 2.4 });
    c.save();
    c.fillStyle = "rgba(240, 128, 54, 0.28)";
    c.strokeStyle = ACCENT; c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(376, 196); c.arc(376, 196, 76, -0.60, 0); c.closePath(); c.fill();
    c.beginPath(); c.arc(376, 196, 76, -0.60, 0); c.stroke();
    pt(376, 196, { r: 5, selected: true });
    c.restore();
  `),
]);

/** Before/after diagrams for guide features that have no toolbar button of their own. */
export const guideDiagramScenes = Object.fromEntries([
  diagramScene("referencePoints", `
    const drawPin = (x, y, glow = false) => {
      c.save();
      if (glow) {
        c.strokeStyle = GUIDE; c.lineWidth = 2.8;
        c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.stroke();
      }
      c.strokeStyle = ACCENT; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.moveTo(x, y - 9); c.lineTo(x, y + 9); c.stroke();
      c.fillStyle = "#ffb24b"; c.strokeStyle = "#9d4d00"; c.lineWidth = 2.2;
      c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
    };
    // Left: larger blue block with marked reference points (corners + top center) and a separate orange block nearby
    const bL = isoBox(108, 174, 72, 62, 54, BLUE_LIGHT, BLUE, BLUE_DARK);
    const cL = [(bL.t0[0] + bL.t2[0]) / 2, (bL.t0[1] + bL.t2[1]) / 2];
    [bL.t0, bL.t1, bL.t2, bL.t3].forEach(([x, y]) => drawPin(x, y, false));
    drawPin(cL[0], cL[1], true);
    isoBox(216, 214, 28, 28, 28, ORANGE_LIGHT, ORANGE, ORANGE_DARK);
    // Right: same blue block with the orange block snapped squarely onto the top-center reference point
    const bR = isoBox(454, 186, 72, 62, 54, BLUE_LIGHT, BLUE, BLUE_DARK);
    const cR = [(bR.t0[0] + bR.t2[0]) / 2, (bR.t0[1] + bR.t2[1]) / 2];
    [bR.t0, bR.t1, bR.t2, bR.t3].forEach(([x, y]) => drawPin(x, y, false));
    // Glow ring under the snapped part on the center reference point
    c.save(); c.strokeStyle = GUIDE; c.lineWidth = 2.8;
    c.beginPath(); c.ellipse(cR[0], cR[1], 24, 12.5, 0, 0, Math.PI * 2); c.stroke(); c.restore();
    isoBox(cR[0], cR[1] + 12.3, 28, 28, 28, ORANGE_LIGHT, ORANGE, ORANGE_DARK);
  `),

  diagramScene("guideLines", `
    // Isometric ground coordinate helper (u down-right, v down-left)
    const iso = (ox, oy, u, v, z = 0) => [ox + (u - v) * 0.86, oy + (u + v) * 0.44 - z];
    const drawPlate = (ox, oy) => {
      // Faint isometric plate diamond
      poly([iso(ox, oy, -76, -76), iso(ox, oy, 76, -76), iso(ox, oy, 76, 76), iso(ox, oy, -76, 76)], {
        close: true, fill: "rgba(92, 57, 20, 0.04)", stroke: "rgba(92, 57, 20, 0.16)", lw: 1.4,
      });
      // Blue reference block sitting in the back quadrant (u in [-54, -8], v in [-54, -10])
      const u0 = -54, u1 = -8, v0 = -54, v1 = -10, h = 36;
      const t0 = iso(ox, oy, u0, v0, h), t1 = iso(ox, oy, u1, v0, h), t2 = iso(ox, oy, u1, v1, h), t3 = iso(ox, oy, u0, v1, h);
      const b1 = iso(ox, oy, u1, v0, 0), b2 = iso(ox, oy, u1, v1, 0), b3 = iso(ox, oy, u0, v1, 0);
      poly([t0, t1, t2, t3], { close: true, fill: BLUE_LIGHT, stroke: BLUE_DARK, lw: 1.5 });
      poly([t3, t2, b2, b3], { close: true, fill: BLUE, stroke: BLUE_DARK, lw: 1.5 });
      poly([t2, t1, b1, b2], { close: true, fill: BLUE_DARK, stroke: BLUE_DARK, lw: 1.5 });
      // Two dashed guide lines parallel to its front edges at u = 10 and v = 10
      const g1a = iso(ox, oy, 10, -76), g1b = iso(ox, oy, 10, 76);
      const g2a = iso(ox, oy, -76, 10), g2b = iso(ox, oy, 76, 10);
      dashed(g1a[0], g1a[1], g1b[0], g1b[1], GUIDE, 2.6, [8, 5]);
      dashed(g2a[0], g2a[1], g2b[0], g2b[1], GUIDE, 2.6, [8, 5]);
      // Orange handles on the guide lines
      const h1 = iso(ox, oy, 10, -56), h2 = iso(ox, oy, 56, 10);
      pt(h1[0], h1[1], { r: 4.8, selected: true });
      pt(h2[0], h2[1], { r: 4.8, selected: true });
      // Crossing point at (10, 10)
      return iso(ox, oy, 10, 10);
    };
    // Left: block + two offset guide lines + highlighted crossing
    const crossL = drawPlate(138, 150);
    c.save(); c.strokeStyle = GUIDE; c.lineWidth = 2.6;
    c.beginPath(); c.arc(crossL[0], crossL[1], 10, 0, Math.PI * 2); c.stroke(); c.restore();
    pt(crossL[0], crossL[1], { r: 4.2, color: GUIDE });
    // Right: orange block in front-left quadrant (u in [-28, 10], v in [10, 48]) with its visible right base corner snapped right onto (10, 10)
    const crossR = drawPlate(454, 150);
    const oxR = 454, oyR = 150, ou0 = -28, ou1 = 10, ov0 = 10, ov1 = 48, oh = 32;
    const ot0 = iso(oxR, oyR, ou0, ov0, oh), ot1 = iso(oxR, oyR, ou1, ov0, oh), ot2 = iso(oxR, oyR, ou1, ov1, oh), ot3 = iso(oxR, oyR, ou0, ov1, oh);
    const ob1 = iso(oxR, oyR, ou1, ov0, 0), ob2 = iso(oxR, oyR, ou1, ov1, 0), ob3 = iso(oxR, oyR, ou0, ov1, 0);
    poly([ot0, ot1, ot2, ot3], { close: true, fill: ORANGE_LIGHT, stroke: ORANGE_DARK, lw: 1.5 });
    poly([ot3, ot2, ob2, ob3], { close: true, fill: ORANGE, stroke: ORANGE_DARK, lw: 1.5 });
    poly([ot2, ot1, ob1, ob2], { close: true, fill: ORANGE_DARK, stroke: ORANGE_DARK, lw: 1.5 });
    // Snap ring right on the visible corner ob1 == crossR = (10, 10, 0)!
    c.save(); c.strokeStyle = GUIDE; c.lineWidth = 2.6;
    c.beginPath(); c.arc(crossR[0], crossR[1], 10, 0, Math.PI * 2); c.stroke(); c.restore();
    pt(crossR[0], crossR[1], { r: 4.2, color: GUIDE });
  `),
]);
