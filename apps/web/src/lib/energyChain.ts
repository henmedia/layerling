import type { EnergyChainSettings, EnergyChainSize } from "@/types/layerling";

/*
 * The energy chain (cable chain) shape: a chain printed in one piece, lying on its side in a spiral, with no supports.
 *
 * The 10 x 15 link is the one tried in print: two outer plates with the holes behind, two inner plates with the pins in
 * front, the pins Ø5.5 in Ø6.1 holes; on the lower inner plate a beak ("csőr") whose flat top lies on the next link's
 * floor when the chain is straight and whose slanted lower edge lies on it at the largest bend - the two stops. The
 * straight stop is set 2.1 degrees past straight (preload), so the chain never sags the other way. Each pin is cut flat
 * on its front at 30 degrees to the plate's face, 1.25 mm deep. End pieces are a U bracket with four countersunk screw
 * holes and grooves for a sliding U door with two rails.
 *
 * The 15 x 20 is the same chain scaled: everything seen from the side (the profile: pitch, plates, pins, holes, beak,
 * the plays between them) 1.5 times, everything across its width (plates, slabs, walls) 20/15 times, so the stops and
 * the preload stay the same angles. Its screw holes are M4 (an M3 scaled up), its door rails round.
 */

export const ENERGY_CHAIN_SIZES: readonly EnergyChainSize[] = ["10x15", "15x20"];
const SCALE: Record<EnergyChainSize, { fp: number; fw: number }> = {
  "10x15": { fp: 1, fw: 1 },
  "15x20": { fp: 1.5, fw: 20 / 15 },
};

/** The whole chain with its end pieces is at most this long, in mm. */
export const MAX_CHAIN_TOTAL_MM = 1500;
export const MIN_CHAIN_LINKS = 2;

/** The play round each pin in its hole, per side, on the 10 x 15 (the 15 x 20 has 1.5 times it): 0.3 printed well; 0.15 fused. */
export const MIN_CHAIN_PIN_PLAY = 0.2;
export const MAX_CHAIN_PIN_PLAY = 0.4;
export const DEFAULT_CHAIN_PIN_PLAY = 0.3;

export const DEFAULT_ENERGY_CHAIN: EnergyChainSettings = { size: "10x15", links: 20, windows: false, ends: true, pinPlay: DEFAULT_CHAIN_PIN_PLAY };

/** A play the panel or the printer's measured play gives, held to the limits and to 0.05 mm steps. */
export function chainPinPlay(value: unknown) {
  const play = typeof value === "number" && Number.isFinite(value) ? value : DEFAULT_CHAIN_PIN_PLAY;
  return Math.round(Math.min(MAX_CHAIN_PIN_PLAY, Math.max(MIN_CHAIN_PIN_PLAY, play)) * 20) / 20;
}

const finite = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

/** Settings as a saved design, the panel or the MCP tool hand them in, made whole; null for nothing usable. */
export function normalizeEnergyChain(input: Partial<EnergyChainSettings> | null | undefined): EnergyChainSettings | null {
  if (!input || typeof input !== "object") return null;
  const size: EnergyChainSize = ENERGY_CHAIN_SIZES.includes(input.size as EnergyChainSize) ? (input.size as EnergyChainSize) : DEFAULT_ENERGY_CHAIN.size;
  const ends = typeof input.ends === "boolean" ? input.ends : DEFAULT_ENERGY_CHAIN.ends;
  const windows = typeof input.windows === "boolean" ? input.windows : DEFAULT_ENERGY_CHAIN.windows;
  const max = maxChainLinks(size, ends);
  const links = Math.round(Math.min(max, Math.max(MIN_CHAIN_LINKS, finite(input.links, DEFAULT_ENERGY_CHAIN.links))));
  return { size, links, windows, ends, pinPlay: chainPinPlay(input.pinPlay) };
}

export type ChainSlab = "S0" | "S1" | "S2" | "S3" | "S4" | "S5" | "S6";
export const CHAIN_SLABS: readonly ChainSlab[] = ["S0", "S1", "S2", "S3", "S4", "S5", "S6"];

