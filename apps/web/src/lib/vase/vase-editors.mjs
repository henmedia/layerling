/**
 * Drawing boards for vases, both in millimetres: top view (cross-section at the widest place,
 * base piece + symmetry) and side view (body form, left of the axis as in the sketch's revolve, mirrored on the right). Grid in
 * mm, zooming (wheel, two fingers, buttons), panning (drag the background), fitting, snapping
 * to the step the window's snap grid field asks for (`snap`). The grid, the zero lines and the lines have the sketch's
 * look (Discussion #3091). The selected point has rows as in the editor's properties (position and angle: name,
 * number, a slider under them) and a handle line that
 * drags the angle of the curve. As in the sketch: Alt + drag bends the line, Alt + click on a point switches between
 * corner and round, Alt + drag on a handle splits it, and a tool that stays on adds and removes points by a click.
 *
 *   sectionEditor({ get, set }) / profileEditor({ get, set }) / twistEditor({ get, set }) -> { el, render, fit, dispose }
 *
 * The twist curve (twistEditor) shows the angle in degrees across and the height in mm upwards.
 *
 * `get()` returns the current vase settings, `set(patch, { draft })` takes a change (`draft`:
 * while dragging, a rough preview). `render()` after every change. Dragging a point beyond the
 * widest or the topmost one changes the diameter or the height with it - the drawing always
 * shows the real measures.
 *
 * Version for Layerling (taken over from the vase tool): all texts come through `tr(key, params)`
 * (keys vaseDraw.*), notes from the import modules through `note(text)`, numbers in the format of
 * `locale`; a mesh is read by `readMesh(name, bytes)` (triangles, Z up) with Layerling's own import, and
 * Trace's magnetic lasso finds its way along the photo's edges with `edgeLasso` (Layerling's pictureEdgePath).
 */
import {
  DRAW_PRESETS, DRAW_PROFILE, LIMITS, MAX_DRAW_POINTS, MAX_PROFILE_SLOPE, MAX_TWIST_ANGLE, MAX_TWIST_SLOPE, PROFILE_CORNER, PROFILE_HANDLE,
  bodyProfilePoints, drawnSectionPoints, profileFunction, profileSpline, rotationFunction, secondSectionParams, sectionOutline, sectionTable, twistPointsFrom,
} from './vase-geometry.mjs'
import { svgToProfile, svgToSection } from './svg-import.mjs'
import { SECTION_SHAPES, sameDrawing, sectionAsDrawn } from './vase-section-shapes.mjs'
import { meshToProfile } from './vase-import.mjs'
import { findObject, outlineObject, photoPlacement, photoProfile } from './vase-photo.mjs'

const SVG = 'http://www.w3.org/2000/svg'
/** The most points a body form and a twist curve can have (as in the core). */
const MAX_PROFILE_POINTS = 40
const MAX_POINTS_TWIST = 40
/** The zoom bar's buttons, and the strip at the board's left edge the bar takes, a knob's reach included (px). */
const ZOOM_BUTTON_PX = 36
const ZOOM_BAR_PX = 62
/** How far down the zoom bar reaches, a number's height included (px). */
const ZOOM_BAR_BOTTOM_PX = 140
const STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100]
/** The darker lines: every fifth, as on the sketch's sheet (the finest grid: every whole 5 mm, so the numbers stay whole). */
const MAJOR = { 0.5: 5, 1: 5, 2: 10, 5: 25, 10: 50, 20: 100, 50: 250, 100: 500 }
/** Grid in degrees (twist curve): minor and major divisions. */
const DEG_STEPS = [1, 5, 15, 45, 90, 180]
const DEG_MAJOR = { 1: 15, 5: 45, 15: 90, 45: 180, 90: 360, 180: 720 }

