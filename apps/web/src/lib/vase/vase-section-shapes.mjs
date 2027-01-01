/**
 * Cross-sections to start drawing from (Discussion #3274): the circle or the polygon of the vase's settings as points to
 * drag, and the ready-made shapes of the drawing board. Everything is in the unit circle, as the points of a drawn
 * cross-section are (drawPoints): the widest place has the radius 1, so the vase keeps its diameter.
 */
import { LIMITS, drawnSectionPoints, sectionOutline } from './vase-geometry.mjs'

/** The length of the tangents with which one piece of the curve follows an arc of `angle` radians and radius 1. */
const arcTangent = (angle) => 4 * Math.tan(angle / 4)
const QUARTER = arcTangent(Math.PI / 2)

const corner = (x, y) => ({ x, y, corner: true })
const round = (x, y) => ({ x, y, corner: false })
/** A point with a handle: the tangent after it, and where the line comes in differently one of its own before it. */
const handle = (x, y, tx, ty, ix, iy) => ({ x, y, corner: false, tx, ty, ...(ix === undefined ? {} : { ix, iy }) })

/** An ellipse as a quarter: the top and the right side. */
const ellipse = (a, b) => ({ drawSymmetry: 'viertel', drawPoints: [handle(0, b, a * QUARTER, 0), handle(a, 0, 0, -b * QUARTER)] })

/**
 * A polygon with rounded corners as the settings draw it. One corner is drawn and the windmill turns it on; where that does
 * not repeat so often, all corners are points of their own.
 */
function polygon(sides, rounding) {
  const half = Math.PI / sides
  const d = rounding * Math.cos(half)
  const one = (at) => {
    const on = (radius, angle) => [radius * Math.cos(angle), radius * Math.sin(angle)]
    // A sharp corner, and the middle of the side after it: a piece to repeat needs two points.
    if (d < 1e-6) return [corner(...on(1, at)), corner(...on(Math.cos(half), at - half))]
    const [cx, cy] = on(1 - d, at)
    const side = 2 * (1 - d) * Math.sin(half)
    const arc = arcTangent(2 * half) * d
    const [inX, inY] = on(1, at + half - Math.PI / 2), [outX, outY] = on(1, at - half - Math.PI / 2)
    return [
      handle(cx + d * Math.cos(at + half), cy + d * Math.sin(at + half), arc * inX, arc * inY, side * inX, side * inY),
      handle(cx + d * Math.cos(at - half), cy + d * Math.sin(at - half), side * outX, side * outY, arc * outX, arc * outY),
    ]
  }
  if (sides <= LIMITS.drawRepeat[1]) return { drawSymmetry: 'windmuehle', drawRepeat: sides, drawPoints: one(0) }
  return { drawSymmetry: 'frei', drawPoints: Array.from({ length: sides }, (_, k) => one(-2 * half * k)).flat() }
}

/**
 * The circle or polygon of the settings as points, in the drawn cross-section's own settings; null for a wave, which has
 * more bends than one would want to drag, and for a drawn cross-section, which has its points already.
 */
export function sectionAsDrawn(p) {
  if (p.section === 'kreis') return ellipse(1, 1)
  if (p.section === 'vieleck') return polygon(p.polySides, p.polyRound)
  return null
}

/** The blade of a windmill with an arm straight up: its left side, its tip and its right side. */
const mirroredBlade = (...right) => [...right.slice().reverse().filter((pt) => pt.x > 0).map((pt) => ({ ...pt, x: -pt.x })), ...right]

/** An arm of the snowflake, half as wide as `w`, whose sides meet those of the next of `n` arms. */
const arm = (n, w) => {
  const inner = w / Math.sin(Math.PI / n), at = Math.PI / 2 - Math.PI / n
  return [...mirroredBlade(corner(0, 1), corner(w, 0.84)), corner(inner * Math.cos(at), inner * Math.sin(at))]
}

const DRAWINGS = {
  kreis: ellipse(1, 1),
  ellipse: ellipse(0.66, 1),
  quadrat: {
    drawSymmetry: 'viertel',
    // The sides run straight into the rounded corner.
    drawPoints: [corner(0, 0.8), handle(0.5, 0.8, 0.3 * QUARTER, 0, 0.5, 0), handle(0.8, 0.5, 0, -0.5, 0, -0.3 * QUARTER), corner(0.8, 0)],
  },
  raute: { drawSymmetry: 'viertel', drawPoints: [corner(0, 1), corner(0.58, 0)] },
  kreuz: { drawSymmetry: 'viertel', drawPoints: [corner(0, 1), corner(0.3, 1), corner(0.3, 0.3), corner(1, 0.3), corner(1, 0)] },
  klee: { drawSymmetry: 'viertel', drawPoints: [round(0, 0.6), round(0.5, 0.95), round(0.95, 0.5), round(0.6, 0)] },
  blume: { drawSymmetry: 'viertel', drawPoints: [corner(0, 1), round(0.34, 0.6), corner(0.16, 0.16), round(0.6, 0.34), corner(1, 0)] },
  stern: { drawSymmetry: 'windmuehle', drawRepeat: 8, drawPoints: [corner(0, 1), corner(0.55 * Math.sin(Math.PI / 8), 0.55 * Math.cos(Math.PI / 8))] },
  schneeflocke: { drawSymmetry: 'windmuehle', drawRepeat: 8, drawPoints: arm(8, 0.13) },
  zahnrad: { drawSymmetry: 'windmuehle', drawRepeat: 8, drawPoints: mirroredBlade(corner(0.15, 1), corner(0.2, 0.74)) },
  herz: {
    drawSymmetry: 'halb',
    drawPoints: [handle(0, 0.45, 0.15, 0.9, 0.15, -0.9), handle(0.46, 0.84, 0.7, 0), handle(0.9, 0.36, 0, -0.9), corner(0, -0.9)],
  },
  tropfen: { drawSymmetry: 'halb', drawPoints: [corner(0, 1), handle(0.58, -0.3, 0, -0.58 * QUARTER, 0, -1.1), handle(0, -0.88, -0.58 * QUARTER, 0)] },
}

/** A drawing with its widest place at the radius 1; an arc, which bulges out by less than a thousandth, keeps its points there. */
function toUnitCircle(drawing) {
  let widest = 0
  for (const [x, y] of sectionOutline({ section: 'gezeichnet', ...drawing })) widest = Math.max(widest, Math.hypot(x, y))
  if (Math.abs(widest - 1) < 1e-3) return drawing
  const drawPoints = drawing.drawPoints.map((pt) => {
    const q = { ...pt }
    for (const key of ['x', 'y', 'tx', 'ty', 'ix', 'iy']) if (q[key] !== undefined) q[key] /= widest
    return q
  })
  return { ...drawing, drawPoints }
}

/** The ready-made cross-sections in the order of the drawing board's tiles: [name, settings of a drawn cross-section]. */
export const SECTION_SHAPES = Object.freeze(Object.entries(DRAWINGS).map(([name, drawing]) => Object.freeze([name, toUnitCircle(drawing)])))

/** Whether two drawn cross-sections have the same points, those the symmetry adds included. */
export function sameDrawing(a, b) {
  const one = drawnSectionPoints(a), other = drawnSectionPoints(b)
  return one.length === other.length && one.every((pt, i) => ['x', 'y', 'corner', 'tx', 'ty', 'ix', 'iy'].every((key) => {
    const v = pt[key], w = other[i][key]
    return v === w || (typeof v === 'number' && typeof w === 'number' && Math.abs(v - w) < 1e-6)
  }))
}