/** Everything the pieces are built from, in mm and degrees; print frame: x along the chain, y across its height, z across its width (0 on the bed). */
export type EnergyChainSpec = {
  size: EnergyChainSize;
  fp: number;
  fw: number;
  h: number;
  w: number;
  H: number;
  W: number;
  T: number;
  /** The play between parts seen from the side. */
  play: number;
  P: number;
  Ro: number;
  bendRadius: number;
  thetaMax: number;
  th0: number;
  th1: number;
  pinD: number;
  pinPlay: number;
  /** The chamfer round a pin's end: across (radial) and along it. */
  tipChamferR: number;
  tipChamferZ: number;
  /** The flat cut on a pin's front: how deep along the pin, at what angle to the plate's face. */
  flatDepth: number;
  flatAngle: number;
  free: number;
  rounding: number;
  /** The beak: its tip past the front pin, its flat top, the angle its slanted edge lies flat at, the play at the stops, the preload. */
  beakTip: number;
  beakTop: number;
  beakAngle: number;
  stopGap: number;
  preload: number;
  /** The upper inner plate ends this far past its pin's x, and a ring round the pin this wide. */
  topPlateEnd: number;
  pinRing: number;
  /** The window in the channel walls (x from, to), for the light chain. */
  window: [number, number];
  z: Record<ChainSlab, [number, number]>;
  end: {
    /** From the link's joint to the U: the U's chain end; the U's length along the chain. */
    gap: number;
    length: number;
    baseY0: number;
    wallLow: number;
    topWall: number;
    hole: number;
    head: number;
    holeZ: [number, number];
    holeDx: [number, number];
    railY: number;
    railZ: [number, number];
    rail: number;
    groove: number;
    doorLength: number;
    /** The door across the height: its back's outside and inside, its legs' ends; and how far it reaches past the U's faces, and inside them. */
    doorBack: number;
    doorBackIn: number;
    doorLegs: number;
    doorOut: number;
    doorIn: number;
    /** The pin end piece turns in from the first link, the hole end piece out from the last, by these angles in the spiral. */
    startTurn: number;
    endTurn: number;
    /** The first joint's bend in the spiral when it starts with the pin end piece (a wider middle). */
    innerBend: number;
  };
};

const SIZE_OF: Record<EnergyChainSize, { h: number; w: number }> = { "10x15": { h: 10, w: 15 }, "15x20": { h: 15, w: 20 } };

export function energyChainSpec(settings: Pick<EnergyChainSettings, "size"> & { pinPlay?: number }): EnergyChainSpec {
  const size = settings.size;
  const pinPlay0 = chainPinPlay(settings.pinPlay);
  const { fp, fw } = SCALE[size];
  // The 10 x 15 link, in mm, then scaled.
  const h0 = 10, H0 = 15, P0 = 20, Ro0 = 7.5, play0 = 0.4, T0 = 1.8, W0 = 23;
  const bendRadius0 = 18;
  const thetaMax = (2 * Math.asin(P0 / (2 * (bendRadius0 + H0 / 2))) * 180) / Math.PI;
  const deg = 180 / Math.PI;
  const T = T0 * fw, p = play0 * fw, W = W0 * fw;
  const z: Record<ChainSlab, [number, number]> = {
    S0: [0, T],
    S1: [T, T + p],
    S2: [T + p, 2 * T + p],
    S3: [2 * T + p, W - 2 * T - p],
    S4: [W - 2 * T - p, W - T - p],
    S5: [W - T - p, W - T],
    S6: [W - T, W],
  };
  const m4 = size === "15x20";
  return {
    size, fp, fw,
    h: h0 * fp, w: SIZE_OF[size].w, H: H0 * fp, W, T, play: play0 * fp, P: P0 * fp, Ro: Ro0 * fp,
    bendRadius: bendRadius0 * fp, thetaMax,
    th0: (play0 / (Ro0 + 0.5)) * deg,
    th1: thetaMax - (play0 / (Ro0 + 0.8)) * deg,
    // The hole stays Ø6.1; the pin is the hole less the play on both sides.
    pinD: (6.1 - 2 * pinPlay0) * fp, pinPlay: pinPlay0 * fp,
    tipChamferR: 0.3 * fp, tipChamferZ: 0.3 * fw,
    flatDepth: 1.25 * fw, flatAngle: 30,
    free: 10.5 * fp, rounding: 1 * fp,
    beakTip: 10 * fp, beakTop: (h0 / 2) * fp, beakAngle: thetaMax - 1.1, stopGap: 0.15 * fp,
    // The straight stop past straight by as much as the pin can drop in its play, so the chain never tips the other way:
    // 2.1 degrees for 0.3 mm (printed), 1.2 for 0.15; between and beyond on the same line, checked at every step.
    preload: 0.3 + 6 * pinPlay0,
    topPlateEnd: (Math.sqrt(Ro0 * Ro0 - (h0 * h0) / 4) + 1.2) * fp, pinRing: 1.5 * fp,
    window: [12.2 * fp, 19 * fp],
    z,
    end: {
      gap: 5 * fp, length: 24 * fp, baseY0: 4.5 * fp, wallLow: 3 * fw, topWall: 3 * fw,
      hole: m4 ? 4.5 : 3.4, head: m4 ? 9 : 6.8,
      holeZ: [6.5 * fw, 16.5 * fw], holeDx: [6.5 * fp, 17.5 * fp],
      railY: 5.2 * fp, railZ: [-0.5 * fw, W + 0.5 * fw], rail: 1.5 * fw, groove: 1.65 * fw,
      doorLength: 28.15 * fp, doorBack: -9.65 * fp, doorBackIn: -7.65 * fp, doorLegs: 7.35 * fp, doorOut: 2 * fw, doorIn: 0.25 * fw,
      startTurn: 38, endTurn: 10, innerBend: 25,
    },
  };
}