function svgEl(name, attrs = {}, parent) {
  const el = document.createElementNS(SVG, name)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  if (parent) parent.append(el)
  return el
}
const pathOf = (pts, closed) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)}`).join('') + (closed ? 'Z' : '')
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
/** The far end of a slider for a measure of `v` mm: the next round one with some room to grow, within `limit`. */
const sliderEnd = (v, limit) => Math.min(limit, [25, 50, 75, 100, 150, 200, 300].find((end) => end >= v * 1.25) ?? limit)
/** Captures a pointer for a drag; a pointer already gone (a touch lifted before the handler ran) throws, and the drag then follows it without. */
function capturePointer(element, pointerId) {
  try {
    element.setPointerCapture(pointerId)
  } catch {
    // Nothing to capture any more.
  }
}

/**
 * Bending a piece of a curve (Alt + drag on the line, as in the sketch, Discussion #3091): how much the tangents at its
 * two ends change so that the place at `t` moves by 1 - the smallest change that does it, so the nearer end gives more.
 * Near an end `t` is held back, as the change would grow without limit there. The sketch's bendSegmentHandles, for the
 * Hermite pieces of the vase.
 */
function bendShares(t) {
  const s = clamp(t, 0.15, 0.85)
  const a = s * (1 - s) * (1 - s), b = -s * s * (1 - s)
  const sum = a * a + b * b
  return [a / sum, b / sum]
}

/*
 * The points of the body form and of the twist curve on their boards: { x, y, kind, slope, before }, the slope across per
 * mm upwards after the point. `before` is there only where a handle is split: the slope before the point. On a split
 * handle null stands for a straight side.
 */
const isSplit = (p) => p.kind === 'anfasser' && p.before !== undefined
/** A stored point's kind and slopes on the board, `scale` = the board's slope for a stored one of 1. */
function kindOf(pt, scale) {
  if (pt[2] === PROFILE_CORNER) return { kind: 'ecke', slope: null }
  if (pt[2] !== PROFILE_HANDLE) return { kind: 'rund', slope: null }
  const mm = (slope) => (slope === null ? null : slope * scale)
  return { kind: 'anfasser', slope: mm(pt[3]), ...(pt.length > 4 ? { before: mm(pt[4]) } : {}) }
}
/** And back: what stands after the two measures of a stored point. */
function kindValues(p, scale, limit) {
  const stored = (slope) => (slope === null ? null : clamp(slope / scale, -limit, limit))
  if (p.kind === 'ecke') return [PROFILE_CORNER]
  if (isSplit(p)) return [PROFILE_HANDLE, stored(p.slope), stored(p.before)]
  return p.kind === 'anfasser' && p.slope !== null ? [PROFILE_HANDLE, stored(p.slope)] : []
}
/**
 * Point i with another slope on one side ('after' or 'before'). A smooth point turns as a whole, so the line runs on
 * without a kink; a corner, a split handle and a point to `split` change on that side only, a corner's other side
 * staying straight. The lowest and the topmost point have one side only.
 */
function withSlope(pts, sides, i, side, slope, split) {
  const p = pts[i]
  const smooth = p.kind !== 'ecke' && !isSplit(p) && !split
  const { before, ...rest } = p
  if (smooth || i === 0 || i === pts.length - 1) return { ...rest, kind: 'anfasser', slope }
  const other = p.kind === 'ecke' ? null : isSplit(p) ? (side === 'after' ? p.before : p.slope) : sides[i][side === 'after' ? 'before' : 'after']
  return { ...rest, kind: 'anfasser', slope: side === 'after' ? slope : other, before: side === 'after' ? other : slope }
}
/** The slope with an angle of `deg` degrees; on a split handle both sides turn, as far as neither gets steeper than `limit`. */
function turnedSlope(p, deg, limit) {
  const angleOf = (slope) => (Math.atan(slope) * 180) / Math.PI
  const slopeOf = (angle) => Math.tan((clamp(angle, -88, 88) * Math.PI) / 180)
  if (!isSplit(p)) return { ...p, kind: 'anfasser', slope: slopeOf(deg) }
  const most = Math.min(88, angleOf(limit))
  let by = deg - angleOf(p.slope ?? p.before)
  for (const slope of [p.slope, p.before]) if (slope !== null) by = clamp(by, Math.min(0, -most - angleOf(slope)), Math.max(0, most - angleOf(slope)))
  const turn = (slope) => (slope === null ? null : slopeOf(angleOf(slope) + by))
  return { ...p, slope: turn(p.slope), before: turn(p.before) }
}
/** The handle's line on each side of a point for `line` (slope -> mm); none where a split one runs straight. */
const tangentSides = (p, sides, line) => ({
  after: isSplit(p) && p.slope === null ? null : line(sides.after),
  before: isSplit(p) && p.before === null ? null : line(sides.before),
})
/**
 * A new point on the line between two others, at height `y`: round, or between handles a handle that keeps the line as
 * it was bent. `m0`, `m1`: the slopes at the two ends of the piece.
 */
function pointBetween(low, high, m0, m1, x, y) {
  if (low.kind !== 'anfasser' && high.kind !== 'anfasser') return { x, y, kind: 'rund', slope: null }
  const h = high.y - low.y
  const t = (y - low.y) / h
  const slope = ((6 * t * t - 6 * t) * (low.x - high.x)) / h + (3 * t * t - 4 * t + 1) * m0 + (3 * t * t - 2 * t) * m1
  return { x, y, kind: 'anfasser', slope }
}
/** Takes hold of the line at height `y` to bend it: the points and the curve as they are now, see bentPoints. */
function holdLine(pts, sides, curveAt, y) {
  const top = pts.findIndex((p) => p.y > y)
  const b = top < 0 ? pts.length - 1 : Math.max(1, top)
  if (!(pts[b].y - pts[b - 1].y > 1e-6)) return null
  return { pts, sides, curveAt, a: b - 1, grab: [curveAt(clamp(y, pts[b - 1].y, pts[b].y)), clamp(y, pts[b - 1].y, pts[b].y)] }
}
/** The points with the held piece bent so that the line passes through (x, y). The points themselves stay put. */
function bentPoints(held, [x, y]) {
  const { pts, sides, a, curveAt } = held
  const low = pts[a], high = pts[a + 1]
  const h = high.y - low.y
  const at = clamp(y, low.y, high.y)
  const by = x - curveAt(at)
  const [first, second] = bendShares((at - low.y) / h)
  const out = pts.map((p) => ({ ...p }))
  out[a] = withSlope(pts, sides, a, 'after', sides[a].after + (first * by) / h)
  out[a + 1] = withSlope(pts, sides, a + 1, 'before', sides[a + 1].before + (second * by) / h)
  return out
}

/** Number format of the language the drawing boards show right now (every drawing board sets it when it is created). */
let numberLocale = 'de-DE'
// (Adding 0 after rounding turns a -0 into 0: an upright curve read "-0".)
const nf = (v, digits = 1) => (Number(v.toFixed(digits)) + 0).toLocaleString(numberLocale, { minimumFractionDigits: 0, maximumFractionDigits: digits })
/** A number from a text field: comma or point, spaces do not matter. */
const parseNum = (raw) => {
  const s = String(raw).trim().replace(/\s/g, '')
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s)
  return Number.isFinite(n) ? n : null
}

let styled = false
function injectStyle() {
  if (styled) return
  styled = true
  const style = document.createElement('style')
  style.textContent = `
  .vz { display: grid; gap: 8px; min-width: 0; --vz-accent: var(--accent, #d27009); --vz-bg: var(--surface, #fffdf9);
    --vz-grid: var(--grid, #e6d6b0); --vz-major: var(--grid-major, #c9a45a); --vz-label: var(--label, #8a7a66); --vz-edge: var(--field-edge, #e1d6c6);
    --vz-line: var(--line, var(--vz-accent)); --vz-fill: var(--fill, color-mix(in srgb, var(--vz-accent) 13%, transparent)); --vz-knob: var(--knob, var(--vz-bg)); --vz-knob-edge: var(--knob-edge, var(--vz-accent));
    --vz-knob-sel: var(--knob-sel, var(--vz-accent)); --vz-bend: var(--bend, var(--vz-accent)); --vz-zero-x: var(--zero-x, var(--vz-major)); --vz-zero-y: var(--zero-y, var(--vz-major));
    --vz-revolve: var(--revolve, var(--vz-label)); --vz-revolve-text: var(--revolve-text, var(--vz-label)); }
  .vz-board { position: relative; }
  .vz-side { display: contents; }
  .vz-board > svg { display: block; width: 100%; height: var(--vz-height, 320px); background: var(--vz-bg); border: 1px solid var(--vz-edge);
    border-radius: 8px; touch-action: none; user-select: none; cursor: grab; outline: none; }
  .vz-board > svg:focus-visible { box-shadow: 0 0 0 2px var(--vz-accent); }
  .vz-board > svg.vz-panning { cursor: grabbing; }
  .vz .vz-g-minor { fill: none; stroke: var(--vz-grid); stroke-width: 1px; vector-effect: non-scaling-stroke; }
  .vz .vz-g-major { fill: none; stroke: var(--vz-major); stroke-width: 1px; vector-effect: non-scaling-stroke; }
  .vz .vz-g-zero-x, .vz .vz-g-zero-y { fill: none; stroke: var(--vz-zero-x); stroke-width: var(--zero-width, 1.6px); vector-effect: non-scaling-stroke; }
  .vz .vz-g-zero-y { stroke: var(--vz-zero-y); }
  .vz .vz-revolve { fill: none; stroke: var(--vz-revolve); stroke-width: 2.5px; stroke-dasharray: 8 5; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-revolve-label { fill: var(--vz-revolve-text); font-weight: 600; letter-spacing: .08em; text-anchor: end; pointer-events: none; }
  .vz .vz-g-label { fill: var(--vz-label); font-family: Arial, sans-serif; font-weight: 600; }
  .vz .vz-axis { fill: none; stroke: var(--vz-label); stroke-width: 1px; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
  .vz .vz-axis-label { fill: var(--vz-label); font-family: Arial, sans-serif; font-weight: 600; }
  .vz .vz-shape { fill: var(--vz-fill); stroke: var(--vz-line); stroke-width: 1.5px; vector-effect: non-scaling-stroke; }
  .vz .vz-ghost { fill: var(--vz-line); fill-opacity: .05; stroke: var(--vz-line); stroke-opacity: .35; stroke-width: 1px; vector-effect: non-scaling-stroke; }
  .vz .vz-edit { fill: none; stroke: var(--vz-line); stroke-width: 2.5px; vector-effect: non-scaling-stroke; }
  .vz .vz-curve-hit { fill: none; stroke: transparent; stroke-width: 14px; vector-effect: non-scaling-stroke; cursor: copy; }
  .vz .vz-hit { fill: transparent; cursor: move; }
  .vz-board > svg.vz-alt .vz-curve-hit:hover, .vz-board > svg.vz-bending .vz-curve-hit { stroke: var(--vz-bend); stroke-opacity: .3; cursor: grab; }
  .vz-board > svg.vz-alt .vz-hit, .vz-board > svg.vz-pointing .vz-hit { cursor: pointer; }
  .vz-board > svg.vz-bending, .vz-board > svg.vz-bending .vz-curve-hit { cursor: grabbing; }
  .vz .vz-knob { fill: var(--vz-knob); stroke: var(--vz-knob-edge); stroke-width: 2px; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-knob.sel { fill: var(--vz-knob-sel); }
  .vz .vz-tangent { stroke: var(--vz-accent); stroke-width: 1.5px; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-trace { fill: #e5484d; fill-opacity: .08; stroke: #e5484d; stroke-width: 2px; stroke-dasharray: 6 4; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-trace-knob { fill: #fff; stroke: #e5484d; stroke-width: 2px; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-lasso { fill: none; stroke: #0b72b9; stroke-width: 2px; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-lasso.vz-lasso-hover { stroke-dasharray: 4 3; stroke-opacity: .75; }
  .vz .vz-lasso.vz-lasso-done { fill: #0b72b9; fill-opacity: .06; stroke-dasharray: 6 4; }
  .vz .vz-lasso-knob { fill: #fff; stroke: #0b72b9; stroke-width: 2px; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-lasso-knob.vz-first { fill: #0b72b9; }
  .vz-board > svg.vz-lassoing { cursor: crosshair; }
  .vz .vz-tknob { fill: var(--vz-bg); stroke: var(--vz-accent); stroke-width: 1.5px; vector-effect: non-scaling-stroke; pointer-events: none; }
  .vz .vz-readonly { position: absolute; inset: auto 10px 10px 10px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
    padding: 8px 10px; border-radius: 8px; background: color-mix(in srgb, var(--vz-bg) 88%, transparent); border: 1px solid var(--vz-edge); font-size: 12.5px; }
  .vz .vz-zoom { position: absolute; top: 8px; left: 8px; display: flex; flex-direction: column; gap: 1px; padding: 3px;
    background: var(--vz-bg); border: 1px solid var(--vz-edge); border-radius: 14px; }
  .vz .vz-zoom button { display: grid; width: ${ZOOM_BUTTON_PX}px; height: ${ZOOM_BUTTON_PX}px; padding: 0; place-items: center; color: inherit; background: transparent;
    border: 1px solid transparent; border-radius: 10px; cursor: pointer; }
  .vz .vz-row button { min-height: 30px; padding: 4px 10px; border-radius: 7px; border: 1px solid var(--vz-edge); background: var(--vz-bg);
    font: 700 12.5px/1 var(--font-ui, system-ui, sans-serif); color: inherit; cursor: pointer; }
  .vz button[aria-pressed="true"] { border-color: var(--vz-accent); color: var(--vz-accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--vz-accent) 22%, transparent); }
  .vz button:disabled { opacity: .45; cursor: default; }
  .vz .vz-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .vz .vz-num { flex: 1 1 100%; min-width: 0; }
  .vz .vz-shapes { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
  .vz .vz-shapes button { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: start; gap: 3px; min-width: 0; padding: 5px 2px;
    border: 1px solid var(--vz-edge); border-radius: 7px; background: var(--vz-bg); font: 600 10.5px/1.15 var(--font-ui, system-ui, sans-serif); color: inherit;
    text-align: center; overflow-wrap: anywhere; hyphens: auto; cursor: pointer; }
  .vz .vz-shapes button:hover, .vz .vz-shapes button[aria-pressed="true"] { border-color: var(--vz-accent); }
  .vz .vz-shapes svg { display: block; width: 100%; max-width: 40px; aspect-ratio: 1; }
  .vz .vz-shapes path { fill: var(--vz-fill); stroke: var(--vz-line); stroke-width: 1.5px; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  .vz .vz-hint { margin: 0; color: var(--vz-label); font-size: 12.5px; }
  `
  document.head.append(style)
}

/**
 * One row as the editor's properties have it (ShapeInspector's range row, in its classes): the name on the left, the
 * number with its unit on the right, and with `range` a slider under them. Without `input` the number is only shown.
 */
function measureRow(label, { input, unit = '', range } = {}) {
  const wrap = document.createElement('label')
  wrap.className = 'range-property vz-num'
  const head = document.createElement('span')
  head.className = 'range-property-header'
  const name = document.createElement('span')
  name.className = 'range-property-name'
  name.textContent = label
  const value = document.createElement('span')
  value.className = 'range-value-control'
  const shown = input ?? document.createElement('output')
  value.append(shown)
  if (unit) {
    const unitEl = document.createElement('span')
    unitEl.className = `range-value-unit${unit === '°' ? ' degree' : ''}`
    unitEl.textContent = unit
    value.append(unitEl)
  }
  head.append(name, value)
  wrap.append(head)
  if (!range) return { wrap, shown, place() {} }
  const bar = document.createElement('span')
  bar.className = 'range-control'
  range.type = 'range'
  if (!range.hasAttribute('aria-label')) range.setAttribute('aria-label', label)
  // As in the editor, Tab goes from number to number; a row without a number field keeps its slider in reach.
  if (input) range.tabIndex = -1
  bar.append(range)
  wrap.append(bar)
  /** Colours the bar up to the knob. */
  const place = () => {
    const min = Number(range.min), max = Number(range.max)
    wrap.style.setProperty('--slider-pos', `${max > min ? ((Number(range.value) - min) / (max - min)) * 100 : 0}%`)
  }
  range.addEventListener('input', place)
  return { wrap, shown, place }
}

/** A group of rows under a header that folds it, as in the editor's properties (ShapeInspector's PropertySection); open to begin with. */
function rowGroup(title, ...rows) {
  const group = document.createElement('div')
  group.className = 'property-section vz-group'
  const header = document.createElement('button')
  header.type = 'button'
  header.className = 'property-section-header'
  header.setAttribute('aria-expanded', 'true')
  const name = document.createElement('span')
  name.textContent = title
  const arrow = svgEl('svg', { class: 'vz-arrow', viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })
  svgEl('path', { d: 'm18 15-6-6-6 6' }, arrow)
  header.append(name, arrow)
  const body = document.createElement('div')
  body.className = 'property-section-body'
  body.append(...rows)
  header.addEventListener('click', () => {
    const open = group.classList.contains('collapsed')
    group.classList.toggle('collapsed', !open)
    arrow.classList.toggle('collapsed', !open)
    header.setAttribute('aria-expanded', String(open))
  })
  group.append(header, body)
  return group
}

/**
 * The shared base: view in mm (y up), grid, zooming, panning, selecting and dragging points,
 * dragging handles, number fields. `api` knows the points of one view.
 */
function drawingBoard(api) {
  injectStyle()
  const tr = api.tr
  const el = document.createElement('div')
  el.className = 'vz'
  const wrap = document.createElement('div')
  wrap.className = 'vz-board'
  const svg = svgEl('svg', { role: 'img', 'aria-label': api.ariaLabel, tabindex: '0' })
  const world = svgEl('g', { transform: 'scale(1,-1)' }, svg)
  // Reference photo (only with api.photo): behind the grid, half transparent.
  const photoG = svgEl('g', {}, world)
  const gridG = svgEl('g', {}, world)
  const shapeG = svgEl('g', {}, world)
  const traceG = svgEl('g', {}, world)
  const knobG = svgEl('g', {}, world)
  const calibG = svgEl('g', {}, world)
  const labelG = svgEl('g', {}, svg) // labels not mirrored
  const zoom = document.createElement('div')
  zoom.className = 'vz-zoom'
  const readonly = document.createElement('div')
  readonly.className = 'vz-readonly'
  readonly.hidden = true
  wrap.append(svg, zoom, readonly)

  const pointRow = document.createElement('div')
  pointRow.className = 'vz-row'
  const numRow = document.createElement('div')
  numRow.className = 'vz-row'
  const editRow = document.createElement('div')
  editRow.className = 'vz-row'
  const hint = document.createElement('p')
  hint.className = 'vz-hint'
  const boardHint = `${api.hint} ${tr('vaseDraw.altHint')}`
  hint.textContent = boardHint
  const photoRow = document.createElement('div')
  photoRow.className = 'vz-row'
  // Trace's settings, under the photo's row while it is on.
  const traceRow = document.createElement('div')
  traceRow.className = 'vz-row'
  traceRow.hidden = true
  // The hint stands under the board, not at the end of the rows: it also says what the photo's tools wait for, and
  // there it would be scrolled out of sight.
  // The rows beside the board, together: in the drawing window they are its right column, which scrolls on its own
  // when the window is lower than they are (Discussion #1186). Elsewhere they stand under the board as before.
  const side = document.createElement('div')
  side.className = 'vz-side'
  // Ready-made shapes to start from (the cross-section), each a tile with its outline; the one drawn now is pressed.
  const shapeBtns = (api.shapes ?? []).map(({ label, outline, apply, active }) => {
    const b = document.createElement('button')
    b.type = 'button'
    const picture = svgEl('svg', { viewBox: '-1.1 -1.1 2.2 2.2', 'aria-hidden': 'true' }, b)
    svgEl('path', { d: pathOf(outline.map(([x, y]) => [x, -y]), true) }, picture)
    const name = document.createElement('span')
    name.textContent = label
    b.append(name)
    b.addEventListener('click', () => {
      if (active()) return
      selected = null
      apply()
      fit()
    })
    return { b, active }
  })
  if (shapeBtns.length) {
    const tiles = document.createElement('div')
    tiles.className = 'vz-shapes'
    tiles.append(...shapeBtns.map(({ b }) => b))
    side.append(rowGroup(tr('vaseDraw.groupShapes'), tiles))
  }
  const pointGroup = rowGroup(tr('vaseDraw.groupPoint'), pointRow, numRow)
  side.append(pointGroup, rowGroup(tr('vaseDraw.groupDrawing'), editRow))
  if (api.photo) side.append(rowGroup(tr('vaseDraw.groupPhoto'), photoRow, traceRow))
  el.append(wrap, hint, side)

  const button = (parent, text, title, fn) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    if (title) { b.title = title; b.setAttribute('aria-label', title) }
    b.addEventListener('click', fn)
    parent.append(b)
    return b
  }

  // View: lower left corner (x0, y0) and width w in mm; the height follows the aspect ratio.
  let view = null
  let selected = null
  let drag = null
  // Add or Remove Points, as in the sketch: a click on the line adds a point, one on a point removes it, until it is
  // switched off (Discussion #3091).
  let pointTool = false
  const pointers = new Map()
  const size = () => [svg.clientWidth || 300, svg.clientHeight || 300]
  const pxPerMm = () => size()[0] / view.w
  function applyView() {
    const [cw, ch] = size()
    const h = (view.w * ch) / cw
    svg.setAttribute('viewBox', `${view.x0} ${-(view.y0 + h)} ${view.w} ${h}`)
    view.h = h
  }
  function fit() {
    const [bx0, by0, bx1, by1] = api.bounds()
    const [cw, ch] = size()
    const margin = 0.12
    const bw = (bx1 - bx0) * (1 + 2 * margin) || 10, bh = (by1 - by0) * (1 + 2 * margin) || 10
    let w = Math.max(bw, (bh * cw) / ch)
    let x0 = (bx0 + bx1) / 2 - w / 2
    // On a narrow board the shape would run under the zoom buttons, and its points there out of reach: it moves aside.
    if (((bx0 - x0) / w) * cw < ZOOM_BAR_PX && cw > 4 * ZOOM_BAR_PX) {
      w = Math.max(w, ((bx1 - bx0) * (1 + margin) * cw) / (cw - ZOOM_BAR_PX))
      x0 = bx0 - (ZOOM_BAR_PX / cw) * w
    }
    const h = (w * ch) / cw
    view = { x0, y0: (by0 + by1) / 2 - h / 2, w }
    render()
  }
  // Whether the whole shape lies inside the view: only a view that shows all of it follows the shape as it grows.
  function shapeInView() {
    if (!view) return false
    const [bx0, by0, bx1, by1] = api.bounds()
    return bx0 >= view.x0 && by0 >= view.y0 && bx1 <= view.x0 + view.w && by1 <= view.y0 + view.h
  }
  function zoomAt(factor, mx, my) {
    const w = clamp(view.w * factor, 5, 3000)
    const f = w / view.w
    view.x0 = mx - (mx - view.x0) * f
    view.y0 = my - (my - view.y0) * f
    view.w = w
    render()
  }
  // From the board's own box and view: some browsers place the screen matrix of the flipped group wrongly, and then
  // every press lands up and to the left of the pointer (Discussion #3274). The matrix only where there is no box.
  const mmOf = (event) => {
    const box = svg.getBoundingClientRect()
    // Inside the border: that is what the view is drawn into.
    if (view?.h && box.width > 0 && svg.clientWidth > 0) {
      const ppm = svg.clientWidth / view.w
      return [view.x0 + (event.clientX - box.left - svg.clientLeft) / ppm, view.y0 + view.h - (event.clientY - box.top - svg.clientTop) / ppm]
    }
    const m = world.getScreenCTM()
    if (!m) return [0, 0]
    const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(m.inverse())
    return [pt.x, pt.y]
  }
  // Across, the view can have a unit of its own (twist curve: degrees); `xScale` = mm per unit.
  const xScale = () => (api.xScale ? api.xScale() : 1)
  // The snap grid's step in mm, 0 = off; an angle across snaps to whole degrees with any of them.
  const snapStep = () => Math.max(0, api.snap?.() || 0)
  const toStep = (v, step) => (step > 0 ? Math.round(v / step) * step : v)
  const snappedAcross = (v) => toStep(v, api.xScale && snapStep() ? 1 : snapStep())
  const snapped = ([x, y]) => [snappedAcross(x / xScale()) * xScale(), toStep(y, snapStep())]

  // The view's buttons with the sketch's signs, in the order of its bar: fit, closer, further away (Discussion #3091).
  const zoomButton = (title, paths, fn) => {
    const icon = svgEl('svg', { viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.25, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })
    svgEl('path', { d: paths }, icon)
    button(zoom, '', title, fn).append(icon)
  }
  zoomButton(tr('vaseDraw.fit'), 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M22 12h-4M6 12H2M12 6V2M12 22v-4', () => fit())
  zoomButton(tr('vaseDraw.zoomIn'), 'M5 12h14M12 5v14', () => zoomAt(1 / 1.3, view.x0 + view.w / 2, view.y0 + view.h / 2))
  zoomButton(tr('vaseDraw.zoomOut'), 'M5 12h14', () => zoomAt(1.3, view.x0 + view.w / 2, view.y0 + view.h / 2))

  // Kind of the selected point, and tools.
  const kindBtns = {}
  for (const [kind, text, title] of [['rund', tr('vaseDraw.round'), tr('vaseDraw.roundTitle')], ['anfasser', tr('vaseDraw.handle'), tr('vaseDraw.handleTitle')], ['ecke', tr('vaseDraw.corner'), tr('vaseDraw.cornerTitle')]]) {
    kindBtns[kind] = button(pointRow, text, title, () => {
      if (selected === null) return
      api.setKind(selected, kind)
    })
  }
  const setPointTool = (on) => {
    if (pointTool === on) return
    pointTool = on
    if (on && calib) { calib = null; photoState() }
    svg.classList.toggle('vz-pointing', on)
    toolBtn.setAttribute('aria-pressed', String(on))
    hint.textContent = on ? tr('vaseDraw.pointToolHint') : boardHint
    // Escape and Delete go to the board from now on.
    if (on) svg.focus({ preventScroll: true })
    render()
  }
  const addBtn = button(editRow, tr('vaseDraw.addPoint'), tr('vaseDraw.addPointTitle'), () => {
    const at = api.insertAfter(selected)
    if (at !== null) selected = at
  })
  const delBtn = button(editRow, tr('vaseDraw.deletePoint'), tr('vaseDraw.deletePointTitle'), () => {
    if (selected === null || !api.canDelete(selected)) return
    api.remove(selected)
    selected = null
  })
  const toolBtn = button(editRow, tr('sketch.refine'), null, () => setPointTool(!pointTool))
  toolBtn.setAttribute('aria-pressed', 'false')
  const resetBtn = button(editRow, tr('vaseDraw.reset'), tr('vaseDraw.resetTitle'), () => { selected = null; api.reset(); fit() })
  // Take an SVG from a drawing program (Inkscape, Illustrator, Affinity ...). Works also while
  // the shape comes from settings - reading it in switches to `gezeichnet` (drawn).
  let svgBtn = null
  if (api.importSvg) {
    const file = document.createElement('input')
    file.type = 'file'
    file.accept = '.svg,image/svg+xml'
    file.hidden = true
    file.addEventListener('change', async () => {
      const f = file.files?.[0]
      file.value = ''
      if (!f) return
      let message
      try {
        const text = await f.text()
        if (disposed) return
        message = api.importSvg(text)
      } catch (error) {
        if (disposed) return
        message = tr('vaseDraw.svgUnreadable', { error: error.message })
      }
      if (disposed) return
      selected = null
      fit()
      hint.textContent = message
      api.notify?.(message)
    })
    editRow.append(file)
    svgBtn = button(editRow, tr('vaseDraw.loadSvg'), api.svgTitle, () => file.click())
  }
  // Mesh (STL, 3MF, OBJ) of a model vase: take its body form (vase-import.mjs).
  let meshBtn = null
  if (api.importMesh) {
    const file = document.createElement('input')
    file.type = 'file'
    file.accept = '.stl,.3mf,.obj'
    file.hidden = true
    file.addEventListener('change', async () => {
      const f = file.files?.[0]
      file.value = ''
      if (!f) return
      meshBtn.disabled = true
      hint.textContent = tr('vaseDraw.reading', { name: f.name })
      let message
      try {
        const bytes = new Uint8Array(await f.arrayBuffer())
        if (disposed) return
        message = await api.importMesh(f.name, bytes, () => disposed)
      } catch (error) {
        if (disposed) return
        message = tr('vaseDraw.fileUnreadable', { error: error.message })
      } finally {
        meshBtn.disabled = false
      }
      if (disposed) return
      selected = null
      fit()
      hint.textContent = message
      api.notify?.(message)
    })
    editRow.append(file)
    meshBtn = button(editRow, tr('vaseDraw.loadMesh'), api.meshTitle, () => file.click())
  }

  /*
   * Reference photo (side view): put a photo of a vase behind the drawing and trace the body form. Before (or
   * after), enter the real measures of the object - height and width at the widest place. On loading, the object
   * is searched for in the photo (vase-photo.mjs) and the photo is laid so that the object is exactly that tall
   * and wide, centred on the axis, with its foot on the bed; the vase takes on the measures. "Take outline"
   * turns its outline into the body form. If nothing clear is found: as tall as the vase, centred, and
   * "Calibrate" (two points, real distance). Only in this session (photos are large): the photo belongs to this
   * board, and `dispose()` lets it go when the board goes (the window closed, another tab, another language) - the
   * next board starts without one. Its object URL is released whenever the photo is no longer shown.
   */
  let photo = null
  let disposed = false
  let photoLoad = 0
  let calibFocusFrame = 0
  let calib = null // null | { points: [[x, y], ...] }
  let found = null // the object in the (scaled-down) photo, see findObject
  let photoPx = null // { width, height } of the scaled-down photo
  let photoPixels = null // its pixels, { width, height, data }, to search it again with another threshold (Trace)
  // Measures of the object: filled in from the vase until one enters them oneself.
  const sizeField = (label, key, title) => {
    const input = document.createElement('input')
    input.type = 'text'
    input.inputMode = 'decimal'
    input.autocomplete = 'off'
    input.dataset.key = key
    const range = document.createElement('input')
    range.step = '0.1'
    const { wrap: wrapS, place } = measureRow(label, { input, unit: 'mm', range })
    wrapS.title = title
    return { wrap: wrapS, input, range, place, limits: LIMITS[key], edited: false }
  }
  const sizeH = sizeField(tr('vaseDraw.objectHeight'), 'height', tr('vaseDraw.objectHeightTitle'))
  const sizeD = sizeField(tr('vaseDraw.objectWidth'), 'diameter', tr('vaseDraw.objectWidthTitle'))
  /** The entered measures (otherwise the vase's), within the vase's limits. */
  const objectSize = () => {
    const v = api.photoSize()
    const h = sizeH.edited ? parseNum(sizeH.input.value) : null
    const d = sizeD.edited ? parseNum(sizeD.input.value) : null
    return { height: clamp(h > 0 ? h : v.height, ...LIMITS.height), diameter: clamp(d > 0 ? d : v.diameter, ...LIMITS.diameter) }
  }
  // The size's slider being dragged, and whether the vase has followed it: like a point's drag, one step of undo.
  let sizing = null
  let sizingVase = false
  const syncSize = () => {
    const v = api.photo ? api.photoSize() : null
    if (!v) return
    const size = objectSize()
    for (const f of [sizeH, sizeD]) {
      const key = f.input.dataset.key
      if (!f.edited && document.activeElement !== f.input) f.input.value = nf(v[key], 1)
      if (sizing === f) continue
      f.range.min = String(f.limits[0])
      f.range.max = String(sliderEnd(size[key], f.limits[1]))
      f.range.value = String(size[key])
      f.place()
    }
  }
  /** Lays the photo onto the found object and gives the vase its measures. */
  function placeFound() {
    if (!photo || !found?.ok) return
    const size = objectSize()
    Object.assign(photo, photoPlacement(photoPx, found.box, size))
    calib = null
    api.photoFit(size)
    photoState()
    fit()
    const extra = found.notes.length ? ` ${found.notes.map(api.note).join(' ')}` : ''
    photoHint(`${tr('vaseDraw.photoFound', { height: nf(size.height, 1), width: nf(size.diameter, 1) })}${extra}`)
  }
  const photoFile = document.createElement('input')
  photoFile.type = 'file'
  photoFile.accept = 'image/*'
  photoFile.hidden = true
  const opacity = document.createElement('input')
  opacity.type = 'range'
  opacity.min = '0.1'
  opacity.max = '1'
  opacity.step = '0.05'
  opacity.value = '0.5'
  opacity.title = tr('vaseDraw.photoOpacity')
  opacity.setAttribute('aria-label', tr('vaseDraw.photoOpacity'))
  const { wrap: opacityWrap, shown: opacityShown, place: placeOpacity } = measureRow(tr('vaseDraw.opacity'), { range: opacity })
  const showOpacity = () => { opacityShown.textContent = `${nf(Number(opacity.value) * 100, 0)} %` }
  showOpacity()
  placeOpacity()
  const dist = document.createElement('input')
  dist.type = 'text'
  dist.inputMode = 'decimal'
  const { wrap: distWrap } = measureRow(tr('vaseDraw.distance'), { input: dist, unit: 'mm' })
  distWrap.hidden = true
  let photoBtn = null, calibBtn = null, applyBtn = null, offBtn = null, outlineBtn = null, traceBtn = null
  const photoHint = (text) => { hint.textContent = text }
  function photoState() {
    if (!api.photo) return
    calibBtn.hidden = !photo
    offBtn.hidden = !photo
    outlineBtn.hidden = !(photo && found?.ok)
    // Without an object found (a busy background), Trace is still there for its magnetic lasso.
    traceBtn.hidden = !(photo && photoPixels && (found?.ok || api.edgeLasso))
    traceBtn.setAttribute('aria-pressed', String(Boolean(trace)))
    opacityWrap.hidden = !photo
    calibBtn.setAttribute('aria-pressed', String(Boolean(calib)))
    distWrap.hidden = !(calib && calib.points.length === 2)
    applyBtn.hidden = distWrap.hidden
    photoBtn.textContent = photo ? tr('vaseDraw.otherPhoto') : tr('vaseDraw.addPhoto')
  }
  function drawPhoto() {
    photoG.replaceChildren()
    calibG.replaceChildren()
    if (photo) {
      // The image itself mirrored, so that it stands upright in the mirrored world (y up).
      svgEl('image', { href: photo.href, x: photo.x0, y: -(photo.y0 + photo.h), width: photo.w, height: photo.h, transform: 'scale(1,-1)', opacity: photo.opacity, preserveAspectRatio: 'none' }, photoG)
    }
    if (calib) {
      const r = 7 / pxPerMm()
      for (const [x, y] of calib.points) {
        svgEl('line', { class: 'vz-tangent', x1: x - r, y1: y, x2: x + r, y2: y }, calibG)
        svgEl('line', { class: 'vz-tangent', x1: x, y1: y - r, x2: x, y2: y + r }, calibG)
      }
      if (calib.points.length === 2) {
        const [[ax, ay], [bx, by]] = calib.points
        svgEl('line', { class: 'vz-tangent', x1: ax, y1: ay, x2: bx, y2: by, 'stroke-dasharray': '4 3' }, calibG)
      }
    }
  }
  /*
   * Trace (Nachzeichnen): the object's outline taken with settings - how far a colour must lie from the
   * background's to belong to it (threshold), how many points, from what kink a point is a corner - and
   * shown in red over the photo before it becomes the body form. The photo follows the object as the
   * threshold changes it; Cancel lays it back. The magnetic lasso (with api.edgeLasso): clicks roughly
   * round the vase lay a line that follows the photo's edges between them, the way on to the pointer
   * shown as it moves; closed, it is the object instead of the search - a vase before a shelf or in a
   * room, which no background colour tells apart.
   */
  // `searched`: the search found the object when Trace began; `outline`: the lasso's, in the photo's pixels; `placed`: where the photo lay.
  let trace = null // null | { threshold, points, cornerAngle, found, result, searched, outline, placed }
  let traceThreshold = null, tracePoints = null, traceCorners = null
  let traceTimer = 0
  // The lasso: the photo made ready for it once, and the line being laid - spots in the photo's pixels.
  let lassoPicture = null
  let lasso = null // null | { anchors, draft, hover, spot, frame }
  let lassoBtn = null, lassoOffBtn = null
  function traceSlider(label, min, max, step, show, onChange) {
    const input = document.createElement('input')
    input.type = 'range'
    input.min = String(min)
    input.max = String(max)
    input.step = String(step)
    const { wrap: wrapT, shown: value, place } = measureRow(label, { range: input })
    traceRow.append(wrapT)
    const slider = {
      wrap: wrapT,
      set(v) { input.value = String(v); value.textContent = show(v); place() },
    }
    input.addEventListener('input', () => {
      if (!trace) return
      const v = Number(input.value)
      value.textContent = show(v)
      onChange(v)
      // While the slider moves, trace again once it rests a moment.
      clearTimeout(traceTimer)
      traceTimer = setTimeout(() => { traceTimer = 0; updateTrace() }, 60)
    })
    return slider
  }
  function updateTrace() {
    if (!trace || !photo || !photoPixels) return
    const size = objectSize()
    // Drawn round with the lasso, the object is what the lasso holds; else it is searched for with the threshold.
    const f = trace.outline ? outlineObject(photoPixels, trace.outline) : findObject(photoPixels, { threshold: trace.threshold })
    trace.found = f
    trace.result = f.ok ? photoProfile(f, { ...size, tolerance: 0.001, maxPoints: trace.points, cornerAngle: trace.cornerAngle }) : f
    if (f.ok) Object.assign(photo, photoPlacement(photoPx, f.box, size))
    // While the lasso is laid, its hint stays.
    if (!lasso) photoHint(trace.result.ok ? tr(trace.outline ? 'vaseDraw.traceLassoResult' : 'vaseDraw.traceHint', { points: trace.result.profilePoints.length }) : trace.result.notes.map(api.note).join(' '))
    render()
  }
  function startTrace() {
    if (!photo || !photoPixels || !(found?.ok || api.edgeLasso)) return
    setPointTool(false)
    calib = null
    // To start, what Take outline would give: its threshold and its number of points.
    const searched = Boolean(found?.ok)
    const first = searched ? photoProfile(found, objectSize()) : null
    trace = { threshold: searched ? found.threshold : 0.25, points: first?.ok ? first.profilePoints.length : 8, cornerAngle: 20, found, result: null, searched, outline: null, placed: { x0: photo.x0, y0: photo.y0, w: photo.w, h: photo.h } }
    traceThreshold.set(Math.round(trace.threshold * 100))
    tracePoints.set(trace.points)
    traceCorners.set(trace.cornerAngle)
    traceRow.hidden = false
    photoState()
    lassoState()
    // Where the search found nothing (a busy background), the lasso is the way to the object.
    if (searched) updateTrace()
    else startLasso()
  }
  /** Trace off: with `apply`, its outline becomes the body form and the photo stays on the object as found; else all is as before. */
  function stopTrace(apply) {
    if (!trace) return
    // A slider moved a moment ago: its retrace still waits, so the outline shown is the one before it.
    if (apply && traceTimer) { clearTimeout(traceTimer); traceTimer = 0; updateTrace() }
    const done = trace
    endTrace()
    if (apply && done.result?.ok) {
      found = done.found
      placeFound()
      photoHint(api.photoProfile(done.result))
      return
    }
    if (photo && found?.ok) Object.assign(photo, photoPlacement(photoPx, found.box, objectSize()))
    else if (photo) Object.assign(photo, done.placed)
    photoHint(boardHint)
    render()
  }
  function endTrace() {
    clearTimeout(traceTimer)
    traceTimer = 0
    stopLasso()
    trace = null
    traceRow.hidden = true
    if (traceBtn) photoState()
  }
  // A spot of the photo in its pixels (y down) and in mm on the board (y up), and back.
  const photoToMm = ([u, v]) => [photo.x0 + (u / photoPx.width) * photo.w, photo.y0 + (1 - v / photoPx.height) * photo.h]
  const mmToPhoto = ([x, y]) => [((x - photo.x0) / photo.w) * photoPx.width, (1 - (y - photo.y0) / photo.h) * photoPx.height]
  const onPhoto = ([u, v]) => u >= 0 && v >= 0 && u <= photoPx.width && v <= photoPx.height
  const lassoReady = () => (lassoPicture ??= api.edgeLasso.prepare(photoPixels))
  function startLasso() {
    if (!trace || !api.edgeLasso || !photoPixels) return
    setPointTool(false)
    lasso = { anchors: [], draft: [], hover: [], spot: null, frame: 0 }
    svg.classList.add('vz-lassoing')
    // Enter and Escape go to the board from now on.
    svg.focus({ preventScroll: true })
    photoHint(tr('vaseDraw.traceLassoHint'))
    lassoState()
    render()
  }
  function stopLasso() {
    if (lasso) cancelAnimationFrame(lasso.frame)
    lasso = null
    svg.classList.remove('vz-lassoing')
    lassoState()
  }
  /** The lasso's buttons, and the threshold: of no use while the lasso holds the object, or when the search found nothing. */
  function lassoState() {
    if (!lassoBtn) return
    lassoBtn.setAttribute('aria-pressed', String(Boolean(lasso)))
    lassoOffBtn.hidden = !trace?.outline
    traceThreshold.wrap.hidden = Boolean(trace?.outline) || !trace?.searched
  }
  /** A click on the photo while the lasso is on: the next spot, moved onto the edge near it - or, on the first spot, the line closed. */
  function lassoClick(event) {
    if (!lasso || !photo) return false
    svg.focus({ preventScroll: true })
    const spot = mmToPhoto(mmOf(event))
    if (!onPhoto(spot)) return true
    if (lasso.anchors.length >= 3) {
      const [fx, fy] = photoToMm(lasso.anchors[0])
      const [mx, my] = mmOf(event)
      if (Math.hypot(fx - mx, fy - my) * pxPerMm() <= 8) { closeLasso(); return true }
    }
    const picture = lassoReady()
    const at = api.edgeLasso.snap(picture, spot)
    const last = lasso.anchors[lasso.anchors.length - 1]
    if (last && last[0] === at[0] && last[1] === at[1]) return true
    // A way to the pointer still being looked for runs from the spot before.
    cancelAnimationFrame(lasso.frame)
    lasso.frame = 0
    lasso.draft = last ? [...lasso.draft, ...api.edgeLasso.path(picture, last, at).slice(1)] : [at]
    lasso.anchors.push(at)
    lasso.hover = []
    render()
    return true
  }
  /** The pointer over the board while the lasso is on: the way on to it along the edges, looked for once a frame at most. */
  function lassoHover(event) {
    if (!lasso?.anchors.length || !photo) return
    lasso.spot = mmToPhoto(mmOf(event))
    if (lasso.frame) return
    lasso.frame = requestAnimationFrame(() => {
      if (disposed || !lasso || !photo || !photoPixels) return
      lasso.frame = 0
      const picture = lassoReady()
      lasso.hover = onPhoto(lasso.spot) ? api.edgeLasso.path(picture, lasso.anchors[lasso.anchors.length - 1], api.edgeLasso.snap(picture, lasso.spot)) : []
      drawTrace(pxPerMm())
    })
  }
  /** Closes the line (three spots at least) back to its first spot along the edge: from now on the object is what it holds. */
  function closeLasso() {
    if (!lasso || lasso.anchors.length < 3 || !trace) return
    const back = api.edgeLasso.path(lassoReady(), lasso.anchors[lasso.anchors.length - 1], lasso.anchors[0]).slice(1, -1)
    trace.outline = [...lasso.draft, ...back]
    stopLasso()
    updateTrace()
    fit()
  }
  /** Throws away the line laid so far; the lasso stays on. */
  function discardLassoLine() {
    cancelAnimationFrame(lasso.frame)
    Object.assign(lasso, { anchors: [], draft: [], hover: [], frame: 0 })
    render()
  }
  /** The lasso over the photo: the line laid, the way on to the pointer, the spots clicked (the first filled), and a closed one dashed. */
  function drawLasso(ppm) {
    if (!photo || !trace) return
    const inMm = (points) => points.map(photoToMm)
    if (trace.outline) svgEl('path', { class: 'vz-lasso vz-lasso-done', d: pathOf(inMm(trace.outline), true) }, traceG)
    if (!lasso) return
    if (lasso.draft.length > 1) svgEl('path', { class: 'vz-lasso', d: pathOf(inMm(lasso.draft), false) }, traceG)
    if (lasso.hover.length > 1) svgEl('path', { class: 'vz-lasso vz-lasso-hover', d: pathOf(inMm(lasso.hover), false) }, traceG)
    lasso.anchors.forEach((spot, i) => {
      const [x, y] = photoToMm(spot)
      svgEl('circle', { class: `vz-lasso-knob${i ? '' : ' vz-first'}`, cx: x, cy: y, r: (i ? 4 : 5.5) / ppm }, traceG)
    })
  }
  /** Trace's outline over the photo: the body form both sides of the axis, its points on the drawn side - corners square. */
  function drawTrace(ppm) {
    traceG.replaceChildren()
    drawLasso(ppm)
    const result = trace?.result
    if (!result?.ok) return
    const pts = result.profilePoints
    const f = profileFunction(pts)
    const maxR = Math.max(...pts.map((pt) => pt[1]))
    const R = result.diameter / 2
    const H = result.height
    const right = []
    for (let k = 0; k <= 240; k++) right.push([(Math.max(0.02, f(k / 240)) * R) / maxR, (k / 240) * H])
    svgEl('path', { class: 'vz-trace', d: pathOf([...right, ...right.slice().reverse().map(([x, y]) => [-x, y])], true) }, traceG)
    const s = 5 / ppm
    for (const pt of pts) {
      const x = (-pt[1] * R) / maxR
      const y = pt[0] * H
      if (pt[2] === PROFILE_CORNER) svgEl('rect', { class: 'vz-trace-knob', x: x - s, y: y - s, width: 2 * s, height: 2 * s }, traceG)
      else svgEl('circle', { class: 'vz-trace-knob', cx: x, cy: y, r: s }, traceG)
    }
  }
  if (api.photo) {
    photoFile.addEventListener('change', () => {
      const f = photoFile.files?.[0]
      photoFile.value = ''
      if (!f) return
      const load = ++photoLoad
      const href = URL.createObjectURL(f)
      const img = new Image()
      img.onload = () => {
        // The board went or a newer photo / Photo off superseded this load: nothing shows it any more.
        if (disposed || load !== photoLoad) { URL.revokeObjectURL(href); return }
        if (photo) URL.revokeObjectURL(photo.href)
        endTrace()
        lassoPicture = null
        const [, , , by1] = api.bounds()
        const h = Math.max(10, by1 / 1.04)
        const w = (h * img.naturalWidth) / Math.max(1, img.naturalHeight)
        photo = { href, x0: -w / 2, y0: 0, w, h, opacity: Number(opacity.value) }
        calib = null
        // Search for the object - scaled down to at most 1200 pixels (precise enough, fast).
        found = null
        try {
          const s = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight))
          const c = document.createElement('canvas')
          c.width = Math.max(1, Math.round(img.naturalWidth * s))
          c.height = Math.max(1, Math.round(img.naturalHeight * s))
          const ctx = c.getContext('2d', { willReadFrequently: true })
          ctx.drawImage(img, 0, 0, c.width, c.height)
          photoPx = { width: c.width, height: c.height }
          photoPixels = { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data }
          found = findObject(photoPixels)
        } catch (error) {
          found = { ok: false, notes: [tr('vaseDraw.photoUnreadable', { error: error?.message || String(error) })] }
        }
        if (found.ok) { placeFound(); return }
        photoState()
        render()
        photoHint(`${found.notes.map(api.note).join(' ')} ${tr('vaseDraw.photoNotFound')}`)
      }
      img.onerror = () => {
        URL.revokeObjectURL(href)
        if (disposed || load !== photoLoad) return
        photoHint(tr('vaseDraw.imageUnreadable'))
      }
      img.src = href
    })
    photoRow.append(photoFile, sizeH.wrap, sizeD.wrap)
    for (const f of [sizeH, sizeD]) {
      const commit = () => {
        f.edited = f.input.value.trim() !== ''
        if (f.edited && !(parseNum(f.input.value) > 0)) { photoHint(tr('vaseDraw.sizeInvalid')); return }
        syncSize()
        if (trace) updateTrace()
        else if (photo && found?.ok) placeFound()
      }
      f.input.addEventListener('change', commit)
      f.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } })
      // The slider: the photo and the vase follow it roughly, and finely once it is let go; the view waits until then.
      f.range.addEventListener('input', () => {
        sizing = f
        f.edited = true
        f.input.value = nf(Number(f.range.value), 1)
        if (trace) {
          clearTimeout(traceTimer)
          traceTimer = setTimeout(() => { traceTimer = 0; updateTrace() }, 60)
        } else if (photo && found?.ok) {
          const size = objectSize()
          Object.assign(photo, photoPlacement(photoPx, found.box, size))
          sizingVase = true
          api.photoFit(size, true)
          render()
        }
      })
      const letGo = () => {
        if (sizing !== f || disposed) return
        sizing = null
        const whole = sizingVase
        sizingVase = false
        if (whole) api.finish()
        if (whole && !trace && photo && found?.ok) placeFound()
        else syncSize()
      }
      // 'change' does not come when the slider is let go where it was taken (see `field`).
      for (const type of ['change', 'pointerup', 'pointercancel', 'lostpointercapture', 'blur']) f.range.addEventListener(type, letGo)
    }
    photoBtn = button(photoRow, tr('vaseDraw.addPhoto'), tr('vaseDraw.addPhotoTitle'), () => photoFile.click())
    outlineBtn = button(photoRow, tr('vaseDraw.takeOutline'), tr('vaseDraw.takeOutlineTitle'), () => {
      endTrace()
      const r = photoProfile(found, objectSize())
      photoHint(api.photoProfile(r))
    })
    traceBtn = button(photoRow, tr('vaseDraw.trace'), tr('vaseDraw.traceTitle'), () => (trace ? stopTrace(false) : startTrace()))
    traceThreshold = traceSlider(tr('vaseDraw.traceThreshold'), 1, 99, 1, (v) => `${nf(v, 0)} %`, (v) => { trace.threshold = v / 100 })
    tracePoints = traceSlider(tr('vaseDraw.tracePoints'), 3, MAX_PROFILE_POINTS, 1, (v) => nf(v, 0), (v) => { trace.points = v })
    traceCorners = traceSlider(tr('vaseDraw.traceCorners'), 5, 180, 1, (v) => (v >= 180 ? tr('vaseDraw.traceNoCorners') : `${nf(v, 0)}°`), (v) => { trace.cornerAngle = v })
    if (api.edgeLasso) {
      lassoBtn = button(traceRow, tr('vaseDraw.traceLasso'), tr('vaseDraw.traceLassoTitle'), () => {
        if (!lasso) { startLasso(); return }
        stopLasso()
        updateTrace()
      })
      lassoOffBtn = button(traceRow, tr('vaseDraw.traceLassoOff'), tr('vaseDraw.traceLassoOffTitle'), () => {
        if (!trace) return
        trace.outline = null
        stopLasso()
        // Without an object found, the lasso is the only way to it: it starts again.
        if (trace.searched) updateTrace()
        else startLasso()
      })
      lassoOffBtn.hidden = true
    }
    button(traceRow, tr('vaseDraw.traceApply'), tr('vaseDraw.traceApplyTitle'), () => stopTrace(true))
    button(traceRow, tr('vaseDraw.traceCancel'), null, () => stopTrace(false))
    calibBtn = button(photoRow, tr('vaseDraw.calibrate'), tr('vaseDraw.calibrateTitle'), () => {
      stopTrace(false)
      setPointTool(false)
      calib = calib ? null : { points: [] }
      photoState()
      render()
      photoHint(calib ? tr('vaseDraw.calibrateFirst') : boardHint)
    })
    photoRow.append(distWrap)
    applyBtn = button(photoRow, tr('vaseDraw.apply'), tr('vaseDraw.applyTitle'), () => {
      const real = parseNum(dist.value)
      const [[ax, ay], [bx, by]] = calib.points
      const d = Math.hypot(bx - ax, by - ay)
      if (!(real > 0) || !(d > 0)) { photoHint(tr('vaseDraw.distanceInvalid')); return }
      const f = real / d
      // Position of A in the photo (as a fraction), then scale and put A at (0, 0).
      const u = (ax - photo.x0) / photo.w, v = (ay - photo.y0) / photo.h
      photo.w *= f
      photo.h *= f
      photo.x0 = -u * photo.w
      photo.y0 = -v * photo.h
      calib = null
      photoState()
      fit()
      photoHint(tr('vaseDraw.calibrated', { distance: nf(real, 1) }))
    })
    opacity.addEventListener('input', () => { showOpacity(); if (photo) { photo.opacity = Number(opacity.value); drawPhoto() } })
    photoRow.append(opacityWrap)
    offBtn = button(photoRow, tr('vaseDraw.photoOff'), tr('vaseDraw.photoOffTitle'), () => {
      photoLoad += 1
      if (photo) URL.revokeObjectURL(photo.href)
      endTrace()
      photo = null
      photoPixels = null
      lassoPicture = null
      calib = null
      found = null
      photoState()
      render()
      photoHint(boardHint)
    })
    photoState()
  }
  /** A click without dragging while calibrating: remember the point. */
  function calibClick(event) {
    if (!calib || !photo || calib.points.length >= 2) return false
    calib.points.push(mmOf(event))
    if (calib.points.length === 1) photoHint(tr('vaseDraw.calibrateSecond'))
    else {
      const [[ax, ay], [bx, by]] = calib.points
      dist.value = nf(Math.hypot(bx - ax, by - ay), 1)
      photoHint(tr('vaseDraw.calibrateDistance'))
      cancelAnimationFrame(calibFocusFrame)
      calibFocusFrame = requestAnimationFrame(() => { calibFocusFrame = 0; if (!disposed) dist.focus() })
    }
    photoState()
    render()
    return true
  }

  // Position (two values) and angle: a number field (comma or point) and a slider. The slider is one drag, like a
  // point's: rough while it moves, fine once it is let go. Its ends stay put until then, though the vase grows with it.
  let sliding = null
  let slideWhole = false
  const endSlide = () => {
    if (!sliding || disposed) return
    sliding = null
    const whole = slideWhole
    api.finish()
    if (whole && !shapeInView()) fit()
    else render()
  }
  const field = (label, unit, onSet, snaps) => {
    const input = document.createElement('input')
    input.type = 'text'
    input.inputMode = 'decimal'
    input.autocomplete = 'off'
    const range = document.createElement('input')
    range.step = '0.1'
    const { wrap: wrapF, place } = measureRow(label, { input, unit, range })
    const commit = () => {
      const n = parseNum(input.value)
      if (n !== null && selected !== null) onSet(n, false)
      render()
    }
    input.addEventListener('change', commit)
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit() } })
    range.addEventListener('input', () => {
      if (selected === null) return
      if (!sliding) slideWhole = shapeInView()
      sliding = range
      const n = Number(range.value)
      onSet(snaps ? snaps(n) : n, true)
    })
    // 'change' does not come when the slider is let go where it was taken: the release ends the drag as well.
    for (const type of ['change', 'pointerup', 'pointercancel', 'lostpointercapture', 'blur']) range.addEventListener(type, endSlide)
    numRow.append(wrapF)
    /** Shows a value (null: no point) between the slider's ends; the slider being dragged is left alone. */
    const show = (v, ends, off) => {
      if (document.activeElement !== input) input.value = v === null ? '' : nf(v, 1)
      input.disabled = off
      range.disabled = off
      if (sliding === range) return
      const [lo, hi] = v === null || !ends ? [0, 1] : [Math.min(ends[0], v), Math.max(ends[1], v)]
      range.min = String(Math.ceil(lo * 10) / 10)
      range.max = String(Math.max(Math.ceil(lo * 10), Math.floor(hi * 10)) / 10)
      range.value = v === null ? range.min : String(v)
      place()
    }
    return { wrap: wrapF, input, show }
  }
  const [la, lb, lc] = api.fieldLabels
  const [ua, ub] = api.fieldUnits ?? ['mm', 'mm']
  const fA = field(la, ua, (n, draft) => api.setCoord(selected, 0, n, draft), snappedAcross)
  const fB = field(lb, ub, (n, draft) => api.setCoord(selected, 1, n, draft), (n) => toStep(n, snapStep()))
  const fAngle = field(lc, '°', (n, draft) => api.setAngle(selected, n, draft))

  /* ---------- Drawing ---------- */
  function drawGrid() {
    gridG.replaceChildren()
    labelG.replaceChildren()
    const ppm = pxPerMm()
    const step = STEPS.find((s) => s * ppm >= 9) ?? 100
    const major = MAJOR[step]
    // Across in the view's own unit (mm or degrees).
    const xs = xScale()
    const degrees = Boolean(api.xScale)
    const stepX = degrees ? DEG_STEPS.find((s) => s * xs * ppm >= 9) ?? 180 : step
    const majorX = degrees ? DEG_MAJOR[stepX] : major
    const x1 = view.x0 + view.w, y1 = view.y0 + view.h
    let minor = '', majorD = ''
    for (let v = Math.ceil(view.x0 / xs / stepX) * stepX; v * xs <= x1; v += stepX) {
      const seg = `M${v * xs} ${view.y0}V${y1}`
      if (Math.abs(v / majorX - Math.round(v / majorX)) < 1e-6) majorD += seg
      else minor += seg
    }
    for (let y = Math.ceil(view.y0 / step) * step; y <= y1; y += step) {
      const seg = `M${view.x0} ${y}H${x1}`
      if (Math.abs(y / major - Math.round(y / major)) < 1e-6) majorD += seg
      else minor += seg
    }
    svgEl('path', { class: 'vz-g-minor', d: minor }, gridG)
    svgEl('path', { class: 'vz-g-major', d: majorD }, gridG)
    // The zero lines in their axes' colours, as on the sketch's sheet.
    svgEl('path', { class: 'vz-g-zero-x', d: `M${view.x0} 0H${x1}` }, gridG)
    svgEl('path', { class: 'vz-g-zero-y', d: `M0 ${view.y0}V${y1}` }, gridG)
    // Labels of the major lines in mm, along the bottom and the left edge.
    const font = 11 / ppm
    for (let v = Math.ceil(view.x0 / xs / majorX) * majorX; v * xs <= x1; v += majorX) {
      svgEl('text', { class: 'vz-g-label', x: v * xs + 3 / ppm, y: -(view.y0 + 4 / ppm), 'font-size': font }, labelG).textContent = `${nf(Math.abs(v) < 1e-9 ? 0 : v, 0)}${degrees ? '°' : ''}`
    }
    for (let y = Math.ceil(view.y0 / major) * major; y <= y1; y += major) {
      if (Math.abs(y - view.y0) < 12 / ppm) continue
      // Beside the zoom buttons, not under them.
      const beside = (y1 - y) * ppm < ZOOM_BAR_BOTTOM_PX
      svgEl('text', { class: 'vz-g-label', x: view.x0 + (beside ? ZOOM_BAR_PX - 4 : 4) / ppm, y: -(y + 3 / ppm), 'font-size': font }, labelG).textContent = nf(Math.abs(y) < 1e-9 ? 0 : y, 0)
    }
  }

  function render() {
    if (!view) { fit(); return }
    applyView()
    drawPhoto()
    if (api.photo) syncSize()
    drawGrid()
    shapeG.replaceChildren()
    knobG.replaceChildren()
    const ppm = pxPerMm()
    const ctx = { ppm, labelG, shapeG, svgEl, view }
    api.drawShape(shapeG, ctx)
    drawTrace(ppm)
    const ro = api.readonly?.()
    // While calibrating, the foot often lies where the note "comes from the settings" is shown.
    readonly.hidden = !ro || Boolean(calib)
    if (ro) readonly.replaceChildren(...ro)
    const pts = api.pointsMm()
    if (selected !== null && selected >= pts.length) selected = null
    if (ro) {
      selected = null
      setPointTool(false)
    }
    // Double-click on the line: insert a point (the svg's 'dblclick' below does it).
    const curve = api.editCurve?.()
    // While the lasso is laid, clicks belong to it: the points lie on the vase's edge, just where it is clicked.
    const editable = !ro && !lasso
    if (curve && editable) svgEl('path', { class: 'vz-curve-hit', d: pathOf(curve, false) }, shapeG)
    const r = 6 / ppm
    if (editable) {
      pts.forEach((pt, i) => {
        const hit = svgEl('circle', { class: 'vz-hit', cx: pt.x, cy: pt.y, r: 15 / ppm }, knobG)
        if (pt.kind === 'ecke') svgEl('rect', { class: `vz-knob${i === selected ? ' sel' : ''}`, x: pt.x - r, y: pt.y - r, width: 2 * r, height: 2 * r }, knobG)
        else svgEl('circle', { class: `vz-knob${i === selected ? ' sel' : ''}`, cx: pt.x, cy: pt.y, r }, knobG)
        hit.addEventListener('pointerdown', (event) => {
          event.preventDefault()
          event.stopPropagation()
          // One drag at a time: a second finger does not take over the one that runs.
          if (drag) return
          selected = i
          // A click here does something of its own with the tool on or with Alt: only a real move then drags the point.
          const click = event.button !== 0 ? null : pointTool ? 'remove' : event.altKey ? 'kind' : null
          drag = { kind: 'point', pointerId: event.pointerId, index: i, whole: shapeInView(), click, start: [event.clientX, event.clientY], moved: false, off: offsetFrom([pt.x, pt.y], event) }
          capturePointer(svg, event.pointerId)
          svg.focus({ preventScroll: true })
          render()
        })
      })
    }
    // Handle at the selected point: a line with two ends, both draggable.
    if (selected !== null && !ro) {
      // Each side of it, null where the line is straight there or ends.
      const tangents = api.tangentMm(selected, ppm)
      if (tangents) {
        const p = pts[selected]
        for (const [sign, t] of [[1, tangents.after], [-1, tangents.before]]) {
          if (!t) continue
          svgEl('line', { class: 'vz-tangent', x1: p.x, y1: p.y, x2: p.x + sign * t[0], y2: p.y + sign * t[1] }, knobG)
          const ex = p.x + sign * t[0], ey = p.y + sign * t[1]
          svgEl('rect', { class: 'vz-tknob', x: ex - r * 0.75, y: ey - r * 0.75, width: 1.5 * r, height: 1.5 * r, transform: `rotate(45 ${ex} ${ey})` }, knobG)
          const hit = svgEl('circle', { class: 'vz-hit', cx: ex, cy: ey, r: 13 / ppm }, knobG)
          hit.addEventListener('pointerdown', (event) => {
            event.preventDefault()
            event.stopPropagation()
            if (drag) return
            // With Alt the two sides split, as in the sketch, and only this one moves.
            drag = { kind: 'tangent', pointerId: event.pointerId, index: selected, sign, split: event.altKey, whole: shapeInView(), start: [event.clientX, event.clientY], moved: false, off: offsetFrom([ex, ey], event) }
            capturePointer(svg, event.pointerId)
            svg.focus({ preventScroll: true })
          })
        }
      }
    }
    // Fields and buttons according to the selection.
    const sel = selected !== null ? pts[selected] : null
    for (const [kind, b] of Object.entries(kindBtns)) {
      b.disabled = !sel || (kind === 'ecke' && sel.noCorner)
      b.setAttribute('aria-pressed', String(Boolean(sel) && sel.kind === kind))
    }
    const ends = sel ? api.sliderEnds(selected) : []
    fA.show(sel ? api.coord(sel, 0) : null, ends[0], !sel || Boolean(sel.lockA))
    fB.show(sel ? api.coord(sel, 1) : null, ends[1], !sel || Boolean(sel.lockB))
    const angle = sel ? api.angle(selected) : null
    fAngle.wrap.hidden = !sel || angle === null
    fAngle.show(angle, api.angleEnds, angle === null)
    addBtn.disabled = ro || pts.length >= api.maxPoints
    delBtn.disabled = !sel || !api.canDelete(selected)
    pointGroup.hidden = Boolean(ro)
    toolBtn.disabled = Boolean(ro) || Boolean(lasso)
    editRow.querySelectorAll('button').forEach((b) => { if (b !== toolBtn && b !== addBtn && b !== delBtn && b !== svgBtn && b !== meshBtn) b.disabled = Boolean(ro) })
    if (api.canReset && !api.canReset()) resetBtn.disabled = true
    for (const { b, active } of shapeBtns) b.setAttribute('aria-pressed', String(active()))
  }

  /* ---------- Input ---------- */
  // A point or handle moves by the way the pointer has gone, not to where the pointer is: a press beside its middle,
  // or a pointer the browser places a little off, leaves it where it stands (Discussion #3274).
  const offsetFrom = ([x, y], event) => {
    const [px, py] = mmOf(event)
    return [x - px, y - py]
  }
  const dragged = (event) => {
    const [x, y] = mmOf(event)
    return [x + drag.off[0], y + drag.off[1]]
  }
  svg.addEventListener('pointerdown', (event) => {
    // Only pointers that start or join a pan/pinch are tracked on the svg; a second finger during a point/tangent/bend
    // drag is not captured here and would otherwise leak its id in `pointers` if lifted outside the board.
    if (drag && drag.kind !== 'pan') return
    if (drag && pointers.size >= 2) return
    pointers.set(event.pointerId, [event.clientX, event.clientY])
    if (pointers.size === 2 && (!drag || drag.kind === 'pan')) {
      capturePointer(svg, event.pointerId)
      svg.classList.remove('vz-panning')
      const [a, b] = [...pointers.values()]
      drag = { kind: 'pinch', dist: Math.hypot(a[0] - b[0], a[1] - b[1]), center: mmOf({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 }) }
      return
    }
    if (drag) return
    capturePointer(svg, event.pointerId)
    const onLine = event.target.classList.contains('vz-curve-hit')
    if (onLine && event.altKey && event.button === 0 && !calib) {
      // Alt + drag bends the line where it was taken; the grab need not lie on it to the pixel.
      const at = mmOf(event)
      const held = api.holdLine(at)
      if (held) {
        event.preventDefault()
        svg.focus({ preventScroll: true })
        drag = { kind: 'bend', pointerId: event.pointerId, held, off: [held.grab[0] - at[0], held.grab[1] - at[1]], start: [event.clientX, event.clientY], moved: false, whole: shapeInView() }
        svg.classList.add('vz-bending')
        return
      }
    }
    // `line`: pressed on the line - two such clicks are a double click, which adds a point there (see `end`).
    drag = { kind: 'pan', pointerId: event.pointerId, start: [event.clientX, event.clientY], view: { ...view }, moved: false, line: onLine }
    svg.classList.add('vz-panning')
  })
  /** Whether this is another pointer than the one that drags (a pinch takes both, a blur has none). */
  const otherPointer = (event) => drag.pointerId !== undefined && event.pointerId !== undefined && event.pointerId !== drag.pointerId
  /** Whether a drag has left the place it was pressed at; until then it may be a click. */
  const leftStart = (event) => {
    if (!drag.moved && Math.hypot(event.clientX - drag.start[0], event.clientY - drag.start[1]) > 3) drag.moved = true
    return drag.moved
  }
  svg.addEventListener('pointermove', (event) => {
    showAlt(event)
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, [event.clientX, event.clientY])
    if (!drag) { lassoHover(event); return }
    if (otherPointer(event)) return
    event.preventDefault()
    if (drag.kind === 'pan') {
      const ppm = pxPerMm()
      const dx = event.clientX - drag.start[0], dy = event.clientY - drag.start[1]
      if (Math.hypot(dx, dy) > 3) drag.moved = true
      view.x0 = drag.view.x0 - dx / ppm
      view.y0 = drag.view.y0 + dy / ppm
      render()
    } else if (drag.kind === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (d > 0 && drag.dist > 0) zoomAt(drag.dist / d, drag.center[0], drag.center[1])
      drag.dist = d
    } else if (drag.kind === 'point') {
      if (leftStart(event)) api.movePoint(drag.index, snapped(dragged(event)), true)
    } else if (drag.kind === 'tangent') {
      if (leftStart(event)) api.moveTangent(drag.index, dragged(event), drag.sign, pxPerMm(), true, drag.split)
    } else if (drag.kind === 'bend' && leftStart(event)) {
      const [x, y] = mmOf(event)
      api.bend(drag.held, snapped([x + drag.off[0], y + drag.off[1]]), true)
    }
  })
  // The last click on the line (a press let go without dragging): time and place, for the double click. The browser
  // sends no 'click' and no 'dblclick' for it: letting go redraws the line, so the path pressed on is gone, and a click
  // needs it (Discussion #1252). Two such clicks close together in time and place are the double click.
  let lineClick = null
  /** Whether this click comes right after another one at the same place. */
  const again = (prev, event) => Boolean(prev) && event.timeStamp - prev.t <= 500 && Math.hypot(event.clientX - prev.x, event.clientY - prev.y) <= 6
  const clickOf = (event) => ({ t: event.timeStamp, x: event.clientX, y: event.clientY })
  // The last point the tool added: a double click there means that point once, and does not take it away again.
  let toolAdded = null
  const end = (event) => {
    pointers.delete(event.pointerId)
    if (!drag || otherPointer(event)) return
    const was = drag
    drag = null
    const prev = lineClick
    lineClick = null
    svg.classList.remove('vz-panning', 'vz-bending')
    if (was.kind === 'pan' && !was.moved) {
      if (event.type !== 'pointerup') return
      if (lassoClick(event)) return
      if (calibClick(event)) return
      if (was.line) {
        if (pointTool || again(prev, event)) {
          const at = api.insertNear(mmOf(event))
          if (at !== null) {
            if (pointTool) toolAdded = clickOf(event)
            selected = at
            render()
            return
          }
        } else lineClick = clickOf(event)
      }
      selected = null
      render()
    }
    if ((was.kind === 'bend' || was.kind === 'tangent') && !was.moved) return
    if (was.kind === 'point' && was.click && !was.moved) {
      if (event.type !== 'pointerup') return
      if (was.click === 'kind') api.setKind(was.index, api.pointsMm()[was.index]?.kind === 'ecke' ? 'rund' : 'ecke')
      else if (api.canDelete(was.index) && !again(toolAdded, event)) {
        selected = null
        api.remove(was.index)
      }
      render()
      return
    }
    if (was.kind === 'point' && !was.moved) return
    if (was.kind === 'point' || was.kind === 'tangent' || was.kind === 'bend') {
      api.finish() // recompute finely
      // If the shape has grown beyond a view that showed all of it (diameter, height), let the view follow; zoomed in
      // on a part, the view stays where it was put (Discussion #1278).
      if (was.whole && !shapeInView()) fit()
    }
  }
  svg.addEventListener('pointerup', end)
  svg.addEventListener('pointercancel', end)
  // A drag whose release never comes here (the capture lost, another window in front) is let go where it is.
  const endDragOnBlur = (event) => {
    pointers.clear()
    if (drag) end(event)
  }
  // Only the board's own capture: a touch first belongs to the point pressed, which loses it to the board.
  svg.addEventListener('lostpointercapture', (event) => {
    if (event.target !== svg) return
    pointers.delete(event.pointerId)
    if (drag) end(event)
  })
  window.addEventListener('blur', endDragOnBlur)
  // While Alt is held, the line under the pointer shows that it can be bent.
  const showAlt = (event) => svg.classList.toggle('vz-alt', event.type !== 'blur' && Boolean(event.altKey) && !pointTool && !calib)
  for (const type of ['keydown', 'keyup', 'blur']) window.addEventListener(type, showAlt, true)
  svg.addEventListener('wheel', (event) => {
    event.preventDefault()
    const [mx, my] = mmOf(event)
    zoomAt(Math.exp(event.deltaY * 0.0015), mx, my)
  }, { passive: false })
  // The lasso: a double click closes the line too. (A double click on the line is counted in `end` above.)
  svg.addEventListener('dblclick', () => { if (lasso?.anchors.length >= 3) closeLasso() })
  svg.addEventListener('keydown', (event) => {
    // The lasso: Enter closes the line, Escape throws it away (and then the lasso), ahead of the window, which would close.
    if (lasso && (event.key === 'Enter' || event.key === 'Escape')) {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Enter') closeLasso()
      else if (lasso.anchors.length) discardLassoLine()
      else { stopLasso(); updateTrace() }
      return
    }
    if (selected === null) return
    const step = event.shiftKey ? 10 : 1
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[event.key]
    if (d) {
      event.preventDefault()
      const p = api.pointsMm()[selected]
      api.movePoint(selected, [p.x + d[0], p.y + d[1]], false)
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && api.canDelete(selected)) {
      event.preventDefault()
      api.remove(selected)
      selected = null
    }
  })
  // Escape puts the points' tool down first, wherever on the board the focus is; the next one closes the window.
  el.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !pointTool || event.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    setPointTool(false)
  })
  // Kept, so dispose() lets it go: an observer left watching the board kept the whole editor alive with each new one.
  const resizeWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { if (view && !disposed) render() })
  resizeWatch?.observe(svg)

  /** The board goes: timers, lasso frame, observer and photo go with it, and in-flight loads are ignored. */
  function dispose() {
    disposed = true
    photoLoad += 1
    cancelAnimationFrame(calibFocusFrame)
    calibFocusFrame = 0
    endTrace()
    resizeWatch?.disconnect()
    window.removeEventListener('blur', endDragOnBlur)
    for (const type of ['keydown', 'keyup', 'blur']) window.removeEventListener(type, showAlt, true)
    if (photo) URL.revokeObjectURL(photo.href)
    photo = null
    photoPx = null
    photoPixels = null
    lassoPicture = null
    found = null
    calib = null
  }

  const cancelActiveTool = () => {
    if (lasso) {
      if (lasso.anchors.length) discardLassoLine()
      else { stopLasso(); updateTrace() }
      return true
    }
    if (pointTool) {
      setPointTool(false)
      return true
    }
    return false
  }

  return { el, render: () => render(), fit: () => fit(), select: (i) => { selected = i; render() }, cancelActiveTool, dispose }
}

/* ------------------------------------------------------------------ */
/* Top view: cross-section                                             */
/* ------------------------------------------------------------------ */

/** The names of the ready-made cross-sections (SECTION_SHAPES). */
const SHAPE_LABELS = {
  kreis: 'vase.sectionCircle', ellipse: 'sketch.ellipse', quadrat: 'vaseDraw.shapeSquare', raute: 'vaseDraw.shapeDiamond', kreuz: 'patties.motif.cross', klee: 'vaseDraw.shapeClover',
  blume: 'vaseDraw.shapeFlower', stern: 'shape.star', schneeflocke: 'vaseDraw.shapeSnowflake', zahnrad: 'shape.gear', herz: 'shape.heart', tropfen: 'patties.motif.drop',
}

/** Drawing the cross-section: one base piece in mm; the symmetry makes the outline from it. */
export function sectionEditor({ get, set, notify, snap, tr = (key) => key, note = (text) => text, locale, readMesh }) {
  if (locale) numberLocale = locale
  const R = () => get().diameter / 2
  // Drawn also when only the upper cross-section (transition) is drawn.
  const ownPoints = () => get().section === 'gezeichnet' || get().section2 === 'gezeichnet'
  /** The circle or polygon of the settings as points, while nothing is drawn: there to drag at once (Discussion #3274). */
  const fromSettings = () => (ownPoints() ? null : sectionAsDrawn(get()))
  const drawn = () => ownPoints() || fromSettings() !== null
  /** The vase as the board draws it. Its settings stay a circle or a polygon until something is changed. */
  const shown = () => ({ ...get(), ...fromSettings() })
  /** Drawing sets the lower cross-section to `gezeichnet` (drawn) - unless the upper one already is. */
  const drawnPatch = () => (get().section2 === 'gezeichnet' ? {} : { section: 'gezeichnet', ...fromSettings() })
  const base = () => {
    const { drawPoints, drawSymmetry } = shown()
    return (drawPoints ?? DRAW_PRESETS[drawSymmetry]).map((pt) => ({ ...pt }))
  }
  const sym = () => shown().drawSymmetry
  /** Point on a mirror axis: i = 0 for half/quarter (x = 0), the last one for half (x = 0) or quarter (y = 0). */
  const axisOf = (pts, i) => {
    const last = i === pts.length - 1
    if (sym() === 'halb' && (i === 0 || last)) return 'y'
    if (sym() === 'viertel' && i === 0) return 'y'
    if (sym() === 'viertel' && last) return 'x'
    return null
  }
  /** Automatic tangent of a base point (as the curve computes it), in units of the radius. */
  const autoTangent = (pts, i) => {
    const all = drawnSectionPoints({ ...shown(), drawPoints: pts.map(({ x, y, corner }) => ({ x, y, corner })) })
    const n = all.length
    const a = all[(i - 1 + n) % n], b = all[(i + 1) % n]
    return [(b.x - a.x) / 2, (b.y - a.y) / 2]
  }
  /** The points f times as large, their tangents with them. */
  const scaled = (pts, f) => pts.map((pt) => {
    const q = { ...pt, x: pt.x * f, y: pt.y * f }
    if (pt.tx !== undefined) Object.assign(q, { tx: pt.tx * f, ty: pt.ty * f })
    if (pt.ix !== undefined) Object.assign(q, { ix: pt.ix * f, iy: pt.iy * f })
    return q
  })
  /** The tangents after and before point i as the curve takes them; a corner's are zero, the line runs straight there. */
  const sidesOf = (pts, i) => {
    const pt = pts[i]
    if (pt.corner) return { after: [0, 0], before: [0, 0] }
    const after = pt.tx !== undefined ? [pt.tx, pt.ty] : autoTangent(pts, i)
    return { after, before: pt.tx !== undefined && pt.ix !== undefined ? [pt.ix, pt.iy] : after }
  }
  /** Whether the line runs through the point without a kink: one tangent for both sides, or two in line. */
  const isSmooth = (pt) => {
    if (pt.corner) return false
    if (pt.tx === undefined || pt.ix === undefined) return true
    const a = Math.hypot(pt.tx, pt.ty), b = Math.hypot(pt.ix, pt.iy)
    return a > 1e-9 && b > 1e-9 && Math.abs(pt.tx * pt.iy - pt.ty * pt.ix) <= 1e-6 * a * b && pt.tx * pt.ix + pt.ty * pt.iy > 0
  }
  /** The tangent whose angle point i shows: the one after it, or the one before where the line leaves it straight. */
  const mainTangent = (pts, i) => {
    const { after, before } = sidesOf(pts, i)
    return Math.hypot(...after) > 1e-9 ? after : before
  }
  /** Point i with these tangents, each its own. */
  const withSides = (pt, after, before) => {
    const lim = ([x, y]) => [clamp(x, -4, 4), clamp(y, -4, 4)]
    const [tx, ty] = lim(after), [ix, iy] = lim(before)
    return { x: pt.x, y: pt.y, corner: false, tx, ty, ix, iy }
  }
  /**
   * Point i with another tangent on one side ('after' or 'before'). A smooth point turns as a whole, the other side
   * keeping its length; a corner, a split handle and a point to `split` change on that side only. On a mirror axis
   * the other side is the mirror image: smooth there means square to the axis, anything else is a tip.
   */
  function withTangent(pts, i, side, v, split) {
    const pt = pts[i]
    const axis = axisOf(pts, i)
    const smooth = !split && isSmooth(pt)
    if (axis && !smooth) {
      const mirror = axis === 'y' ? [v[0], -v[1]] : [-v[0], v[1]]
      return side === 'after' ? withSides(pt, v, mirror) : withSides(pt, mirror, v)
    }
    if (smooth && (axis || pt.ix === undefined)) {
      return { x: pt.x, y: pt.y, corner: false, tx: axis === 'x' ? 0 : clamp(v[0], -4, 4), ty: axis === 'y' ? 0 : clamp(v[1], -4, 4) }
    }
    const sides = sidesOf(pts, i)
    let other = side === 'after' ? sides.before : sides.after
    const len = Math.hypot(...v)
    if (smooth && len > 1e-9) other = v.map((c) => (c / len) * Math.hypot(...other))
    return side === 'after' ? withSides(pt, v, other) : withSides(pt, other, v)
  }
  /** Adds a point on piece `seg` at `t` of it. A piece with handles keeps its form: they get shorter with it. */
  function splitPiece(pts, seg, t, at) {
    const next = (seg + 1) % pts.length
    const a = pts[seg], b = pts[next]
    const point = { x: at[0], y: at[1], corner: false }
    if (a.tx !== undefined || b.tx !== undefined) {
      const m0 = sidesOf(pts, seg).after, m1 = sidesOf(pts, next).before
      const m = [0, 1].map((k) => {
        const p0 = k ? a.y : a.x, p1 = k ? b.y : b.x
        return (6 * t * t - 6 * t) * (p0 - p1) + (3 * t * t - 4 * t + 1) * m0[k] + (3 * t * t - 2 * t) * m1[k]
      })
      Object.assign(point, withSides(point, m.map((c) => c * (1 - t)), m.map((c) => c * t)))
      const shorter = (i, side, v) => {
        if (pts[i].corner) return pts[i]
        const sides = sidesOf(pts, i)
        if (axisOf(pts, i)) return withTangent(pts, i, side, v, false)
        return side === 'after' ? withSides(pts[i], v, sides.before) : withSides(pts[i], sides.after, v)
      }
      const ends = [shorter(seg, 'after', m0.map((c) => c * t)), shorter(next, 'before', m1.map((c) => c * (1 - t)))]
      pts[seg] = ends[0]
      pts[next] = ends[1]
    }
    pts.splice(seg + 1, 0, point)
    return seg + 1
  }
  /** Commits; the outline is scaled so that its largest radius is 1 - the diameter grows with it. */
  function commit(pts, draft) {
    const outline = sectionOutline({ ...shown(), section: 'gezeichnet', drawPoints: pts })
    // (Not Math.max(...): an outline can have more points than a call takes arguments.)
    let M = -Infinity
    for (const [x, y] of outline) M = Math.max(M, Math.hypot(x, y))
    let diameter = get().diameter
    if (M > 1e-6 && Math.abs(M - 1) > 1e-4) {
      const d = clamp(diameter * M, ...LIMITS.diameter)
      diameter = d
      pts = scaled(pts, 1 / M)
    }
    set({ ...drawnPatch(), drawPoints: pts, diameter }, { draft })
  }
  const toUnit = ([x, y]) => [x / R(), y / R()]

  const board = drawingBoard({
    tr,
    snap,
    note,
    ariaLabel: tr('vaseDraw.sectionAria'),
    maxPoints: MAX_DRAW_POINTS,
    notify,
    svgTitle: tr('vaseDraw.sectionSvgTitle'),
    importSvg(text) {
      const r = svgToSection(text)
      if (!r.ok) return tr('vaseDraw.sectionNotTaken', { notes: r.notes.map(note).join(' ') })
      set({ ...drawnPatch(), drawSymmetry: 'frei', drawPoints: r.drawPoints })
      return [tr('vaseDraw.sectionTaken'), ...r.notes.map(note)].join(' ')
    },
    shapes: SECTION_SHAPES.map(([name, drawing]) => ({
      label: tr(SHAPE_LABELS[name]),
      outline: sectionOutline({ section: 'gezeichnet', ...drawing }, 12),
      active: () => drawn() && sameDrawing(shown(), drawing),
      // The circle is the settings' own, and exactly round; it has its points to drag all the same.
      apply: () => set(name === 'kreis' && get().section2 !== 'gezeichnet' ? { section: 'kreis' } : { ...drawnPatch(), ...drawing }),
    })),
    hint: tr('vaseDraw.sectionHint'),
    fieldLabels: ['X', 'Y', tr('vaseDraw.angle')],
    sliderEnds() {
      const end = sliderEnd(R(), LIMITS.diameter[1] / 2)
      return [[-end, end], [-end, end]]
    },
    angleEnds: [-180, 180],
    bounds() {
      const r = R() * 1.1
      return [-r, -r, r, r]
    },
    readonly() {
      if (drawn()) return null
      const text = document.createElement('span')
      text.textContent = tr('vaseDraw.sectionFromSettings')
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = tr('vaseDraw.drawYourself')
      b.addEventListener('click', () => set({ section: 'gezeichnet' }))
      b.style.cssText = 'min-height:30px;padding:4px 10px;border-radius:7px;border:1px solid var(--vz-accent);background:var(--vz-bg);color:var(--vz-accent);font-weight:700;cursor:pointer'
      return [text, b]
    },
    drawShape(g) {
      const r = R()
      svgEl('circle', { class: 'vz-axis', r }, g)
      const s = sym()
      // Cross-section transition: the other (not drawn) cross-section faintly behind.
      const v = get()
      if (v.section2 !== 'keiner') {
        const other = v.section === 'gezeichnet' ? secondSectionParams(v) : v.section2 === 'gezeichnet' ? v : secondSectionParams(v)
        if (other.section !== 'gezeichnet') {
          const table = sectionTable(other)
          const pts = []
          for (let k = 0; k < 720; k++) {
            const a = (2 * Math.PI * k) / 720
            pts.push([table.at(a) * r * Math.cos(a), table.at(a) * r * Math.sin(a)])
          }
          svgEl('path', { class: 'vz-ghost', d: pathOf(pts, true) }, g)
        }
      }
      if (drawn()) {
        const ext = r * 1.25
        if (s === 'halb' || s === 'viertel') svgEl('line', { class: 'vz-axis', x1: 0, y1: -ext, x2: 0, y2: ext }, g)
        if (s === 'viertel') svgEl('line', { class: 'vz-axis', x1: -ext, y1: 0, x2: ext, y2: 0 }, g)
        if (s === 'windmuehle') {
          for (let k = 0; k < shown().drawRepeat; k++) {
            const a = Math.PI / 2 - (2 * Math.PI * k) / shown().drawRepeat
            svgEl('line', { class: 'vz-axis', x1: 0, y1: 0, x2: ext * Math.cos(a), y2: ext * Math.sin(a) }, g)
          }
        }
        const outline = sectionOutline({ ...shown(), section: 'gezeichnet', drawPoints: base() }).map(([x, y]) => [x * r, y * r])
        svgEl('path', { class: 'vz-shape', d: pathOf(outline, true) }, g)
        svgEl('path', { class: 'vz-edit', d: pathOf(this.editCurve(), s === 'frei') }, g)
      } else {
        const table = sectionTable(get())
        const pts = []
        for (let k = 0; k < 720; k++) {
          const a = (2 * Math.PI * k) / 720
          const q = table.at(a) * r
          pts.push([q * Math.cos(a), q * Math.sin(a)])
        }
        svgEl('path', { class: 'vz-shape', d: pathOf(pts, true) }, g)
      }
      svgEl('circle', { cx: 0, cy: 0, r: 1.2, fill: 'currentColor', opacity: 0.35 }, g)
    },
    /** Curve of the base piece (the points one drags) in mm - for double-click and highlighting. */
    editCurve() {
      if (!drawn()) return null
      const r = R()
      const pts = base()
      const all = drawnSectionPoints({ ...shown(), drawPoints: pts })
      const outline = sectionOutline({ ...shown(), section: 'gezeichnet', drawPoints: pts }, 16)
      // The outline has 16 samples per section; the base piece spans the first sections.
      const segs = sym() === 'frei' ? all.length : pts.length - 1
      return outline.slice(0, segs * 16 + 1).map(([x, y]) => [x * r, y * r])
    },
    pointsMm() {
      if (!drawn()) return []
      const pts = base()
      return pts.map((pt, i) => ({
        x: pt.x * R(), y: pt.y * R(),
        kind: pt.corner ? 'ecke' : pt.tx !== undefined ? 'anfasser' : 'rund',
        lockA: axisOf(pts, i) === 'y', lockB: axisOf(pts, i) === 'x',
      }))
    },
    coord: (pt, k) => (k === 0 ? pt.x : pt.y),
    setCoord(i, k, v, draft = false) {
      const p = this.pointsMm()[i]
      this.movePoint(i, k === 0 ? [v, p.y] : [p.x, v], draft)
    },
    movePoint(i, mm, draft) {
      const pts = base()
      let [x, y] = toUnit(mm)
      x = clamp(x, -3, 3)
      y = clamp(y, -3, 3)
      const axis = axisOf(pts, i)
      if (axis === 'y') x = 0
      if (axis === 'x') y = 0
      pts[i] = { ...pts[i], x, y }
      commit(pts, draft)
    },
    tangentMm(i, ppm) {
      const pts = base()
      const pt = pts[i]
      if (!pt || pt.corner) return null
      const own = pt.tx !== undefined && pt.ix !== undefined
      // Like a Bezier handle: a third of the tangent; at least 28 px long, so that one can grab it.
      const handle = ([tx, ty]) => {
        const gx = (tx / 3) * R(), gy = (ty / 3) * R()
        const len = Math.hypot(gx, gy)
        const min = 28 / ppm
        if (len < 1e-9) return own ? null : [min, 0]
        return len < min ? [(gx * min) / len, (gy * min) / len] : [gx, gy]
      }
      const sides = sidesOf(pts, i)
      return { after: handle(sides.after), before: handle(sides.before) }
    },
    moveTangent(i, mm, sign, ppm, draft, split) {
      const pts = base()
      const pt = pts[i]
      const v = [3 * (mm[0] / R() - pt.x) * sign, 3 * (mm[1] / R() - pt.y) * sign]
      pts[i] = withTangent(pts, i, sign > 0 ? 'after' : 'before', v, split)
      commit(pts, draft)
    },
    /** The place on the line nearest to `mm`, taken hold of to bend it (see bend): the points in the measures of now. */
    holdLine(mm) {
      const curve = this.editCurve()
      if (!curve) return null
      let best = 0, bestD = Infinity
      curve.forEach(([x, y], k) => { const d = (x - mm[0]) ** 2 + (y - mm[1]) ** 2; if (d < bestD) { bestD = d; best = k } })
      const pts = base()
      const seg = Math.min(Math.floor(best / 16), sym() === 'frei' ? pts.length - 1 : pts.length - 2)
      return { pts, seg, t: best / 16 - seg, r: R(), grab: curve[best] }
    },
    /** Bends the held piece so that its place taken hold of lies at `mm`; the points stay put. */
    bend({ pts, seg, t, r, grab }, mm, draft) {
      const by = [0, 1].map((k) => clamp(mm[k] / r, -3, 3) - grab[k] / r)
      const next = (seg + 1) % pts.length
      const [first, second] = bendShares(t)
      const bent = pts.map((pt) => ({ ...pt }))
      const start = sidesOf(pts, seg).after, stop = sidesOf(pts, next).before
      bent[seg] = withTangent(pts, seg, 'after', start.map((c, k) => c + first * by[k]))
      bent[next] = withTangent(pts, next, 'before', stop.map((c, k) => c + second * by[k]))
      // The diameter may have grown since the line was taken hold of: the points are in the radius of then.
      commit(scaled(bent, r / R()), draft)
    },
    angle(i) {
      const pts = base()
      const pt = pts[i]
      if (!pt || pt.corner) return null
      const [tx, ty] = mainTangent(pts, i)
      return (Math.atan2(ty, tx) * 180) / Math.PI
    },
    setAngle(i, deg, draft = false) {
      const pts = base()
      const pt = pts[i]
      if (!pt || pt.corner) return
      const [tx, ty] = mainTangent(pts, i)
      const a = (deg * Math.PI) / 180
      if (pt.tx !== undefined && pt.ix !== undefined) {
        // Two tangents turn together; on a mirror axis the second is the first one's mirror image.
        const by = a - Math.atan2(ty, tx)
        const turned = ([x, y]) => [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)]
        const { after, before } = sidesOf(pts, i)
        pts[i] = axisOf(pts, i) ? withTangent(pts, i, 'after', turned(after), true) : withSides(pt, turned(after), turned(before))
        commit(pts, draft)
        return
      }
      const len = Math.hypot(tx, ty) || 0.5
      let nx = len * Math.cos(a), ny = len * Math.sin(a)
      const axis = axisOf(pts, i)
      if (axis === 'y') ny = 0
      if (axis === 'x') nx = 0
      const { ix, iy, ...rest } = pt
      pts[i] = { ...rest, tx: nx, ty: ny }
      commit(pts, draft)
    },
    setKind(i, kind) {
      const pts = base()
      const pt = pts[i]
      if (kind === 'ecke') pts[i] = { x: pt.x, y: pt.y, corner: true }
      else if (kind === 'rund') pts[i] = { x: pt.x, y: pt.y, corner: false }
      else {
        let [tx, ty] = pt.tx !== undefined ? [pt.tx, pt.ty] : autoTangent(pts, i)
        const axis = axisOf(pts, i)
        if (axis === 'y') ty = 0
        if (axis === 'x') tx = 0
        if (Math.hypot(tx, ty) < 1e-6) tx = 0.5
        pts[i] = { x: pt.x, y: pt.y, corner: false, tx, ty }
      }
      commit(pts, false)
    },
    insertAfter(i) {
      const pts = base()
      const closed = sym() === 'frei'
      let a = i ?? pts.length - 2, b = a + 1
      if (b >= pts.length) {
        if (closed) b = 0
        else { a -= 1; b -= 1 }
      }
      if (a < 0 || pts.length >= MAX_DRAW_POINTS) return null
      if (pts[a].tx !== undefined || pts[b].tx !== undefined) {
        const [x, y] = this.editCurve()[a * 16 + 8]
        const added = splitPiece(pts, a, 0.5, [x / R(), y / R()])
        commit(pts, false)
        return added
      }
      const at = b === 0 ? pts.length : b
      pts.splice(at, 0, { x: (pts[a].x + pts[b].x) / 2, y: (pts[a].y + pts[b].y) / 2, corner: false })
      commit(pts, false)
      return at
    },
    insertNear(mm) {
      const pts = base()
      if (pts.length >= MAX_DRAW_POINTS) return null
      const [ux, uy] = toUnit(mm)
      const curve = this.editCurve().map(([x, y]) => [x / R(), y / R()])
      // Nearest place on the curve; its section (16 samples per section) decides where the point goes.
      let best = 0, bestD = Infinity
      curve.forEach(([x, y], k) => { const d = (x - ux) ** 2 + (y - uy) ** 2; if (d < bestD) { bestD = d; best = k } })
      const seg = Math.min(Math.floor(best / 16), sym() === 'frei' ? pts.length - 1 : pts.length - 2)
      // Never on a point itself: the piece on one side of it would have no length.
      best = clamp(best, seg * 16 + 1, seg * 16 + 15)
      const at = splitPiece(pts, seg, best / 16 - seg, curve[best])
      commit(pts, false)
      return at
    },
    canDelete(i) {
      const pts = base()
      if (sym() === 'halb' || sym() === 'viertel') return i > 0 && i < pts.length - 1 && pts.length > 2
      return pts.length > (sym() === 'frei' ? 3 : 2)
    },
    remove(i) {
      const pts = base()
      pts.splice(i, 1)
      commit(pts, false)
    },
    /** The settings' own shape is no drawing that could go back to its default. */
    canReset: ownPoints,
    reset() { set({ drawPoints: null }) },
    finish() { set({}) },
  })
  return board
}

/* ------------------------------------------------------------------ */
/* Side view: body form                                                */
/* ------------------------------------------------------------------ */

/**
 * Drawing the body form, in mm; axis of rotation at x = 0. One draws on the left of the axis, as in the sketch's
 * revolve (Discussion #3091), and the right is its mirror image. Only the board has it on the left: the points
 * are kept as radius and height as before, so a vase drawn earlier stays as it is.
 */
export function profileEditor({ get, set, notify, snap, tr = (key) => key, note = (text) => text, locale, readMesh, edgeLasso }) {
  if (locale) numberLocale = locale
  const drawn = () => get().profile === 'gezeichnet'
  /** Normalised points [height 0..1, radius 0..1, kind?, slope?] - drawn or from the preset. */
  const normPts = () => {
    const v = get()
    return bodyProfilePoints(v).map((pt) => [...pt])
  }
  const scale = () => {
    const pts = normPts()
    const maxR = Math.max(...pts.map((pt) => pt[1]))
    return { H: get().height, R: get().diameter / 2, maxR }
  }
  /** Normalised -> mm: x = radius (on the board it lies at -x), y = height. Slope in mm: radius per height. */
  const toMm = (pt) => {
    const { H, R, maxR } = scale()
    return { x: (pt[1] * R) / maxR, y: pt[0] * H, ...kindOf(pt, R / maxR / H) }
  }
  /** The slopes (mm/mm) of the curve after and before every point, as it is drawn. */
  const slopes = () => {
    const { H, R, maxR } = scale()
    const { mL, mR } = profileSpline(normPts())
    return mR.map((after, i) => ({ after: (after * R) / maxR / H, before: (mL[i] * R) / maxR / H }))
  }
  /** One slope for point i: a corner's is the middle of its two. */
  const slopeAt = (i) => {
    const { after, before } = slopes()[i]
    return (after + before) / 2
  }
  /** The radius of the curve at height y, both in mm. */
  const radiusAt = () => {
    const { H, R, maxR } = scale()
    const f = profileFunction(normPts())
    return (y) => (Math.max(0.02, f(y / H)) * R) / maxR
  }
  /**
   * Commits from mm: height = the topmost point, diameter = the widest point; everything else
   * normalised. So dragging up or outwards changes the height or the diameter.
   */
  function commit(mmPts, draft) {
    const H = clamp(mmPts[mmPts.length - 1].y, ...LIMITS.height)
    const maxR = clamp(Math.max(...mmPts.map((p) => p.x)), LIMITS.diameter[0] / 2, LIMITS.diameter[1] / 2)
    const profilePoints = mmPts.map((p, i) => {
      const t = i === 0 ? 0 : i === mmPts.length - 1 ? 1 : clamp(p.y / H, 0, 1)
      const q = [t, clamp(p.x / maxR, 0.03, 1)]
      return [...q, ...kindValues(p, maxR / H, MAX_PROFILE_SLOPE)]
    })
    set({ profile: 'gezeichnet', profilePoints, height: H, diameter: 2 * maxR }, { draft })
  }
  const current = () => normPts().map(toMm)
  /** The curve up the height as [radius, height] in mm, 240 steps. */
  const radiusCurve = () => {
    const { H, R, maxR } = scale()
    const f = profileFunction(normPts())
    const out = []
    for (let k = 0; k <= 240; k++) out.push([(Math.max(0.02, f(k / 240)) * R) / maxR, (k / 240) * H])
    return out
  }
  /** Takes an imported body form (SVG or mesh): the points, plus height and diameter if they fit. */
  function takeProfile(r, source) {
    if (!r.ok) return tr('vaseDraw.profileNotTaken', { notes: r.notes.map(note).join(' ') })
    const patch = { profile: 'gezeichnet', profilePoints: r.profilePoints }
    const fits = (v, [a, b]) => v >= a && v <= b
    const notes = r.notes.map(note)
    if (fits(r.height, LIMITS.height) && fits(r.diameter, LIMITS.diameter)) {
      patch.height = Math.round(r.height * 10) / 10
      patch.diameter = Math.round(r.diameter * 10) / 10
    } else notes.push(tr('vaseDraw.profileOutOfLimits', { height: LIMITS.height.join('–'), diameter: LIMITS.diameter.join('–') }))
    set(patch)
    return [source === 'svg' ? tr('vaseDraw.profileTakenSvg') : source === 'photo' ? tr('vaseDraw.profileTakenPhoto') : tr('vaseDraw.profileTakenFile', { name: source }), ...notes].join(' ')
  }

  return drawingBoard({
    tr,
    snap,
    note,
    ariaLabel: tr('vaseDraw.profileAria'),
    photo: true,
    // Photo: the vase's measures as the default for the object; measures entered are taken on by the vase.
    photoSize: () => ({ height: get().height, diameter: get().diameter }),
    photoFit({ height, diameter }, draft = false) {
      if (Math.abs(height - get().height) > 1e-6 || Math.abs(diameter - get().diameter) > 1e-6) set({ height: Math.round(height * 10) / 10, diameter: Math.round(diameter * 10) / 10 }, { draft })
    },
    photoProfile: (r) => takeProfile(r, 'photo'),
    // Trace's magnetic lasso, when Layerling hands over the way along the edges.
    edgeLasso,
    maxPoints: MAX_PROFILE_POINTS,
    notify,
    svgTitle: tr('vaseDraw.profileSvgTitle'),
    importSvg(text) {
      return takeProfile(svgToProfile(text), 'svg')
    },
    meshTitle: tr('vaseDraw.profileMeshTitle'),
    // Without a reader (readMesh), no button for it.
    importMesh: readMesh ? async (name, bytes, isDisposed) => {
      const soup = await readMesh(name, bytes)
      if (isDisposed?.()) return null
      return takeProfile(meshToProfile(soup), name)
    } : undefined,
    hint: tr('vaseDraw.profileHint'),
    fieldLabels: [tr('vaseDraw.radius'), tr('vaseDraw.height'), tr('vaseDraw.angle')],
    /** The radius with room to grow; the height between the neighbours, the top point's with room to grow. */
    sliderEnds(i) {
      const pts = current()
      const { H, R } = scale()
      const top = i === pts.length - 1 ? sliderEnd(H, LIMITS.height[1]) : pts[i + 1].y - 0.5
      return [[0.5, sliderEnd(R, LIMITS.diameter[1] / 2)], i === 0 ? [0, 1] : [i === pts.length - 1 ? Math.max(LIMITS.height[0], pts[i - 1].y + 0.5) : pts[i - 1].y + 0.5, top]]
    },
    angleEnds: [-88, 88],
    bounds() {
      const { H } = scale()
      // A line bent outwards is wider than the widest point.
      const R = Math.max(...radiusCurve().map(([x]) => x))
      return [-R * 1.05, -H * 0.04, R * 1.05, H * 1.04]
    },
    drawShape(g, ctx) {
      const drawnSide = this.editCurve()
      const outline = [...drawnSide, ...drawnSide.slice().reverse().map(([x, y]) => [-x, y])]
      svgEl('path', { class: 'vz-shape', d: pathOf(outline, true) }, g)
      svgEl('path', { class: 'vz-edit', d: pathOf(drawnSide, false) }, g)
      // The axis of rotation as the sketch's revolve shows it: up the whole board, its name at the top, left of it. The
      // print bed is the grid's zero line.
      const { y0, h } = ctx.view
      svgEl('line', { class: 'vz-revolve', x1: 0, y1: y0, x2: 0, y2: y0 + h }, g)
      svgEl('text', { class: 'vz-revolve-label', x: -5 / ctx.ppm, y: -(y0 + h - 18 / ctx.ppm), 'font-size': 12 / ctx.ppm }, ctx.labelG).textContent = tr('sketch.revolveAxis')
    },
    editCurve: () => radiusCurve().map(([x, y]) => [-x, y]),
    pointsMm() {
      // The lowest point stays on the print bed (height fixed).
      return current().map((p, i) => ({ ...p, x: -p.x, lockB: i === 0 }))
    },
    coord: (pt, k) => (k === 0 ? -pt.x : pt.y),
    setCoord(i, k, v, draft = false) {
      const p = this.pointsMm()[i]
      this.movePoint(i, k === 0 ? [-v, p.y] : [p.x, v], draft)
    },
    movePoint(i, [boardX, y], draft) {
      const pts = current()
      const n = pts.length
      const x = Math.max(0.5, -boardX)
      if (i === 0) y = 0
      else if (i === n - 1) y = Math.max(pts[n - 2].y + 0.5, y)
      else y = clamp(y, pts[i - 1].y + 0.5, pts[i + 1].y - 0.5)
      pts[i] = { ...pts[i], x, y }
      commit(pts, draft)
    },
    tangentMm(i, ppm) {
      const pts = current()
      if (!pts[i] || pts[i].kind === 'ecke') return null
      // Direction (radius, height) = (s, 1), the radius to the left, 40 px long on screen.
      const line = (s) => {
        const len = Math.hypot(s, 1)
        const L = 40 / ppm
        return [(-s / len) * L, (1 / len) * L]
      }
      return tangentSides(pts[i], slopes()[i], line)
    },
    moveTangent(i, [x, y], sign, ppm, draft, split) {
      const pts = current()
      const p = pts[i]
      let dx = (-x - p.x) * sign, dy = (y - p.y) * sign
      // Never overhanging: the line always points up (at most nearly horizontal).
      if (dy < 0) { dx = -dx; dy = -dy }
      dy = Math.max(dy, Math.abs(dx) / 40)
      pts[i] = withSlope(pts, slopes(), i, sign > 0 ? 'after' : 'before', dx / dy, split)
      commit(pts, draft)
    },
    /** Takes hold of the line to bend it (see bend). */
    holdLine([boardX, y]) {
      const held = holdLine(current(), slopes(), radiusAt(), y)
      return held && { ...held, grab: [-held.grab[0], held.grab[1]] }
    },
    /** Bends the held piece so that the line passes through the place on the board; the points stay put. */
    bend(held, [boardX, y], draft) {
      commit(bentPoints(held, [clamp(-boardX, 0.5, LIMITS.diameter[1] / 2), y]), draft)
    },
    angle(i) {
      const pts = current()
      if (!pts[i] || pts[i].kind === 'ecke') return null
      return (Math.atan(isSplit(pts[i]) ? pts[i].slope ?? pts[i].before : slopeAt(i)) * 180) / Math.PI
    },
    setAngle(i, deg, draft = false) {
      const pts = current()
      if (!pts[i] || pts[i].kind === 'ecke') return
      pts[i] = turnedSlope(pts[i], deg, (MAX_PROFILE_SLOPE * scale().R) / scale().H)
      commit(pts, draft)
    },
    setKind(i, kind) {
      const pts = current()
      const slope = kind === 'anfasser' ? slopeAt(i) : null
      pts[i] = { x: pts[i].x, y: pts[i].y, kind, slope }
      commit(pts, false)
    },
    insertAfter(i) {
      const pts = current()
      let a = i ?? pts.length - 2, b = a + 1
      if (b >= pts.length) { a -= 1; b -= 1 }
      if (a < 0 || pts[b].y - pts[a].y < 2 || pts.length >= MAX_PROFILE_POINTS) return null
      const y = (pts[a].y + pts[b].y) / 2
      pts.splice(b, 0, pointBetween(pts[b - 1], pts[b], slopes()[b - 1].after, slopes()[b].before, radiusAt()(y), y))
      commit(pts, false)
      return b
    },
    insertNear([, y]) {
      const pts = current()
      if (pts.length >= MAX_PROFILE_POINTS) return null
      const b = pts.findIndex((p) => p.y > y)
      if (b <= 0 || y - pts[b - 1].y < 1 || pts[b].y - y < 1) return null
      pts.splice(b, 0, pointBetween(pts[b - 1], pts[b], slopes()[b - 1].after, slopes()[b].before, radiusAt()(y), y))
      commit(pts, false)
      return b
    },
    canDelete: (i) => i > 0 && i < current().length - 1,
    remove(i) {
      const pts = current()
      pts.splice(i, 1)
      commit(pts, false)
    },
    reset() { set({ profile: 'gezeichnet', profilePoints: DRAW_PROFILE.map((pt) => [...pt]) }) },
    finish() { set({}) },
  })
}

/* ------------------------------------------------------------------ */
/* Twist curve: angle per height                                       */
/* ------------------------------------------------------------------ */

/**
 * Drawing the twist of the cross-section as a curve: the angle (degrees) across, the height (mm)
 * upwards. One point at the bottom and one at the top; free in between. While the twist is even
 * (sliders), the board only shows it - "Draw as a curve" takes it over as points.
 */
export function twistEditor({ get, set, notify, snap, tr = (key) => key, note = (text) => text, locale, readMesh }) {
  if (locale) numberLocale = locale
  const curve = () => get().twistMode === 'kurve'
  const H = () => get().height
  // 180 degrees as wide as the vase is tall - a sway of a few degrees stays visible.
  const xs = () => H() / 180
  const normPts = () => (get().twistPoints ?? twistPointsFrom(get())).map((pt) => [...pt])
  const toMm = (pt) => ({ x: pt[1] * xs(), y: pt[0] * H(), ...kindOf(pt, xs() / H()) })
  const current = () => normPts().map(toMm)
  /** The slopes of the curve after and before every point, in mm across per mm upwards, as the curve computes them. */
  const slopes = () => {
    const { mL, mR } = profileSpline(normPts())
    return mR.map((after, i) => ({ after: (after * xs()) / H(), before: (mL[i] * xs()) / H() }))
  }
  /** One slope for point i: a corner's is the middle of its two. */
  const slopeAt = (i) => {
    const { after, before } = slopes()[i]
    return (after + before) / 2
  }
  /** The curve's place across at height y, both in mm. */
  const acrossAt = () => {
    const rot = rotationFunction(get())
    return (y) => ((rot(y / H()) * 180) / Math.PI) * xs()
  }
  function commit(mmPts, draft) {
    const twistPoints = mmPts.map((p, i) => {
      const t = i === 0 ? 0 : i === mmPts.length - 1 ? 1 : clamp(p.y / H(), 0, 1)
      const q = [t, clamp(p.x / xs(), -MAX_TWIST_ANGLE, MAX_TWIST_ANGLE)]
      return [...q, ...kindValues(p, xs() / H(), MAX_TWIST_SLOPE)]
    })
    set({ twistMode: 'kurve', twistPoints }, { draft })
  }
  return drawingBoard({
    tr,
    snap,
    note,
    ariaLabel: tr('vaseDraw.twistAria'),
    hint: tr('vaseDraw.twistHint'),
    fieldLabels: [tr('vaseDraw.angle'), tr('vaseDraw.height'), tr('vaseDraw.tilt')],
    fieldUnits: ['°', 'mm'],
    sliderEnds(i) {
      const pts = current()
      const far = Math.max(...pts.map((p) => Math.abs(p.x / xs())))
      const end = Math.min(MAX_TWIST_ANGLE, [180, 360, 720].find((e) => e >= far * 1.25) ?? MAX_TWIST_ANGLE)
      return [[-end, end], i === 0 || i === pts.length - 1 ? [0, H()] : [pts[i - 1].y + 0.5, pts[i + 1].y - 0.5]]
    },
    maxPoints: MAX_POINTS_TWIST,
    notify,
    xScale: xs,
    bounds() {
      const angles = normPts().map((pt) => pt[1])
      const lo = Math.min(-90, ...angles) * xs(), hi = Math.max(90, ...angles) * xs()
      return [lo, -H() * 0.04, hi, H() * 1.04]
    },
    readonly() {
      if (curve()) return null
      const text = document.createElement('span')
      text.textContent = tr('vaseDraw.twistFromSettings')
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = tr('vaseDraw.drawAsCurve')
      b.addEventListener('click', () => set({ twistMode: 'kurve', twistPoints: twistPointsFrom(get()) }))
      b.style.cssText = 'min-height:30px;padding:4px 10px;border-radius:7px;border:1px solid var(--vz-accent);background:var(--vz-bg);color:var(--vz-accent);font-weight:700;cursor:pointer'
      return [text, b]
    },
    drawShape(g, ctx) {
      const h = H()
      // The rim; the print bed and the line without twist are the grid's zero lines.
      svgEl('line', { class: 'vz-axis', x1: -400 * xs(), y1: h, x2: 400 * xs(), y2: h }, g)
      const t = svgEl('text', { class: 'vz-axis-label', x: 4 / ctx.ppm, y: -(h * 1.03 - 4 / ctx.ppm), 'font-size': 10 / ctx.ppm }, ctx.labelG)
      t.textContent = tr('vaseDraw.noTwist')
      svgEl('path', { class: 'vz-edit', d: pathOf(this.editCurve(), false) }, g)
    },
    editCurve() {
      const rot = rotationFunction(get())
      const out = []
      for (let k = 0; k <= 240; k++) out.push([((rot(k / 240) * 180) / Math.PI) * xs(), (k / 240) * H()])
      return out
    },
    pointsMm() {
      if (!curve()) return []
      const pts = current()
      return pts.map((p, i) => ({ ...p, lockB: i === 0 || i === pts.length - 1 }))
    },
    coord: (pt, k) => (k === 0 ? pt.x / xs() : pt.y),
    setCoord(i, k, v, draft = false) {
      const p = this.pointsMm()[i]
      this.movePoint(i, k === 0 ? [v * xs(), p.y] : [p.x, v], draft)
    },
    movePoint(i, [x, y], draft) {
      const pts = current()
      const n = pts.length
      if (i === 0) y = 0
      else if (i === n - 1) y = H()
      else y = clamp(y, pts[i - 1].y + 0.5, pts[i + 1].y - 0.5)
      pts[i] = { ...pts[i], x: clamp(x, -MAX_TWIST_ANGLE * xs(), MAX_TWIST_ANGLE * xs()), y }
      commit(pts, draft)
    },
    tangentMm(i, ppm) {
      const pts = current()
      if (!pts[i] || pts[i].kind === 'ecke') return null
      const line = (s) => {
        const len = Math.hypot(s, 1)
        const L = 40 / ppm
        return [(s / len) * L, (1 / len) * L]
      }
      return tangentSides(pts[i], slopes()[i], line)
    },
    moveTangent(i, [x, y], sign, ppm, draft, split) {
      const pts = current()
      const p = pts[i]
      let dx = (x - p.x) * sign, dy = (y - p.y) * sign
      if (dy < 0) { dx = -dx; dy = -dy }
      dy = Math.max(dy, Math.abs(dx) / 200)
      pts[i] = withSlope(pts, slopes(), i, sign > 0 ? 'after' : 'before', dx / dy, split)
      commit(pts, draft)
    },
    /** Takes hold of the line to bend it (see bend). */
    holdLine: ([, y]) => holdLine(current(), slopes(), acrossAt(), y),
    /** Bends the held piece so that the line passes through the place on the board; the points stay put. */
    bend(held, [x, y], draft) {
      commit(bentPoints(held, [clamp(x, -MAX_TWIST_ANGLE * xs(), MAX_TWIST_ANGLE * xs()), y]), draft)
    },
    angle: () => null,
    setAngle() {},
    setKind(i, kind) {
      const pts = current()
      pts[i] = { x: pts[i].x, y: pts[i].y, kind, slope: kind === 'anfasser' ? slopeAt(i) : null }
      commit(pts, false)
    },
    insertAfter(i) {
      const pts = current()
      let a = i ?? pts.length - 2, b = a + 1
      if (b >= pts.length) { a -= 1; b -= 1 }
      if (a < 0 || pts[b].y - pts[a].y < 2 || pts.length >= MAX_POINTS_TWIST) return null
      const y = (pts[a].y + pts[b].y) / 2
      pts.splice(b, 0, pointBetween(pts[b - 1], pts[b], slopes()[b - 1].after, slopes()[b].before, acrossAt()(y), y))
      commit(pts, false)
      return b
    },
    insertNear([, y]) {
      const pts = current()
      if (pts.length >= MAX_POINTS_TWIST) return null
      const b = pts.findIndex((p) => p.y > y)
      if (b <= 0 || y - pts[b - 1].y < 1 || pts[b].y - y < 1) return null
      pts.splice(b, 0, pointBetween(pts[b - 1], pts[b], slopes()[b - 1].after, slopes()[b].before, acrossAt()(y), y))
      commit(pts, false)
      return b
    },
    canDelete: (i) => i > 0 && i < current().length - 1,
    remove(i) {
      const pts = current()
      pts.splice(i, 1)
      commit(pts, false)
    },
    reset() { set({ twistMode: 'kurve', twistPoints: [[0, 0], [1, 0]] }) },
    finish() { set({}) },
  })
}