/** How far the pieces reach along the chain, from the joint they sit on: the pin end piece behind the first joint, the hole end piece past the last. */
export function energyChainEndReach(spec: EnergyChainSpec) {
  return spec.Ro + spec.end.gap + spec.end.length;
}

/** The chain's length straight, in mm: between the two end pieces' outer edges, or without them from the first link's round to the last one's beak. */
export function energyChainLength(spec: EnergyChainSpec, links: number, ends: boolean) {
  return links * spec.P + (ends ? 2 * energyChainEndReach(spec) : spec.Ro + spec.beakTip);
}

/** The most links that stay within MAX_CHAIN_TOTAL_MM. */
export function maxChainLinks(size: EnergyChainSize, ends: boolean) {
  const spec = energyChainSpec({ size });
  return Math.floor((MAX_CHAIN_TOTAL_MM - energyChainLength(spec, 0, ends)) / spec.P + 1e-9);
}

/** The number of links whose length is nearest to the length asked for (mm). */
export function linksForLength(size: EnergyChainSize, ends: boolean, lengthMm: number) {
  const spec = energyChainSpec({ size });
  const links = Math.round((lengthMm - energyChainLength(spec, 0, ends)) / spec.P);
  return Math.min(maxChainLinks(size, ends), Math.max(MIN_CHAIN_LINKS, links));
}

/**
 * Where the links lie when printed: pins on a spiral round the plate's middle, one pitch apart, turning one way
 * (each joint bends between th0 and th1, the innermost the most), the turns 2 mm (scaled) apart. Returns the n + 1 pins.
 * The pin end piece turns in by startTurn into the middle, the hole end piece out by endTurn: both found clear of
 * every link of a full 1.5 m spiral (fewer links only take turns away).
 */
export function energyChainSpiral(spec: EnergyChainSpec, count: number, ends = false): Array<[number, number]> {
  // With the end pieces the middle is left wider, so the pin end piece fits in it clear of the second turn.
  const firstBend = ends ? spec.end.innerBend : Math.max(spec.th0 + 1, spec.th1 - 4);
  const r0 = spec.P / (2 * Math.sin((firstBend * Math.PI) / 360));
  const b = (spec.H + 2 * spec.fp) / (2 * Math.PI);
  const pins: Array<[number, number]> = [[r0, 0]];
  let theta = 0;
  for (let i = 0; i < count; i++) {
    const [x0, y0] = pins[pins.length - 1];
    let lo = theta;
    let hi = theta + 2;
    for (let k = 0; k < 60; k++) {
      const mid = (lo + hi) / 2;
      const r = r0 + b * mid;
      const d = Math.hypot(r * Math.cos(mid) - x0, r * Math.sin(mid) - y0);
      if (d < spec.P) lo = mid;
      else hi = mid;
    }
    theta = (lo + hi) / 2;
    const r = r0 + b * theta;
    pins.push([r * Math.cos(theta), r * Math.sin(theta)]);
  }
  return pins;
}
