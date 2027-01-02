import { describe, it } from "vitest";
import { writeFileSync } from "node:fs";
import { encodePng } from "./png";
import type * as THREE from "three";
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, TorusGeometry, Vector2 } from "three";
import { regularPolygonAspect } from "@/lib/regularPolygonFootprint";
import { createPrismGeometry } from "@/lib/prismGeometry";
import { createSpringGeometry } from "@/lib/springGeometry";
import { createStarGeometry } from "@/lib/starGeometry";
import { createHeartGeometry } from "@/lib/heartGeometry";
import { createCrescentGeometry } from "@/lib/crescentGeometry";
import { createCurvedConeGeometry } from "@/lib/curvedCone";
import { createShapedCylinderGeometry } from "@/lib/shapedCylinder";
import { createEggGeometry } from "@/lib/eggGeometry";
import { createHeadGeometry } from "@/lib/headShape";
import { createTrapezohedronGeometry, trapezohedronDefaultDimensions } from "@/lib/trapezohedronShape";
import { createBooleanHollowCylinderGeometry, createParaboloidGeometry } from "@/lib/roundBodyGeometry";
import { createCoveGeometry } from "@/lib/coveGeometry";
import { createSlotGeometry } from "@/lib/slotGeometry";
import { createDovetailGeometry } from "@/lib/dovetailGeometry";
import { createScrewBossGeometry } from "@/lib/screwBoss";
import { createSnapFitGeometry } from "@/lib/snapFit";
import { createRibGeometry } from "@/lib/rib";
import { createHingeGeometry } from "@/lib/hingeGeometry";
import { createGridfinityGeometry } from "@/lib/gridfinityGeometry";
import { createKnurlGeometry } from "@/lib/knurlGeometry";
import { createVaseGeometry } from "@/lib/vaseShape";
import { createTeardropGeometry, teardropHeightForTipAngle } from "@/lib/teardropGeometry";
import { createPortGeometry } from "@/lib/portGeometry";
import { createLoftGeometry } from "@/lib/loftGeometry";
import { createArrowGeometry } from "@/lib/arrowShape";
import { createProfileBarGeometry } from "@/lib/profileBar";
import { createCorrugatedSheetGeometry } from "@/lib/corrugatedSheet";
import { createGemstoneGeometry } from "@/lib/gemstoneGeometry";
import { createTurningKnobGeometry } from "@/lib/turningKnob";
import { createShelfConnectorGeometry } from "@/lib/shelfConnector";
import { createPipeFittingGeometry } from "@/lib/pipeFittingMesh";
import { createScrewHoleGeometry } from "@/lib/screwHoleGeometry";
import { createHoneycombGeometry } from "@/lib/honeycombGeometry";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import { createThreadGeometry } from "@/lib/threadGeometry";
import { bentTubeNaturalDimensions, createBentTubeGeometry } from "@/lib/bentTubeGeometry";
import { createGearGeometry, wormGearPairPlacement } from "@/lib/gearGeometry";
import { createHirthGeometry } from "@/lib/hirthGeometry";
import { createBearingGeometry } from "@/lib/bearingGeometry";
import { createPulleyGeometry } from "@/lib/pulleyGeometry";
import { createPattiesGeometry } from "@/lib/pattiesGeometry";
import { createFinishingWasherGeometry } from "@/lib/finishingWasherGeometry";
import { ARCH_PART_DEFAULT_MODEL, ARCH_PART_LIBRARY_ENTRIES, archPartNaturalSize, createArchPartGeometry } from "@/lib/archPartShape";
import { createPictureFrameGeometry, pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { createLithophaneGeometry, createLithophaneStandGeometry, LITHOPHANE_GLOW_ATTRIBUTE } from "@/lib/lithophane/geometry";
import { lithophaneStartSize } from "@/lib/lithophane/settings";
import { seen } from "@/lib/lithophane/thickness";
import { createWindowFrameGeometry } from "@/lib/windowFrameGeometry";
import { createVesaPlateGeometry } from "@/lib/vesaPlate";
import { createPipeClampGeometry } from "@/lib/pipeClamp";
import { createCagedLadderGeometry } from "@/lib/cagedLadderGeometry";
import { createHouseRoofGeometry } from "@/lib/houseRoofGeometry";
import { createLatticeTowerGeometry } from "@/lib/latticeTowerGeometry";
import { latticeTowerNaturalSize } from "@/lib/latticeTower";
import { createPanelScaleGeometry } from "@/lib/panelScaleGeometry";
import { wheelPresetFields } from "@/lib/modelWheel";
import { createRimGeometry, createTyreGeometry } from "@/lib/modelWheelGeometry";
import { wheelNaturalSize } from "@/lib/modelWheelPlan";
import { createMarbleTrackGeometry } from "@/lib/marbleTrackGeometry";
import { marbleTrackNaturalSize } from "@/lib/marbleTrack";
import { createEntryStairsGeometry } from "@/lib/entryStairsGeometry";
import { createGratingPlatformGeometry } from "@/lib/gratingPlatformGeometry";
import { BRICK_LIBRARY_ENTRIES, brickEntrySettings, brickIsCutter, type BrickSettings } from "@/lib/brick";
import { brickManifold, createBrickGeometry } from "@/lib/brickGeometry";
import { createBrailleGeometry } from "@/lib/brailleGeometry";
import manifoldModule from "manifold-3d";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { ICON_TAG_LAYERS } from "@/lib/iconTag";
import { textLetterSizePatch } from "@/lib/nameTag";
import { textDisplayGeometry } from "@/lib/textFill";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_TEXT_LAYERS, textLayerShapes } from "@/lib/textLayers";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Zeichnet die Symbole fuer die Formenliste aus genau der Geometrie, die der
 * Editor auch auf die Arbeitsebene legt - ein gemaltes Gewinde war jedes Mal
 * daneben. Aufruf: npm run icons:shapes - fuer ein einzelnes Symbol mit ICONS=cove davor (siehe ONLY unten).
 *
 * Orthografische Sicht auf derselben Achse wie die uebrigen Symbole,
 * Gouraud-Schattierung, Konturen aus Tiefen- und Normalensprung, vierfach
 * ueberabgetastet. Das Ergebnis liegt als PNG neben den anderen Symbolen.
 */

const SIZE = 256;
const SS = 4;
const W = SIZE * SS;
const MARGIN = 16 * SS;
const SILHOUETTE_RADIUS = 8;
const CREASE_RADIUS = 2;
const LINE = [0x33, 0x33, 0x33];

/** In die Ansicht drehen, die auch die uebrigen Symbole zeigen. */
function makeProject(AZIMUTH: number, ELEVATION: number, lay: boolean) {
  return function project(x: number, y: number, z: number) {
  // Die Stange steht in der Geometrie auf der Y-Achse; fuer ein liegendes
  // Symbol wird sie vorher umgelegt.
  const lx = lay ? y : x;
  const ly = lay ? -x : y;
  const lz = z;
  const ca = Math.cos(AZIMUTH);
  const sa = Math.sin(AZIMUTH);
  const rx = lx * ca + lz * sa;
  const rz = -lx * sa + lz * ca;
  const ce = Math.cos(ELEVATION);
  const se = Math.sin(ELEVATION);
  const ry = ly * ce - rz * se;
  const rz2 = ly * se + rz * ce;
  return { x: rx, y: ry, z: rz2 };
  };
}

function maxFilter(mask: Uint8Array, radius: number) {
  const out = new Uint8Array(W * W);
  const tmp = new Uint8Array(W * W);
  for (let y = 0; y < W; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let value = 0;
      for (let k = -radius; k <= radius && value === 0; k += 1) {
        const sx = x + k;
        if (sx < 0 || sx >= W) continue;
        if (mask[y * W + sx]) value = 1;
      }
      tmp[y * W + x] = value;
    }
  }
  for (let y = 0; y < W; y += 1) {
    for (let x = 0; x < W; x += 1) {
      let value = 0;
      for (let k = -radius; k <= radius && value === 0; k += 1) {
        const sy = y + k;
        if (sy < 0 || sy >= W) continue;
        if (tmp[sy * W + x]) value = 1;
      }
      out[y * W + x] = value;
    }
  }
  return out;
}

type Variant = {
  name: string;
  build: () => THREE.BufferGeometry;
  height: number;
  lay: boolean;
  azimuth: number;
  elevation: number;
  /** For a shape of several colours: where its picture in those goes too. The geometry then has a `color` per corner. */
  colorName?: string;
  /** The grey picture shows how bright each corner's colour is too, for a shape that is known by its picture. */
  pictured?: boolean;
};

/**
 * ICONS=cove,loft npm run icons:shapes draws only the pictures whose file name holds one of these words. Without it
 * every picture is drawn again, and those whose geometry has changed a little since they were made come out a few
 * pixels different: they then have to be put back by hand (git checkout) so that only the wanted one changes.
 */
const ONLY = (process.env.ICONS ?? "").split(",").map((word) => word.trim().toLowerCase()).filter(Boolean);

function render({ name, build, height, lay, azimuth, elevation, colorName, pictured }: Variant) {
  if (ONLY.length && !ONLY.some((word) => (name.split("/").pop() ?? name).toLowerCase().includes(word))) return;
  {
    const project = makeProject((azimuth * Math.PI) / 180, (elevation * Math.PI) / 180, lay);
    const geometry = build();
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const count = position.count;
    const color = colorName ? geometry.getAttribute("color") : null;
    const owner = new Int32Array(W * W);

    const px = new Float64Array(count);
    const py = new Float64Array(count);
    const pz = new Float64Array(count);
    const nx = new Float64Array(count);
    const ny = new Float64Array(count);
    const nz = new Float64Array(count);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < count; i += 1) {
      const p = project(position.getX(i), position.getY(i) - height / 2, position.getZ(i));
      px[i] = p.x; py[i] = p.y; pz[i] = p.z;
      const n = project(normal.getX(i), normal.getY(i), normal.getZ(i));
      nx[i] = n.x; ny[i] = n.y; nz[i] = n.z;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const scale = Math.min((W - MARGIN * 2) / (maxX - minX), (W - MARGIN * 2) / (maxY - minY));
    const offsetX = W / 2 - ((minX + maxX) / 2) * scale;
    const offsetY = W / 2 + ((minY + maxY) / 2) * scale;
    const sx = (i: number) => px[i] * scale + offsetX;
    const sy = (i: number) => -py[i] * scale + offsetY;

    const depth = new Float64Array(W * W).fill(-Infinity);
    const shade = new Float64Array(W * W);
    const normalBuffer = new Float64Array(W * W * 3);
    const cover = new Uint8Array(W * W);

    const lx = -0.45, ly = 0.74, lz = 0.5;
    const ll = Math.hypot(lx, ly, lz);

    for (let t = 0; t < count; t += 3) {
      const ax = sx(t), ay = sy(t);
      const bx = sx(t + 1), by = sy(t + 1);
      const cx = sx(t + 2), cy = sy(t + 2);
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-9) continue;
      const loX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      const hiX = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
      const loY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      const hiY = Math.min(W - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let y = loY; y <= hiY; y += 1) {
        for (let x = loX; x <= hiX; x += 1) {
          const qx = x + 0.5, qy = y + 0.5;
          const w0 = ((bx - ax) * (qy - ay) - (by - ay) * (qx - ax)) / area;
          const w1 = ((qx - ax) * (cy - ay) - (qy - ay) * (cx - ax)) / area;
          if (w0 < 0 || w1 < 0 || w0 + w1 > 1) continue;
          const w2 = 1 - w0 - w1;
          const z = pz[t] * w2 + pz[t + 2] * w0 + pz[t + 1] * w1;
          const index = y * W + x;
          if (z <= depth[index]) continue;
          depth[index] = z;
          cover[index] = 1;
          owner[index] = t;
          let vx = nx[t] * w2 + nx[t + 2] * w0 + nx[t + 1] * w1;
          let vy = ny[t] * w2 + ny[t + 2] * w0 + ny[t + 1] * w1;
          let vz = nz[t] * w2 + nz[t + 2] * w0 + nz[t + 1] * w1;
          const len = Math.hypot(vx, vy, vz) || 1;
          vx /= len; vy /= len; vz /= len;
          normalBuffer[index * 3] = vx;
          normalBuffer[index * 3 + 1] = vy;
          normalBuffer[index * 3 + 2] = vz;
          const lambert = Math.max(0, (vx * lx + vy * ly + vz * lz) / ll);
          shade[index] = 0.38 + 0.62 * lambert;
        }
      }
    }

    const silhouette = new Uint8Array(W * W);
    const crease = new Uint8Array(W * W);
    for (let y = 0; y < W - 1; y += 1) {
      for (let x = 0; x < W - 1; x += 1) {
        const a = y * W + x;
        const neighbours = [a + 1, a + W];
        for (const b of neighbours) {
          if (cover[a] !== cover[b]) {
            silhouette[cover[a] ? a : b] = 1;
            continue;
          }
          if (!cover[a]) continue;
          if (Math.abs(depth[a] - depth[b]) > 0.6) {
            crease[depth[a] < depth[b] ? a : b] = 1;
            continue;
          }
          const dot = normalBuffer[a * 3] * normalBuffer[b * 3]
            + normalBuffer[a * 3 + 1] * normalBuffer[b * 3 + 1]
            + normalBuffer[a * 3 + 2] * normalBuffer[b * 3 + 2];
          if (dot < Math.cos((42 * Math.PI) / 180)) crease[a] = 1;
        }
      }
    }
    const thickSilhouette = maxFilter(silhouette, SILHOUETTE_RADIUS);
    const thickCrease = maxFilter(crease, CREASE_RADIUS);

    const draw = (file: string, own: typeof color) => {
    const big = new Uint8Array(W * W * 4);
    for (let i = 0; i < W * W; i += 1) {
      const isLine = thickSilhouette[i] || thickCrease[i];
      if (isLine) {
        big[i * 4] = LINE[0];
        big[i * 4 + 1] = LINE[1];
        big[i * 4 + 2] = LINE[2];
        big[i * 4 + 3] = 255;
      } else if (cover[i]) {
        const grey = Math.max(0, Math.min(255, Math.round(126 + 129 * shade[i])));
        // A colour keeps the grey's shading, as the library's tint does.
        big[i * 4] = Math.round(grey * (own ? own.getX(owner[i]) : 1));
        big[i * 4 + 1] = Math.round(grey * (own ? own.getY(owner[i]) : 1));
        big[i * 4 + 2] = Math.round(grey * (own ? own.getZ(owner[i]) : 1));
        big[i * 4 + 3] = 255;
      }
    }

    const small = new Uint8Array(SIZE * SIZE * 4);
    for (let y = 0; y < SIZE; y += 1) {
      for (let x = 0; x < SIZE; x += 1) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let oy = 0; oy < SS; oy += 1) {
          for (let ox = 0; ox < SS; ox += 1) {
            const i = ((y * SS + oy) * W + x * SS + ox) * 4;
            const alpha = big[i + 3] / 255;
            r += big[i] * alpha; g += big[i + 1] * alpha; b += big[i + 2] * alpha; a += alpha;
          }
        }
        const n = SS * SS;
        const index = (y * SIZE + x) * 4;
        small[index] = a > 0 ? Math.round(r / a) : 0;
        small[index + 1] = a > 0 ? Math.round(g / a) : 0;
        small[index + 2] = a > 0 ? Math.round(b / a) : 0;
        small[index + 3] = Math.round((a / n) * 255);
      }
    }

    writeFileSync(file, encodePng(small, SIZE));
    };
    const grey = pictured && color ? new Float32BufferAttribute(Float32Array.from(color.array, (_, i) => color.getX(Math.floor(i / 3))), 3) : null;
    draw(name, grey);
    if (colorName) draw(colorName, color);
  }
}

/** A part in its colour, as its hex value says, for a picture with a `colorName`. */
function painted(geometry: THREE.BufferGeometry, hex: string) {
  const rgb = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
  const { count } = geometry.getAttribute("position");
  geometry.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => rgb).flat(), 3));
  return geometry;
}

describe("palette icons", () => {
  it("renders them from the real geometry", () => {
    // The ring gear and the rack (#201), beside the drawn spur, helical and bevel gear pictures.
    render({
      name: "apps/web/public/assets/editor/gear-types/internal.png",
      height: 6,
      lay: false,
      azimuth: 35,
      elevation: 50,
      build: () => createGearGeometry({ width: 44, depth: 44, height: 6, teeth: 18, gearType: "internal", gearProfile: "involute", gearRim: 3, gearBacklash: 0 }),
    });
    render({
      name: "apps/web/public/assets/editor/gear-types/rack.png",
      height: 6,
      lay: false,
      azimuth: 35,
      elevation: 50,
      build: () => createGearGeometry({ width: 10 * Math.PI * 2, depth: 9, height: 6, teeth: 10, gearType: "rack", gearProfile: "involute", gearBacklash: 0 }),
    });
    // The herringbone gear (#265, #277): a gear type needs its picture, or its button in the inspector stays black.
    render({
      name: "apps/web/public/assets/editor/gear-types/herringbone.png",
      height: 14,
      lay: false,
      azimuth: 35,
      elevation: 40,
      build: () => createGearGeometry({ width: 32, depth: 32, height: 14, teeth: 14, gearType: "herringbone", gearProfile: "involute", gearBacklash: 0, helixAngle: 25, helixQuality: 15 }),
    });
    // Worm, worm wheel and worm gear set (Discussion #2603).
    render({
      name: "apps/web/public/assets/editor/gear-types/worm.png",
      height: 32,
      lay: true,
      azimuth: 35,
      elevation: 28,
      build: () => createGearGeometry({ width: 26, depth: 26, height: 32, gearType: "worm", gearProfile: "involute", wormStarts: 1, wormDiameterFactor: 11, wormHand: "right", gearBacklash: 0.2, centerHoleSize: 6 }),
    });
    render({
      name: "apps/web/public/assets/editor/gear-types/wormWheel.png",
      height: 12,
      lay: false,
      azimuth: 35,
      elevation: 40,
      build: () => createGearGeometry({ width: 46, depth: 46, height: 12, teeth: 20, gearType: "wormWheel", gearProfile: "involute", wormStarts: 1, wormDiameterFactor: 11, wormHand: "right", wormThroated: true, gearBacklash: 0.2, centerHoleSize: 6 }),
    });
    render({
      name: "apps/web/public/assets/editor/gear-types/ratchet.png",
      height: 8,
      lay: false,
      azimuth: 35,
      elevation: 48,
      build: () => createGearGeometry({ width: 40, depth: 40, height: 8, teeth: 14, gearType: "ratchet", ratchetToothDepth: 0.5, ratchetDirection: "clockwise", centerHoleSize: 8 }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/wormGearSet.png",
      height: 26,
      lay: false,
      azimuth: 32,
      elevation: 36,
      build: () => {
        const placed = wormGearPairPlacement();
        const wheel = createGearGeometry({
          width: placed.wheel.width, depth: placed.wheel.depth, height: placed.wheel.height,
          teeth: placed.wheelTeeth, gearType: "wormWheel", gearProfile: "involute",
          wormStarts: placed.starts, wormDiameterFactor: placed.diameterFactor, wormHand: placed.hand, wormThroated: placed.throated,
          gearBacklash: 0.2, centerHoleSize: 6,
        });
        wheel.rotateY((placed.wheel.rotation * Math.PI) / 180);
        wheel.translate(0, placed.wheel.elevation, -placed.centreDistance / 2);
        const worm = createGearGeometry({
          width: placed.worm.width, depth: placed.worm.depth, height: placed.worm.height,
          gearType: "worm", gearProfile: "involute",
          wormStarts: placed.starts, wormDiameterFactor: placed.diameterFactor, wormHand: placed.hand,
          gearBacklash: 0.2, centerHoleSize: 6,
        });
        worm.translate(0, -placed.worm.height / 2, 0);
        worm.rotateZ((placed.worm.rotationZ * Math.PI) / 180);
        worm.rotateX((placed.worm.rotationX * Math.PI) / 180);
        worm.translate(0, placed.worm.elevation + placed.worm.height / 2, placed.centreDistance / 2);
        return mergeGeometries([wheel, worm], false)!;
      },
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/thread.png",
      height: 14,
      lay: true,
      azimuth: 45,
      elevation: 30,
      build: () => createThreadGeometry({
        width: 6,
        depth: 6,
        height: 14,
        threadRole: "rod",
        threadDiameter: 6,
        threadPitch: 1.4,
        threadQuality: 96,
      }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/spring.png",
      height: 30,
      lay: false,
      azimuth: 35,
      elevation: 24,
      build: () => createSpringGeometry({
        width: 20,
        depth: 20,
        height: 30,
        springTurns: 5,
        springWire: 3.4,
        springQuality: 72,
      }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/ruler.png",
      height: 3,
      lay: false,
      azimuth: 25,
      elevation: 28,
      build: () => new BoxGeometry(150, 3, 25),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/ellipse.png",
      height: 20,
      lay: false,
      azimuth: 40,
      elevation: 26,
      // Bewusst ungleiche Breite/Tiefe und eine hohe Seitenzahl, damit das
      // Symbol als Ellipse zu erkennen ist statt als Zylinder. render() geht
      // Dreiecke unindiziert durch - wie beim Vieleck muss die Geometrie das
      // vorher sein, sonst bleibt das Bild fast leer.
      build: () => createPrismGeometry(26, 20, 16, 72).toNonIndexed(),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/polygon.png",
      height: 20,
      lay: false,
      azimuth: 20,
      elevation: 30,
      build: () => {
        // Breite und Tiefe im Verhaeltnis des Sechskants: sonst waere das
        // Vieleck im Symbol gestaucht statt gleichseitig.
        const aspect = regularPolygonAspect(6);
        const longest = Math.max(aspect.width, aspect.depth);
        const prism = createPrismGeometry((20 * aspect.width) / longest, 20, (20 * aspect.depth) / longest, 6)
          .toNonIndexed();
        // Flache Normalen, damit die Flaechen als Flaechen stehen.
        prism.computeVertexNormals();
        return prism;
      },
    });
    // The roof (#1931): the three-sided polygon lying on one flat side, as the library tile puts it in.
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/roof.png",
      height: 17,
      lay: false,
      azimuth: 35,
      elevation: 26,
      build: () => {
        const aspect = regularPolygonAspect(3);
        const longest = Math.max(aspect.width, aspect.depth);
        const prism = createPrismGeometry((22 * aspect.width) / longest, 26, (22 * aspect.depth) / longest, 3).toNonIndexed();
        prism.rotateX(-Math.PI / 2);
        prism.computeBoundingBox();
        const box = prism.boundingBox!;
        prism.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        prism.computeVertexNormals();
        return prism;
      },
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/star.png",
      height: 10,
      lay: false,
      azimuth: 25,
      elevation: 32,
      build: () => createStarGeometry({
        width: 40,
        depth: 40,
        height: 10,
        starPoints: 5,
        starInnerSize: 20,
        starOuterFillet: 0,
        starInnerFillet: 0,
      }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/heart.png",
      height: 10,
      lay: false,
      azimuth: 25,
      elevation: 32,
      build: () => createHeartGeometry({
        width: 40,
        depth: 40,
        height: 10,
        heartTipFillet: 0,
        heartQuality: 32,
      }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/crescent.png",
      height: 10,
      lay: false,
      azimuth: 25,
      elevation: 32,
      build: () => createCrescentGeometry({
        width: 40,
        depth: 40,
        height: 10,
        crescentThickness: 12,
        crescentTipFillet: 0,
        crescentQuality: 32,
      }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/slot.png",
      height: 16,
      lay: false,
      azimuth: 35,
      elevation: 28,
      build: () => createSlotGeometry({
        width: 36,
        depth: 18,
        height: 16,
        sides: 32,
      }),
    });
    render({
      // Schraeg von oben, damit die Zaehne um die Bohrung zu sehen sind.
      name: "apps/web/public/assets/editor/shape-icons-gray/hirth.png",
      height: 10,
      lay: false,
      azimuth: 35,
      elevation: 42,
      build: () => createHirthGeometry(30, 10, 30, { teeth: 12, toothSize: 4.5, centerHoleSize: 9 }),
    });
    render({
      // Patties, the pattern plate: the warp grid with few, large figures and a thick plate, so the pattern and
      // the plate both show at the icon's size.
      name: "apps/web/public/assets/editor/shape-icons-gray/patties.png",
      height: 3,
      lay: false,
      azimuth: 28,
      elevation: 52,
      build: () => createPattiesGeometry(40, 3, 40, { patties: { pattern: "warp", count: 5, gap: 2.4, frame: 2.6, bulge: 28, roundness: 100 } }),
    });
    render({
      // A GT2 pulley (Discussion #1319) with few teeth, so the grooves show at the icon's size; from above, for the hub and bore.
      name: "apps/web/public/assets/editor/shape-icons-gray/pulley.png",
      height: 15,
      lay: false,
      azimuth: 35,
      elevation: 32,
      build: () => createPulleyGeometry({ teeth: 16, pulleyBeltWidth: 7, pulleyFlange: 1.2, pulleyFlangeRise: 2, pulleyHubHeight: 6, pulleyHubDiameter: 9, centerHoleSize: 4 }),
    });
    render({
      // A round-groove rope pulley (Discussion #2603): tilted slightly so both the deep semicircular rope groove and the bore read clearly.
      name: "apps/web/public/assets/editor/shape-icons-gray/ropePulley.png",
      height: 8.4,
      lay: false,
      azimuth: 35,
      elevation: 28,
      build: () => createPulleyGeometry({ pulleyGroove: "round", pulleyDiameter: 24, pulleyRopeDiameter: 5, pulleyFlange: 1.5, pulleyFlangeRise: 3, pulleyHubHeight: 0, centerHoleSize: 6, pulleyThrustRing: true, pulleyThrustRingHeight: 0.8, pulleyThrustRingDiameter: 11 }),
    });
    render({
      // Print-in-place 608 bearing (Discussion #2894): seen from above at an angle so the bore, separate inner/outer rings and clearance gap read clearly.
      name: "apps/web/public/assets/editor/shape-icons-gray/bearing.png",
      height: 7,
      lay: false,
      azimuth: 30,
      elevation: 44,
      build: () => createBearingGeometry({ bearingBore: 8, bearingOuterDiameter: 22, bearingWidth: 7, bearingClearance: 0.65, bearingRidgeDepth: 1.2 }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/paraboloid.png",
      height: 22,
      lay: false,
      azimuth: 35,
      elevation: 28,
      build: () => createParaboloidGeometry(24, 22, 24, 32),
    });
    render({
      // The trumpet it starts as, a little from above so the flat top shows.
      name: "apps/web/public/assets/editor/shape-icons-gray/curvedCone.png",
      height: 26,
      lay: false,
      azimuth: 35,
      elevation: 24,
      build: () => createCurvedConeGeometry(26, 26, 26, 0.25, -0.8, 96),
    });
    render({
      // A bulging top and an opening, so it does not read as the plain cylinder.
      name: "apps/web/public/assets/editor/shape-icons-gray/shapedCylinder.png",
      height: 16,
      lay: false,
      azimuth: 35,
      elevation: 40,
      build: () => createShapedCylinderGeometry(40, 16, 34, { shapedTop: 6, shapedTopRim: 1.5, shapedBottomRim: 1, shapedWall: 9 }),
    });
    render({
      // The blank head as it starts, seen a little from the side and above.
      name: "apps/web/public/assets/editor/shape-icons-gray/head.png",
      height: 23,
      lay: false,
      azimuth: 35,
      elevation: 20,
      build: () => createHeadGeometry(15, 23, 19, 0.45, 0.72, 0.62, 0, 96),
    });
    render({
      // The whole egg, upright.
      name: "apps/web/public/assets/editor/shape-icons-gray/egg.png",
      height: 24,
      lay: false,
      azimuth: 35,
      elevation: 14,
      build: () => createEggGeometry({ eggWidth: 18, eggHeight: 24 }),
    });
    render({
      // Five-sided trapezohedron (ten-sided die), seen slightly from above so the kites read clearly.
      name: "apps/web/public/assets/editor/shape-icons-gray/trapezohedron.png",
      height: 20,
      lay: false,
      azimuth: 32,
      elevation: 24,
      build: () => {
        const size = trapezohedronDefaultDimensions(5);
        return createTrapezohedronGeometry(size.width, size.height, size.depth, 5);
      },
    });
    render({
      // Steiler von oben, damit das Trapez als Schwalbenschwanz zu lesen ist.
      name: "apps/web/public/assets/editor/shape-icons-gray/dovetail.png",
      height: 8,
      lay: false,
      azimuth: 0,
      elevation: 55,
      build: () => createDovetailGeometry({
        width: 34,
        depth: 24,
        height: 8,
        dovetailNeckWidth: 16,
      }),
    });
    render({
      // An I beam seen from its end, a little turned, so the section reads at once (Discussion #3039).
      name: "apps/web/public/assets/editor/shape-icons-gray/profileBar.png",
      height: 20,
      lay: false,
      azimuth: 32,
      elevation: 22,
      build: () => createProfileBarGeometry({ width: 20, height: 20, depth: 34, profileBarType: "i", profileBarWeb: 4, profileBarFlange: 4, profileBarRadius: 1.5 }),
    });
    render({
      // A piece of corrugated iron seen from its end, few and high waves so they still read at icon size (Discussion #2824).
      name: "apps/web/public/assets/editor/shape-icons-gray/corrugatedSheet.png",
      height: 7,
      lay: false,
      azimuth: 28,
      elevation: 30,
      build: () => createCorrugatedSheetGeometry({ width: 36, height: 7, depth: 30, corrugatedType: "wave", corrugatedThickness: 1.8, corrugatedPitch: 12 }),
    });
    render({
      // A full round brilliant gemstone seen slightly from above so its table, crown facets and pavilion all read clearly (Discussion #3161).
      name: "apps/web/public/assets/editor/shape-icons-gray/gemstone.png",
      height: 6.5,
      lay: false,
      azimuth: 22.5,
      elevation: 34,
      build: () => createGemstoneGeometry({ width: 10, height: 6.5, depth: 10, gemCut: "round", gemTable: 0.56, gemCrown: 0.34, gemGirdle: 0.45, gemFlatBack: false }),
    });
    render({
      // A 6-lobe star turning knob with collar and hex pocket on top so the lobes, collar and centre pocket read clearly (Discussion #3116).
      name: "apps/web/public/assets/editor/shape-icons-gray/turningKnob.png",
      height: 15,
      lay: false,
      azimuth: 30,
      elevation: 38,
      build: () => createTurningKnobGeometry({ turningKnobGrip: "star", turningKnobDiameter: 40, turningKnobLobes: 6, turningKnobNotchDepth: 5, turningKnobTipRadius: 4.5, turningKnobCollarHeight: 3.5, turningKnobCollarDiameter: 22, turningKnobChamfer: 1, turningKnobCenter: "hex", turningKnobHexSize: "M8", turningKnobPocketSide: "collar", height: 15 }),
    });
    render({
      // A corner shelf connector with rounded inner brace and base screw holes so the open U-channels, brace and holes read clearly (Discussion #3181).
      name: "apps/web/public/assets/editor/shape-icons-gray/shelfConnector.png",
      height: 28,
      lay: false,
      azimuth: 38,
      elevation: 40,
      build: () => createShelfConnectorGeometry({ shelfConnectorType: "corner", shelfConnectorBoardThickness: 18, shelfConnectorClearance: 0.4, shelfConnectorArmLength: 30, shelfConnectorGripDepth: 25, shelfConnectorWall: 3.5, shelfConnectorBase: 3.5, shelfConnectorBrace: "rounded", shelfConnectorBraceSize: 10, shelfConnectorBaseScrews: true, shelfConnectorSideScrews: false, shelfConnectorScrewHole: 4, shelfConnectorScrewHead: 8 }),
    });
    render({
      // A 45-degree reducer wye with distinct sizes so the hollow sockets and branch read clearly (Discussion #3212).
      name: "apps/web/public/assets/editor/shape-icons-gray/pipeFitting.png",
      height: 150,
      lay: false,
      azimuth: 34,
      elevation: 28,
      build: () => createPipeFittingGeometry({ pipeFittingType: "wye", pipeFittingAngle: 45, pipeFittingWall: 3.2, pipeFittingEndADiameter: 56, pipeFittingEndALength: 22, pipeFittingEndBDiameter: 46, pipeFittingEndBLength: 22, pipeFittingEndCDiameter: 38, pipeFittingEndCLength: 22 }),
    });
    render({
      // A post with its hole and four gussets, from above so the hole shows.
      name: "apps/web/public/assets/editor/shape-icons-gray/screwBoss.png",
      height: 12,
      lay: false,
      azimuth: 35,
      elevation: 32,
      build: () => createScrewBossGeometry({ width: 20, depth: 20, height: 14, screwBossDiameter: 9, screwBossGussets: 4, screwBossGussetHeight: 8, screwBossGussetThickness: 2 }, 64),
    });
    render({
      // The hook and its catch from the side, a little turned, so the barb under the ledge reads.
      name: "apps/web/public/assets/editor/shape-icons-gray/snapFit.png",
      height: 16,
      lay: false,
      azimuth: 70,
      elevation: 15,
      build: () => createSnapFitGeometry({ width: 8, depth: 10, height: 16, snapFitUndercut: 1.6, snapFitThickness: 2 }),
    });
    render({
      // The gusset: a triangle against a wall reads as a brace more clearly than a plain strip.
      name: "apps/web/public/assets/editor/shape-icons-gray/rib.png",
      height: 14,
      lay: false,
      azimuth: 35,
      elevation: 20,
      build: () => createRibGeometry({ width: 16, depth: 3, height: 16, ribStyle: "gusset" }),
    });
    render({
      // The cove seen into its hollow, the two flat sides away from the eye.
      name: "apps/web/public/assets/editor/shape-icons-gray/cove.png",
      height: 16,
      lay: false,
      azimuth: 130,
      elevation: 24,
      build: () => createCoveGeometry(16, 16, 26, undefined, 1.2),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/counterbore.png",
      height: 12,
      lay: false,
      azimuth: 35,
      elevation: 32,
      build: () => createScrewHoleGeometry({ kind: "counterbore", width: 16, depth: 16, height: 24, screwHoleShaft: 8, screwHoleHeadDepth: 9 }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/countersink.png",
      height: 12,
      lay: false,
      azimuth: 35,
      elevation: 32,
      build: () => createScrewHoleGeometry({ kind: "countersink", width: 16, depth: 16, height: 20, screwHoleShaft: 8, screwHoleAngle: 90 }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/doubleCountersink.png",
      height: 12,
      lay: false,
      azimuth: 35,
      elevation: 32,
      build: () => createScrewHoleGeometry({ kind: "doubleCountersink", width: 16, depth: 16, height: 20, screwHoleShaft: 8, screwHoleAngle: 90 }),
    });
    render({
      // Flat washer (ISO 7089 M6 proportions, Discussion #2556): slightly angled from above so the flat ring and bore read clearly.
      name: "apps/web/public/assets/editor/shape-icons-gray/washer.png",
      height: 4,
      lay: false,
      azimuth: 35,
      elevation: 40,
      build: () => {
        const g = createBooleanHollowCylinderGeometry(30, 4, 30, 7, 96);
        g.computeVertexNormals();
        return g;
      },
    });
    render({
      // Schraeg von oben, damit Woelbung und Senkung zu sehen sind.
      name: "apps/web/public/assets/editor/shape-icons-gray/finishingWasher.png",
      height: 7,
      lay: false,
      azimuth: 35,
      elevation: 38,
      build: () => createFinishingWasherGeometry({ width: 30, depth: 30, height: 7, screwHoleShaft: 9, screwHoleHeadDepth: 5, screwHoleAngle: 90, sides: 96 }),
    });
    render({
      // Schraeg von vorn auf die Stirnseite, damit Rundung und Spitze zu sehen sind.
      name: "apps/web/public/assets/editor/shape-icons-gray/teardrop.png",
      height: teardropHeightForTipAngle(16, 90),
      lay: false,
      azimuth: 35,
      elevation: 18,
      build: () => createTeardropGeometry({ width: 16, depth: 30, height: teardropHeightForTipAngle(16, 90) }),
    });
    render({
      // A USB-C opening, much enlarged: from the front at a slant, so the round ends and the depth show (#1049).
      name: "apps/web/public/assets/editor/shape-icons-gray/port.png",
      height: 12.5,
      lay: false,
      azimuth: 30,
      elevation: 18,
      build: () => createPortGeometry({ width: 31.8, depth: 14, height: 12.5, cornerFillet: 6.25 }),
    });
    render({
      // A curved arrow from above at a slant: the head and the gap show which way it turns (Discussion #2961).
      name: "apps/web/public/assets/editor/shape-icons-gray/arrow.png",
      height: 8,
      lay: false,
      azimuth: 20,
      elevation: 52,
      build: () => createArrowGeometry({ width: 40, depth: 40, height: 8, arrowStyle: "curved", arrowShaft: 7, arrowHead: 14, arrowHeadWidth: 14, arrowAngle: 280 }),
    });
    render({
      // Von eckig auf rund, mit Wand: von oben schraeg, damit die Oeffnung zeigt, was der Uebergang ist (#188).
      name: "apps/web/public/assets/editor/shape-icons-gray/loft.png",
      height: 28,
      lay: false,
      azimuth: 30,
      elevation: 34,
      build: () => createLoftGeometry({
        size: 36,
        width: 36,
        depth: 36,
        height: 28,
        loftBottomOutline: "rectangle",
        loftTopOutline: "round",
        loftBottomWidth: 36,
        loftBottomDepth: 36,
        loftTopWidth: 22,
        loftTopDepth: 22,
        loftBottomCorner: 3,
        loftWall: 2.5,
      }),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/honeycomb.png",
      height: 8,
      lay: false,
      azimuth: 25,
      elevation: 32,
      build: () => createHoneycombGeometry({
        width: 36,
        depth: 36,
        height: 8,
        honeycombCellSize: 8,
        honeycombWallThickness: 2,
        honeycombFrameWidth: 2.5,
      }),
    });
    render({
      // Schraeg von vorn oben: beide Blaetter und die abwechselnden Knoechel.
      name: "apps/web/public/assets/editor/shape-icons-gray/hinge.png",
      height: 8,
      lay: false,
      azimuth: 30,
      elevation: 34,
      build: () => createHingeGeometry({ width: 36, depth: 30, height: 8, hingeKnuckles: 5 }),
    });
    render({
      // A bin of two units from above at an angle: the stacking lip and the inside show.
      name: "apps/web/public/assets/editor/shape-icons-gray/gridfinity.png",
      height: 18.4,
      lay: false,
      azimuth: 30,
      elevation: 34,
      build: () => createGridfinityGeometry({ width: 83.5, depth: 41.5, height: 18.4, gridfinityType: "bin", gridfinityLip: true }),
    });
    render({
      // Gekreuzt, weil man eine Raendelung an den Rauten erkennt; schraeg von oben.
      name: "apps/web/public/assets/editor/shape-icons-gray/knurl.png",
      height: 26,
      lay: false,
      azimuth: 30,
      elevation: 24,
      build: () => createKnurlGeometry({ width: 24, height: 26, knurlPattern: "diamond", knurlCount: 18, knurlDepth: 1.2, knurlAngle: 30, knurlChamfer: 1.5 }),
    });
    render({
      // The vase tool's bottle with its grooves, as the catalogue puts it down; a little from above.
      name: "apps/web/public/assets/editor/shape-icons-gray/vase.png",
      height: 180,
      lay: false,
      azimuth: 30,
      elevation: 20,
      build: () => createVaseGeometry({ width: 90, depth: 90, height: 180, vase: { ribCount: 24, ribDepth: 2.4, quality: "entwurf" } }),
    });
    render({
      // The plant pot the library puts down: the classic pot, as it stands.
      name: "apps/web/public/assets/editor/shape-icons-gray/planter.png",
      height: 120,
      lay: false,
      azimuth: 30,
      elevation: 24,
      build: () => createVaseGeometry({ width: 140, depth: 140, height: 120, vase: { profile: "topfKlassik", body: "hohl", wall: 4, bottom: 4, quality: "entwurf" } }),
    });
    render({
      // The lampshade the library puts down, as it hangs: turned over, with grooves, seen a little from below its rim.
      name: "apps/web/public/assets/editor/shape-icons-gray/lampshade.png",
      height: 160,
      lay: false,
      azimuth: 30,
      elevation: 14,
      build: () => createVaseGeometry({ width: 180, depth: 180, height: 160, vase: { profile: "schirmGlocke", body: "hohl", wall: 3, lamp: "haengend", effect: "rillen", ribCount: 28, ribDepth: 3, quality: "entwurf" } }).rotateX(Math.PI).translate(0, 160, 0),
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/roundedBox.png",
      height: 20,
      lay: false,
      azimuth: 35,
      elevation: 28,
      build: () => createRoundedBoxGeometry({
        width: 36,
        depth: 28,
        height: 20,
        cornerFillet: 6,
        topBottomFillet: 0,
        roundedBoxQuality: 16,
      }),
    });
    {
      const fields = {
        bentTubeProfile: "round" as const,
        bentTubeInnerProfile: "round" as const,
        bentTubeSize: 10,
        bentTubeWall: 2,
        bentTubeQuality: 32,
        bentTubeSegments: [
          { length: 18, bendAngle: 90, bendRadius: 14, roll: 0 },
          { length: 18, bendAngle: 0, bendRadius: 14, roll: 0 },
        ],
      };
      const natural = bentTubeNaturalDimensions(fields);
      render({
        name: "apps/web/public/assets/editor/shape-icons-gray/bentTube.png",
        height: natural.height,
        lay: false,
        azimuth: 35,
        elevation: 28,
        build: () => createBentTubeGeometry({ ...fields, ...natural }),
      });
    }
    {
      const fields = {
        bentTubeProfile: "uChannel" as const,
        bentTubeSize: 11,
        bentTubeProfileWidth: 20,
        bentTubeWall: 2,
        bentTubeQuality: 48,
        bentTubeSegments: [{ length: 60, bendAngle: 0, bendRadius: 15, roll: 0 }],
        channelDovetail: "both" as const,
        channelBranch: "tail" as const,
        channelBranchLength: 30,
      };
      const natural = bentTubeNaturalDimensions(fields);
      render({
        name: "apps/web/public/assets/editor/shape-icons-gray/channelTee.png",
        height: natural.height,
        lay: false,
        azimuth: 215,
        elevation: 38,
        build: () => createBentTubeGeometry({ ...fields, ...natural }),
      });
    }
  // Every icon in one go: well past the default five seconds on a busy machine.
  }, 60_000);
});

describe("palette icon of the name tag (#215)", () => {
  it("renders the default layers of a short word", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
    const words: WorkplaneShape = { id: "icon", name: "Text", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 20, height: 1, size: 40, text: "Ab", font: "Sans" };
    const layers = textLayerShapes({ ...words, ...textLetterSizePatch(words, 12) }, DEFAULT_TEXT_LAYERS);
    const pieces = layers.map((layer) => {
      const piece = textDisplayGeometry(layer);
      const flat = piece.index ? piece.toNonIndexed() : piece;
      Object.keys(flat.attributes).filter((name) => name !== "position").forEach((name) => flat.deleteAttribute(name));
      flat.translate(0, layer.elevation ?? 0, 0);
      return flat;
    });
    const stack = mergeGeometries(pieces, false);
    stack.computeVertexNormals();
    const height = Math.max(...layers.map((layer) => (layer.elevation ?? 0) + layer.height));
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/nameTag.png",
      height,
      lay: false,
      azimuth: 30,
      elevation: 42,
      build: () => stack,
    });
  });
});

describe("palette icon of the icon tag", () => {
  it("renders the default layers of the word SVG", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
    // The word says what goes in: an SVG file. A heart or a cloud read as the library's own shapes.
    const words: WorkplaneShape = { id: "icon", name: "Text", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0, width: 40, depth: 20, height: 1, size: 40, text: "SVG", font: "Sans" };
    const layers = textLayerShapes({ ...words, ...textLetterSizePatch(words, 12) }, ICON_TAG_LAYERS);
    const pieces = layers.map((layer) => {
      const piece = textDisplayGeometry(layer);
      const flat = piece.index ? piece.toNonIndexed() : piece;
      Object.keys(flat.attributes).filter((name) => name !== "position").forEach((name) => flat.deleteAttribute(name));
      flat.translate(0, layer.elevation ?? 0, 0);
      return flat;
    });
    const stack = mergeGeometries(pieces, false);
    stack.computeVertexNormals();
    const height = Math.max(...layers.map((layer) => (layer.elevation ?? 0) + layer.height));
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/iconTag.png",
      height,
      lay: false,
      azimuth: 30,
      elevation: 42,
      build: () => stack,
    });
  });
});

describe("palette icon of the tool insert", () => {
  it("renders a tray with the pocket of a wrench and a grip recess", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { CrossSection } = runtime;
    const height = 9;
    const depth = 5;
    const tray = CrossSection.square([64, 34], true).offset(-4, "Round").offset(4, "Round", 2, 48).extrude(height);
    // A wrench: a round jaw with its mouth cut open, the shaft, the ring at the other end.
    const jaw = CrossSection.circle(9, 48).translate([-20, 0]).subtract(CrossSection.square([10, 7], true).translate([-27, 0]));
    const shaft = CrossSection.square([36, 6], true);
    const ring = CrossSection.circle(6.5, 48).translate([20, 0]);
    const wrench = jaw.add(shaft).add(ring).offset(0.8, "Round", 2, 24);
    const grip = CrossSection.circle(7, 48).translate([2, -5]);
    const mesh = tray.subtract(wrench.add(grip).extrude(depth + 1).translate([0, 0, height - depth])).getMesh();
    const { BufferGeometry, Float32BufferAttribute } = await import("three");
    const positions: number[] = [];
    for (let index = 0; index < mesh.triVerts.length; index += 1) {
      const at = mesh.triVerts[index] * mesh.numProp;
      // The kernel's z is up; the picture's y is.
      positions.push(mesh.vertProperties[at], mesh.vertProperties[at + 2], -mesh.vertProperties[at + 1]);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/toolInsert.png",
      height,
      lay: false,
      azimuth: 28,
      elevation: 48,
      build: () => geometry,
    });
  });
});

describe("palette icon of the light letters", () => {
  it("renders the housing of an A, open at the front", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { CrossSection } = runtime;
    const depth = 15;
    const outline = new CrossSection([[[-23, -25], [-12, -25], [-8, -13], [8, -13], [12, -25], [23, -25], [6, 25], [-6, 25]]], "EvenOdd").subtract(new CrossSection([[[-4.6, -4], [4.6, -4], [0, 11]]], "EvenOdd"));
    const housing = outline.extrude(depth).subtract(outline.offset(-1.7, "Round", 2, 48).extrude(depth).translate([0, 0, 2.5]));
    const mesh = housing.getMesh();
    const { BufferGeometry, Float32BufferAttribute } = await import("three");
    const positions: number[] = [];
    for (let index = 0; index < mesh.triVerts.length; index += 1) {
      const at = mesh.triVerts[index] * mesh.numProp;
      // The kernel's z is up; the picture's y is.
      positions.push(mesh.vertProperties[at], mesh.vertProperties[at + 2], -mesh.vertProperties[at + 1]);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/lightLetters.png",
      height: depth,
      lay: false,
      azimuth: 22,
      elevation: 58,
      build: () => geometry,
    });
  });
});

describe("palette icon of the LED tube holder", () => {
  it("renders a channel round a cat's head with the tube standing out of it", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { CrossSection } = runtime;
    const [height, out] = [8, 4.5];
    // Rounded as the tube bends, and cut open at the cheek, where the two ends of the tube meet.
    const head = new CrossSection([[[-19, -20], [-25, -4], [-22, 26], [-8, 15], [8, 15], [22, 26], [25, -4], [19, -20]]], "EvenOdd").offset(-4, "Round", 2, 48).offset(8, "Round", 2, 48).offset(-4, "Round", 2, 48);
    const band = (half: number) => head.offset(half, "Round", 2, 48).subtract(head.offset(-half, "Round", 2, 48));
    const channel = band(5).extrude(height).subtract(band(3.2).extrude(height).translate([0, 0, 1.5]));
    const tube = band(2.9).subtract(new CrossSection([[[-11, -40], [11, -40], [11, -8], [-11, -8]]], "EvenOdd")).extrude(height + out - 1.5).translate([0, 0, 1.5]);
    const mesh = channel.add(tube).getMesh();
    const { BufferGeometry, Float32BufferAttribute } = await import("three");
    const positions: number[] = [];
    for (let index = 0; index < mesh.triVerts.length; index += 1) {
      const at = mesh.triVerts[index] * mesh.numProp;
      // The kernel's z is up; the picture's y is.
      positions.push(mesh.vertProperties[at], mesh.vertProperties[at + 2], -mesh.vertProperties[at + 1]);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/tubeHolder.png",
      height: height + out,
      lay: false,
      azimuth: 22,
      elevation: 58,
      build: () => geometry,
    });
  });
});

describe("palette icon of the torus", () => {
  it("renders a donut with a round profile, as the editor builds it", () => {
    // The old picture was SketchForge's flat ring with a square profile (reported by DrJones).
    const tube = 4.5;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/torus.png",
      height: tube * 2,
      lay: false,
      azimuth: 35,
      elevation: 34,
      build: () => {
        const geometry = new TorusGeometry(12, tube, 36, 144);
        geometry.rotateX(Math.PI / 2);
        geometry.translate(0, tube, 0);
        return geometry.toNonIndexed();
      },
    });
  });
});

describe("palette icon of the SBC board (#1098)", () => {
  it("renders the Raspberry Pi 5 from its own board data", async () => {
    const { SBC_BOARDS, sbcBoardSolids } = await import("@/lib/sbcBoards");
    const board = SBC_BOARDS.pi5;
    // The board twice as thick as it is, so its edge still reads at the size of a tile.
    const thickness = board.thickness * 2;
    const plain = (geometry: THREE.BufferGeometry) => {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
      return flat;
    };
    const plate = plain(createRoundedBoxGeometry({ width: board.width, depth: board.depth, height: thickness, cornerFillet: board.cornerRadius, topBottomFillet: 0, roundedBoxQuality: 16 }));
    const box = plate.boundingBox ?? (plate.computeBoundingBox(), plate.boundingBox!);
    plate.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    // The board's frame: x across, its front edge (y = 0) towards the viewer at +z. The parts as the
    // editor builds them: boxes, and the sockets in their own outline.
    const solids = sbcBoardSolids(board, 0, 0).map((solid) => ({ ...solid, bottom: solid.bottom - board.thickness + thickness, top: solid.top - board.thickness + thickness }));
    const parts = solids.map((solid) => {
      const height = solid.top - solid.bottom;
      const geometry = solid.profile
        ? createPortGeometry({
          width: solid.profile.along === "y" ? solid.x1 - solid.x0 : solid.y1 - solid.y0,
          depth: solid.profile.along === "y" ? solid.y1 - solid.y0 : solid.x1 - solid.x0,
          height,
          cornerFillet: solid.profile.corner,
          portProfile: solid.profile.portProfile,
        })
        : new BoxGeometry(solid.x1 - solid.x0, height, solid.y1 - solid.y0).translate(0, height / 2, 0);
      if (solid.profile?.along === "x") geometry.rotateY(Math.PI / 2);
      geometry.translate((solid.x0 + solid.x1) / 2 - board.width / 2, solid.bottom, board.depth / 2 - (solid.y0 + solid.y1) / 2);
      return plain(geometry);
    });
    const merged = mergeGeometries([plate, ...parts], false);
    const height = Math.max(...solids.map((solid) => solid.top));
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/sbcBoard.png",
      height,
      lay: false,
      azimuth: 30,
      elevation: 34,
      build: () => merged,
    });
  });
});

describe("palette icon of the stepper motor", () => {
  it("renders the NEMA 17 from its own data", async () => {
    const { stepperMotorSolids } = await import("@/lib/stepperMotors");
    const { STEPPER_PART_COLORS } = await import("@/lib/editorStepperMotor");
    const plain = (geometry: THREE.BufferGeometry) => {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal") flat.deleteAttribute(name);
      return flat;
    };
    const solids = stepperMotorSolids({ motor: "nema17x40", clearance: 0 }).filter((solid) => solid.role !== "pin");
    const parts = solids.map((solid) => {
      // The laminations a little set in, so the caps read at the size of a tile.
      const inset = solid.role === "core" ? 1 : 0;
      const width = solid.x1 - solid.x0 - 2 * inset;
      const depth = solid.y1 - solid.y0 - 2 * inset;
      const height = solid.top - solid.bottom;
      let geometry: THREE.BufferGeometry;
      if (solid.form === "octagon") {
        const w = width / 2;
        const d = depth / 2;
        const k = solid.corner!;
        const outline = new Shape([new Vector2(-w + k, -d), new Vector2(w - k, -d), new Vector2(w, -d + k), new Vector2(w, d - k), new Vector2(w - k, d), new Vector2(-w + k, d), new Vector2(-w, d - k), new Vector2(-w, -d + k)]);
        geometry = new ExtrudeGeometry(outline, { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2);
      } else if (solid.form === "box") geometry = new BoxGeometry(width, height, depth).translate(0, height / 2, 0);
      else {
        // The drawn holes a little higher, so their rings show.
        const tall = solid.name.startsWith("Screw hole") ? 1 : height;
        geometry = new CylinderGeometry(width / 2, width / 2, tall, 64).translate(0, tall / 2, 0);
      }
      return painted(plain(geometry.translate((solid.x0 + solid.x1) / 2, solid.bottom, -(solid.y0 + solid.y1) / 2)), STEPPER_PART_COLORS[solid.role]);
    });
    const merged = mergeGeometries(parts, false);
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/stepperMotor.png",
      colorName: "apps/web/public/assets/editor/shape-icons-color/stepperMotor.png",
      height: Math.max(...solids.map((solid) => solid.top)),
      lay: false,
      azimuth: 30,
      elevation: 28,
      build: () => merged,
    });
  });
});

describe("palette icon of the linear rail", () => {
  it("renders it with its carriage from their own data", async () => {
    const { linearCarriageSolids, linearRailSolids } = await import("@/lib/linearRails");
    const { linearSectionPositions } = await import("@/lib/linearRailMesh");
    const { LINEAR_PART_COLORS } = await import("@/lib/editorLinearRail");
    const { BufferGeometry } = await import("three");
    // With its carriage on it, so it is known at once; by itself it reads as a bar with holes.
    const solids = [...linearRailSolids({ size: "mgn12", length: 78, clearance: 0 }), ...linearCarriageSolids({ size: "mgn12", type: "h", clearance: 0 })];
    const parts = solids.flatMap(({ section, role }) => {
      if (!section) return [];
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(linearSectionPositions(section), 3));
      geometry.computeVertexNormals();
      return [painted(geometry, LINEAR_PART_COLORS[role])];
    });
    const merged = mergeGeometries(parts, false);
    render({ name: "apps/web/public/assets/editor/shape-icons-gray/linearRail.png", colorName: "apps/web/public/assets/editor/shape-icons-color/linearRail.png", height: 13, lay: false, azimuth: 42, elevation: 38, build: () => merged });
  });
});

describe("palette icons of the building parts", () => {
  it("renders each style's first part upright, the front towards the viewer", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const entries = [{ id: "archPart", model: ARCH_PART_DEFAULT_MODEL }, ...ARCH_PART_LIBRARY_ENTRIES.filter((entry) => entry.id !== "archPart")];
    for (const entry of entries) {
      const natural = archPartNaturalSize({ archPartModel: entry.model });
      const geometry = createArchPartGeometry({ archPartModel: entry.model, ...natural }, true);
      // Built lying on its back (the glued side down): stand it up, the front facing the viewer. A dormer's back is
      // the roof's slope: tipped back by about that much, its front stands upright as on a roof.
      geometry.rotateX(Math.PI / 2 - (entry.id === "archPart-roof" ? 1 : 0));
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      geometry.translate(0, -box.min.y, 0);
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      render({
        name: `apps/web/public/assets/editor/shape-icons-gray/${entry.id}.png`,
        height: box.max.y - box.min.y,
        lay: false,
        azimuth: 25,
        elevation: 18,
        build: () => flat,
      });
    }
  }, 120_000);
});

/** A Manifold body (the kernel's z up) as a picture's geometry (y up), with flat normals. */
async function kernelGeometry(solid: { getMesh: () => { triVerts: Uint32Array; vertProperties: Float32Array; numProp: number } }) {
  const mesh = solid.getMesh();
  const { BufferGeometry, Float32BufferAttribute } = await import("three");
  const positions: number[] = [];
  for (let index = 0; index < mesh.triVerts.length; index += 1) {
    const at = mesh.triVerts[index] * mesh.numProp;
    positions.push(mesh.vertProperties[at], mesh.vertProperties[at + 2], -mesh.vertProperties[at + 1]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

describe("palette icons of the Nordic Hook and the tools beside the shapes", () => {
  it("renders the Nordic Hook as a new one comes from the library, its hooks seen from behind", async () => {
    const { createSkadisGeometry, DEFAULT_SKADIS_CLEARANCE, DEFAULT_SKADIS_FILLET, DEFAULT_SKADIS_HEIGHT, DEFAULT_SKADIS_PLATE, DEFAULT_SKADIS_WIDTH, skadisDepthForPlate } = await import("@/lib/skadisGeometry");
    const geometry = createSkadisGeometry({
      width: DEFAULT_SKADIS_WIDTH,
      height: DEFAULT_SKADIS_HEIGHT,
      depth: skadisDepthForPlate(DEFAULT_SKADIS_PLATE, DEFAULT_SKADIS_CLEARANCE),
      skadisClearance: DEFAULT_SKADIS_CLEARANCE,
      skadisFillet: DEFAULT_SKADIS_FILLET,
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadis.png",
      height: DEFAULT_SKADIS_HEIGHT,
      lay: false,
      azimuth: 118,
      elevation: 22,
      build: () => geometry,
    });
  });

  it("renders the Nordic Cup with two columns of hooks, its back ending beside them", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { createSkadisGeometry, DEFAULT_SKADIS_CLEARANCE, DEFAULT_SKADIS_FILLET, skadisDepthForHolder } = await import("@/lib/skadisGeometry");
    const width = 74;
    const height = 70;
    const geometry = createSkadisGeometry({
      width,
      height,
      depth: skadisDepthForHolder(width, DEFAULT_SKADIS_CLEARANCE),
      skadisClearance: DEFAULT_SKADIS_CLEARANCE,
      skadisFillet: DEFAULT_SKADIS_FILLET,
      skadisPart: "cup",
    });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisCup.png",
      height,
      lay: false,
      azimuth: 125,
      elevation: 32,
      build: () => geometry,
    });
  });

  it("renders the Slot Back from behind, its three slots open at the bottom, and the Slot Peg on its neck", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { createSkadisGeometry } = await import("@/lib/skadisGeometry");
    const rail = createSkadisGeometry({ width: 75, height: 75, depth: 8, skadisPart: "rail" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisRail.png",
      height: 75,
      lay: false,
      azimuth: 215,
      elevation: 28,
      build: () => rail,
    });
    const peg = createSkadisGeometry({ width: 20, height: 3.95, depth: 20, skadisPart: "railPeg" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisRailPeg.png",
      height: 3.95,
      lay: false,
      azimuth: 35,
      elevation: 40,
      build: () => peg,
    });
  });

  it("renders the openGrid Board from the front, three by three cells, the openGrid Snap with its bumps and the openGrid Connector", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { createSkadisGeometry } = await import("@/lib/skadisGeometry");
    const board = createSkadisGeometry({ width: 84, height: 84, depth: 6.8, skadisPart: "openGrid" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisOpenGrid.png",
      height: 84,
      lay: false,
      azimuth: 25,
      elevation: 28,
      build: () => board,
    });
    const snap = createSkadisGeometry({ width: 25.6, height: 25.6, depth: 6.8, skadisPart: "openGridSnap" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisOpenGridSnap.png",
      height: 25.6,
      lay: false,
      azimuth: 210,
      elevation: 35,
      build: () => snap,
    });
    // The connector lies flat as it prints, seen from above so its two round ends and the neck between them show.
    const connector = createSkadisGeometry({ width: 10, height: 2.2, depth: 5, skadisPart: "openGridConnector" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisOpenGridConnector.png",
      height: 2.2,
      lay: false,
      azimuth: 20,
      elevation: 60,
      build: () => connector,
    });
  });

  it("renders the T-Clip lying flat from above, its head and foot, and its seat from the front with the slot and the cone", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { createSkadisGeometry, tClipLength, T_CLIP_HEAD_WIDTH, T_CLIP_THICKNESS, T_CLIP_SEAT_DIAMETER, T_CLIP_SEAT_THICKNESS } = await import("@/lib/skadisGeometry");
    const clip = createSkadisGeometry({ width: T_CLIP_HEAD_WIDTH, height: T_CLIP_THICKNESS, depth: tClipLength(false, 5), skadisPart: "tClip" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisTClip.png",
      height: T_CLIP_THICKNESS,
      lay: false,
      azimuth: 200,
      elevation: 55,
      build: () => clip,
    });
    const seat = createSkadisGeometry({ width: T_CLIP_SEAT_DIAMETER, height: T_CLIP_SEAT_DIAMETER, depth: T_CLIP_SEAT_THICKNESS, skadisPart: "tClipSeat" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisTClipSeat.png",
      height: T_CLIP_SEAT_DIAMETER,
      lay: false,
      azimuth: 20,
      elevation: 25,
      build: () => seat,
    });
  });

  it("renders the Nordic Joiner from the front at an angle, its plate and the pegs in two columns", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { createSkadisGeometry } = await import("@/lib/skadisGeometry");
    const joiner = createSkadisGeometry({ width: 60, height: 100, depth: 8, skadisBoard: 5, skadisPart: "joiner" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisJoiner.png",
      height: 100,
      lay: false,
      azimuth: 35,
      elevation: 30,
      build: () => joiner,
    });
  });

  it("renders the Nordic Edge Joiner from the front at an angle: the clip with its back, bridge and low front lip", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { createSkadisGeometry } = await import("@/lib/skadisGeometry");
    const clip = createSkadisGeometry({ width: 60, height: 25, depth: 10.2, skadisBoard: 5, skadisPart: "edgeJoiner" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisEdgeJoiner.png",
      height: 100,
      lay: false,
      azimuth: 35,
      elevation: 30,
      build: () => clip,
    });
  });

  it("renders the Nordic Snap Peg lying flat from above: the arm with its tip, the block, the spring and the nose", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { createSkadisGeometry, snapPegSize } = await import("@/lib/skadisGeometry");
    const size = snapPegSize({});
    const peg = createSkadisGeometry({ ...size, skadisPart: "snapPeg" });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/skadisSnapPeg.png",
      height: size.height,
      lay: false,
      azimuth: 200,
      elevation: 55,
      build: () => peg,
    });
  });

  it("renders the magnet pocket: a block with the pocket and its glue well, the magnet above it", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { Manifold } = runtime;
    const { MAGNET_POCKET_DEFAULTS, magnetPocketMeasures } = await import("@/lib/magnetPocket");
    const measures = magnetPocketMeasures(MAGNET_POCKET_DEFAULTS);
    const block = 14;
    const thick = 6;
    let body = Manifold.cube([block, block, thick], true).translate([0, 0, thick / 2]);
    body = body.subtract(Manifold.cylinder(measures.pocketDepth + 1, measures.pocketDiameter / 2, measures.pocketDiameter / 2, 64).translate([0, 0, thick - measures.pocketDepth]));
    body = body.subtract(Manifold.cylinder(measures.wellDepth + 0.01, measures.wellDiameter / 2, measures.wellDiameter / 2, 48).translate([0, 0, thick - measures.totalDepth]));
    const magnet = Manifold.cylinder(MAGNET_POCKET_DEFAULTS.height, MAGNET_POCKET_DEFAULTS.diameter / 2, MAGNET_POCKET_DEFAULTS.diameter / 2, 64).translate([0, 0, thick + 5]);
    const geometry = await kernelGeometry(Manifold.union([body, magnet]));
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/magnetPocket.png",
      height: thick + 5 + MAGNET_POCKET_DEFAULTS.height,
      lay: false,
      azimuth: 30,
      elevation: 40,
      build: () => geometry,
    });
  });

  it("renders the drilling jig: a plate with three guide holes and its two stops, a drill in the middle one", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { Manifold, CrossSection } = runtime;
    const [wide, deep, thick, wall, drop] = [34, 17, 6, 3, 5];
    let body = Manifold.cube([wide, deep, thick], true).translate([0, 0, drop + thick / 2]);
    // The stops hang over the left and the back edge of the workpiece, so the room under the plate shows in front.
    body = body.add(Manifold.cube([wall, deep, drop + 1], true).translate([-(wide - wall) / 2, 0, (drop + 1) / 2]));
    body = body.add(Manifold.cube([wide, wall, drop + 1], true).translate([0, (deep - wall) / 2, (drop + 1) / 2]));
    for (const x of [-9, 1.5, 12]) body = body.subtract(Manifold.cylinder(thick + 2, 2.4, 2.4, 48).translate([x, 1, drop - 1]));
    // The drill: a round core with two flutes cut out of it, twisted, on a point.
    const flutes = CrossSection.circle(2.1, 48).subtract(CrossSection.circle(1.35, 32).translate([1.9, 0])).subtract(CrossSection.circle(1.35, 32).translate([-1.9, 0]));
    const drill = flutes.extrude(17, 60, 540).add(Manifold.cylinder(6, 2.1, 2.1, 48).translate([0, 0, 17])).add(Manifold.cylinder(1.6, 0.1, 1.9, 48).translate([0, 0, -1.6]));
    const geometry = await kernelGeometry(Manifold.union([body, drill.translate([1.5, 1, 9])]));
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/drillJig.png",
      height: 32,
      lay: false,
      azimuth: 30,
      elevation: 34,
      build: () => geometry,
    });
  });

  it("renders the thread insert: a block with the insert's hole, the knurled insert above it", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { Manifold, CrossSection } = runtime;
    const { THREAD_INSERT_DEFAULT, THREAD_INSERT_SIZES } = await import("@/lib/threadInsert");
    const spec = THREAD_INSERT_SIZES.find((entry) => entry.name === THREAD_INSERT_DEFAULT)!;
    const block = 4 * spec.d3;
    const thick = spec.L + 1.5;
    let body = Manifold.cube([block, block, thick], true).translate([0, 0, thick / 2]);
    body = body.subtract(Manifold.cylinder(spec.L + 1, spec.d3 / 2, spec.d3 / 2, 64).translate([0, 0, thick - spec.L]));
    // The insert: a knurled sleeve a little wider than its hole, its thread a plain bore.
    const ridges = 18;
    const outer = spec.d3 / 2 + 0.25;
    const knurl: Array<[number, number]> = [];
    for (let step = 0; step < ridges * 2; step += 1) {
      const angle = (step / (ridges * 2)) * Math.PI * 2;
      const radius = step % 2 === 0 ? outer : outer - 0.35;
      knurl.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
    const sleeve = new CrossSection([knurl]).subtract(CrossSection.circle(spec.d3 * 0.3, 48)).extrude(spec.L).translate([0, 0, thick + 4]);
    const geometry = await kernelGeometry(Manifold.union([body, sleeve]));
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/threadInsert.png",
      height: thick + 4 + spec.L,
      lay: false,
      azimuth: 30,
      elevation: 40,
      build: () => geometry,
    });
  });

  it("renders the folding handle with its default measures, the handle swung up about its pins", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { Manifold } = runtime;
    const { FOLDING_HANDLE_DEFAULTS, foldingHandlePlan } = await import("@/lib/foldingHandle");
    const plan = foldingHandlePlan(FOLDING_HANDLE_DEFAULTS);
    const lift = 55;
    // The plan's frame: x across, z along (in the kernel -y, so the bar is in front), elevation up (the kernel's z).
    const solids = plan.parts.map((part) => {
      let solid;
      if (part.kind === "box") {
        solid = Manifold.cube([part.width, part.depth, part.height], true).translate([part.x, -part.z, part.elevation + part.height / 2]);
      } else {
        const length = part.height;
        const radius = part.width / 2;
        let lying = Manifold.cylinder(length, radius, radius, 48, true);
        if (part.kind === "tube") lying = lying.subtract(Manifold.cylinder(length + 1, radius - (part.wall ?? 1), radius - (part.wall ?? 1), 48, true));
        solid = lying.rotate([0, 90, 0]).translate([part.x, -part.z, plan.axisHeight]);
      }
      // The handle turns about the pins' axis.
      if (part.role === "handle") solid = solid.translate([0, 0, -plan.axisHeight]).rotate([-lift, 0, 0]).translate([0, 0, plan.axisHeight]);
      return solid;
    });
    const geometry = await kernelGeometry(Manifold.union(solids));
    geometry.computeBoundingBox();
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/foldingHandle.png",
      height: geometry.boundingBox!.max.y,
      lay: false,
      azimuth: 30,
      elevation: 26,
      build: () => geometry,
    });
  });
});

describe("palette icon of the French cleat", () => {
  it("renders the two rails from the end at a slant, the hanger hooked over the wall rail", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { Manifold, CrossSection } = runtime;
    const { FRENCH_CLEAT_DEFAULTS, frenchCleatSection } = await import("@/lib/frenchCleat");
    const { angle, thickness, play } = FRENCH_CLEAT_DEFAULTS;
    // Lower than the default, so that the slopes are large enough to be read in an icon.
    const railHeight = 24;
    const length = 40;
    const cot = 1 / Math.tan((angle * Math.PI) / 180);
    // As they hang on the wall, seen from the room at a slant: [off the wall, up], the slopes a little apart.
    const wall = frenchCleatSection({ angle, railHeight }, thickness).map(([z, y]): [number, number] => [thickness - y, z]);
    const seat = 2 * railHeight - (thickness - 2) * cot + 7;
    const hanger = frenchCleatSection({ angle, railHeight }, thickness + play).map(([z, y]): [number, number] => [y, seat - z]);
    const solids = [wall, hanger].map((corners) => Manifold.extrude(new CrossSection([corners], "NonZero"), length).rotate([90, 0, 90]));
    const geometry = await kernelGeometry(Manifold.union(solids));
    geometry.computeBoundingBox();
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/frenchCleat.png",
      height: geometry.boundingBox!.max.y,
      lay: false,
      azimuth: 55,
      elevation: 24,
      build: () => geometry,
    });
  });
});

describe("palette icon of the drawer cabinet", () => {
  it("renders a small cabinet put together, one drawer pulled out", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    const { Manifold } = runtime;
    const { DRAWER_CABINET_DEFAULTS, drawerCabinetMeasures } = await import("@/lib/drawerCabinet");
    // Few compartments and thick walls, so that they are large enough to be read in an icon.
    const settings = { ...DRAWER_CABINET_DEFAULTS, width: 100, height: 90, depth: 60, columns: 2, rows: 2, wall: 6, divider: 5, gap: 1.5 };
    const { cell, drawer, room } = drawerCabinetMeasures(settings);
    const block = (size: [number, number, number], at: [number, number, number]) => Manifold.cube(size, true).translate(at);
    const { width, height, depth, wall, divider } = settings;
    let solid = block([width - wall, height, depth], [0, height / 2, 0]).add(block([width, wall, depth], [0, wall / 2, 0])).add(block([width, wall, depth], [0, height - wall / 2, 0]));
    for (const column of [-1, 1]) for (const row of [0, 1]) {
      const x = (column * (cell.width + divider)) / 2;
      const y = wall + row * (cell.height + divider) + cell.height / 2;
      solid = solid.subtract(block([cell.width, cell.height, depth], [x, y, wall]));
      const out = column > 0 && row > 0 ? 26 : 0;
      const box = block([drawer.width, drawer.height, drawer.depth], [x, y, out])
        .subtract(block([room.width - 4, drawer.height, room.depth - 4], [x, y + 4, out]))
        .add(block([drawer.width / 2, 5, 9], [x, y + drawer.height / 2 - 6, out + drawer.depth / 2 + 4]));
      solid = solid.add(box);
    }
    const geometry = await kernelGeometry(solid);
    geometry.computeBoundingBox();
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/drawerCabinet.png",
      height: geometry.boundingBox!.max.y,
      lay: false,
      azimuth: 30,
      elevation: 24,
      build: () => geometry,
    });
  });
});

describe("palette icon of the picture frame", () => {
  it("renders the frame upright, its face towards the viewer", () => {
    const natural = pictureFrameNaturalSize({});
    const geometry = createPictureFrameGeometry({ pictureFrame: {}, ...natural });
    // Built lying on its back (the face up, the picture's top towards -z): stood up, the face looks at the viewer.
    geometry.rotateX(Math.PI / 2);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    geometry.translate(0, -box.min.y, 0);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/pictureFrame.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 25,
      elevation: 18,
      build: () => flat,
    });
  });
});

describe("palette icons of the lithophane and its stand", () => {
  it("renders the plate standing with its light on", () => {
    // A thin relief that lets hardly any light through where it is thick: a flat picture with strong tones, not lines at every edge.
    const lithophane = { thinnest: 0.8, thickest: 1, translucency: 10, borderThickness: 1, border: 4, detail: 0.5, sharpness: 0, contrast: 15 };
    const size = lithophaneStartSize(lithophane);
    const lit = createLithophaneGeometry({ lithophane, ...size }).toNonIndexed();
    const glow = lit.getAttribute(LITHOPHANE_GLOW_ATTRIBUTE);
    // How strongly 0.2 mm darken here is far too little to be seen: stretched to the whole range from the border's tone up.
    let least = 1;
    for (let i = 0; i < glow.count; i += 1) least = Math.min(least, seen(glow.getX(i)));
    const colors = new Float32Array(glow.count * 3);
    for (let i = 0; i < glow.count; i += 1) {
      const tone = 0.16 + 0.84 * ((seen(glow.getX(i)) - least) / (1 - least));
      colors.set([tone * 1.25, tone * 1.14, tone * 0.9], i * 3);
    }
    lit.setAttribute("color", new Float32BufferAttribute(colors, 3));
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/lithophane.png",
      colorName: "apps/web/public/assets/editor/shape-icons-color/lithophane.png",
      pictured: true,
      height: size.height,
      lay: false,
      azimuth: 22,
      elevation: 14,
      build: () => lit,
    });
  });

  it("renders the lamp base with its groove and pocket", () => {
    const lithophaneStand = { form: "round" as const };
    const geometry = createLithophaneStandGeometry({ width: 80, depth: 80, height: 24, lithophaneStand });
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/lithophaneStand.png",
      height: 24,
      lay: false,
      azimuth: 25,
      elevation: 38,
      build: () => geometry.index ? geometry.toNonIndexed() : geometry,
    });
  });
});

describe("palette icon of the window frame", () => {
  it("renders a frame of two by three openings upright, its face towards the viewer", () => {
    const geometry = createWindowFrameGeometry({ width: 20, depth: 26, height: 2.4, windowFrameColumns: 2, windowFrameRows: 3, windowFrameBorder: 2, windowFrameDivider: 1.4 });
    // Built lying on its back (the window's top towards -z): stood up, the face looks at the viewer.
    geometry.rotateX(Math.PI / 2);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    geometry.translate(0, -box.min.y, 0);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/windowFrame.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 25,
      elevation: 18,
      build: () => flat,
    });
  });
});

describe("palette icon of the pipe clamp", () => {
  it("renders a 25 mm pipe clamp lying flat with its ears towards the back-right", () => {
    const geometry = createPipeClampGeometry({ pipeClampDiameter: 25, pipeClampPlay: 0.4, pipeClampWall: 4, height: 12, pipeClampGap: 3, pipeClampScrewSize: "M4", pipeClampSinkHead: true, pipeClampNutPocket: true, pipeClampParts: "onePiece" });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/pipeClamp.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 38,
      elevation: 32,
      build: () => flat,
    });
  });
});

describe("palette icon of the caged ladder", () => {
  it("renders a short ladder with its cage upright, the cage towards the viewer", async () => {
    // Joined by the kernel into one body, as the editor shows it.
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    // Thicker than the N-scale default, so the rungs and hoops read at icon size.
    const geometry = createCagedLadderGeometry({ height: 24, ladderWidth: 8, ladderRail: 1.2, ladderRung: 1, ladderRungSpacing: 3, ladderFirstRung: 2, ladderBracketSetback: 2, ladderBracketThickness: 1, ladderCageStart: 9, ladderCageEnd: 23, ladderCageWidth: 11, ladderCageDepth: 9, ladderHoopSpacing: 4.7, ladderHoopThickness: 1, ladderCageBars: 5, ladderBarThickness: 0.9 });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/cagedLadder.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 35,
      elevation: 20,
      build: () => flat,
    });
  });
});

describe("palette icon of the house roof", () => {
  it("renders a hip roof with a thick edge at its eaves, its long side and one hipped end towards the viewer", () => {
    const roof = { width: 30, depth: 21, height: 13, houseRoofType: "hip" as const, houseRoofEdge: 2 };
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/houseRoof.png",
      height: roof.height,
      lay: false,
      azimuth: 35,
      elevation: 24,
      build: () => createHouseRoofGeometry(roof),
    });
  });
});

describe("palette icon of the marble track", () => {
  it("renders a curve with a round groove standing on the plate, its lower end towards the viewer", () => {
    const track = { marbleTrackType: "curve" as const, marbleTrackTurn: "right" as const, marbleTrackRadius: 32, marbleTrackAngle: 110, marbleTrackSlope: 22, marbleTrackWall: 5, marbleTrackPinHole: 0 };
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/marbleTrack.png",
      height: marbleTrackNaturalSize(track).height,
      lay: false,
      azimuth: 35,
      elevation: 34,
      build: () => createMarbleTrackGeometry(track),
    });
  });
});

describe("palette icon of the lattice tower", () => {
  it("renders a short section with crossed braces, its rods thick enough to read at icon size", async () => {
    // Joined by the kernel into one body, as the editor shows it.
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const tower = { towerBracing: "cross" as const, towerFace: 30, towerLeg: 5, towerBrace: 2.6, towerHeight: 62, towerBay: 26, towerEnd: 5, towerPin: 0 };
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/latticeTower.png",
      height: latticeTowerNaturalSize(tower).height,
      lay: false,
      azimuth: 20,
      elevation: 22,
      build: () => createLatticeTowerGeometry(tower),
    });
  });
});

describe("palette icon of the panel scale", () => {
  it("renders a crisp dial scale with connecting arc and readable numbers", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
    const scale = {
      panelScaleType: "dial" as const,
      panelScaleDiameter: 20,
      panelScaleAngle: 270,
      panelScaleFrom: 0,
      panelScaleTo: 10,
      panelScaleSteps: 5,
      panelScaleMinor: 1,
      panelScaleTickLength: 4.5,
      panelScaleTickWidth: 1.4,
      panelScaleTextSize: 6,
      panelScaleNumbers: "outside" as const,
      panelScaleArc: true,
      height: 2.2,
    };
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/panelScale.png",
      height: scale.height,
      lay: false,
      azimuth: 0,
      elevation: 62,
      build: () => createPanelScaleGeometry(scale),
    });
  });
});

describe("palette icon of the entry stairs", () => {
  it("renders concrete stairs with a landing and handrails on both sides, the steps towards the viewer", async () => {
    // Joined by the kernel into one body, as the editor shows it; four steps and thicker rails so they read at icon size.
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const geometry = createEntryStairsGeometry({ stairsRise: 8, stairsRisers: 4, stairsWidth: 10, stairsTread: 3, stairsLanding: 5, stairsRailing: "both", stairsRailHeight: 7, stairsRailThickness: 1 });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/entryStairs.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 35,
      elevation: 20,
      build: () => flat,
    });
  });
});

describe("palette icon of the grating platform", () => {
  it("renders an open grating deck with railings on three sides, the open front towards the viewer", async () => {
    // Joined by the kernel into one body, as the editor shows it; coarse bars and thick rails so they read at icon size.
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const geometry = createGratingPlatformGeometry({
      platformLength: 16, platformWidth: 12, platformThickness: 1, platformFrame: 1, platformGrating: "open", platformBar: 0.7, platformGap: 1.1,
      platformCrossBar: 0.6, platformCrossSpacing: 3, platformRailHeight: 4, platformRailThickness: 0.8, platformPostSpacing: 8, platformMidrail: false, platformToePlate: false,
      platformRailBack: true, platformRailLeft: true, platformRailRight: true, platformRailFront: false, platformOpening: "none",
    });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/gratingPlatform.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 35,
      elevation: 45,
      build: () => flat,
    });
  });
});

describe("palette icons of the building bricks", () => {
  it("renders every library entry's part as the editor builds it, seen from the front at a slant", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    const { BufferGeometry, Float32BufferAttribute } = await import("three");
    const cutPlateTurnedOver = (cutter: BrickSettings) => {
      const plate = brickManifold(runtime, { ...cutter, brickType: "block", brickPlates: 1, brickStuds: "none", brickHollow: false });
      // The kernel's z up to the editor's y up, the underside on top.
      const mesh = plate.subtract(brickManifold(runtime, cutter)).rotate([90, 0, 0]).getMesh();
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(Array.from(mesh.triVerts).flatMap((at) => Array.from(mesh.vertProperties.slice(at * mesh.numProp, at * mesh.numProp + 3))), 3));
      geometry.computeBoundingBox();
      geometry.translate(0, -geometry.boundingBox!.min.y, 0);
      geometry.computeVertexNormals();
      return geometry;
    };
    for (const entry of BRICK_LIBRARY_ENTRIES) {
      const settings = brickEntrySettings(entry.id);
      // A part that is taken out of a shape shows what it leaves: a plate turned over, with the holes or the hollow in it.
      const geometry = brickIsCutter(settings.brickType) ? cutPlateTurnedOver(settings) : createBrickGeometry(settings);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      render({
        name: `apps/web/public/assets/editor/shape-icons-gray/${entry.id}.png`,
        height: box.max.y - box.min.y,
        lay: false,
        azimuth: 35,
        elevation: 35,
        build: () => flat,
      });
    }
  }, 60_000);
});

describe("palette icon of the VESA plate", () => {
  it("renders a square plate with its four holes, seen from above at a slant", () => {
    // Lying flat as it prints: 95 x 95 mm and 5 mm thick, with the four holes of the 75 mm pattern drawn wide (10 mm) so they read at icon size.
    const geometry = createVesaPlateGeometry({ width: 95, depth: 95, height: 5, vesaSpacing: 75, vesaHole: 10, vesaCorner: 10 });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/vesaPlate.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 20,
      elevation: 50,
      build: () => flat,
    });
  });
});

describe("palette icon of Braille", () => {
  it("renders a compact braille plate with bold spherical domes so the dots read at icon size", () => {
    const geometry = createBrailleGeometry({
      brailleText: "hi",
      brailleDotDiameter: 2.2,
      brailleDotHeight: 1.0,
      brailleDotSpacing: 3.0,
      brailleCellSpacing: 7.2,
      braillePlate: true,
      braillePlateThickness: 2.2,
      brailleMargin: 2.2,
    });
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/braille.png",
      height: box.max.y - box.min.y,
      lay: false,
      azimuth: 18,
      elevation: 52,
      build: () => flat,
    });
  });
});

describe("palette icons of the tyre and the rim", () => {
  it("renders a tyre with bold blocks and a rim with five spokes, standing", async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    // Few and deep blocks and no writing: at 96 pixels a fine tread is only noise.
    const tyre = { ...wheelPresetFields("offRoad", "tyre"), tyreTreadCount: 14, tyreTreadDepth: 3.4, tyreGroove: 4, tyreTreadRows: 3, tyreText: "", tyreRings: 0, tyreTreadChamfer: false };
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/tyre.png",
      height: wheelNaturalSize("tyre", tyre).height,
      lay: true,
      azimuth: 62,
      elevation: 14,
      build: () => createTyreGeometry(tyre),
    });
    const rim = { ...wheelPresetFields("car", "rim"), rimSpokeWidth: 8, rimFace: 3, rimBolts: 0, rimCap: 8 };
    render({
      name: "apps/web/public/assets/editor/shape-icons-gray/rim.png",
      height: wheelNaturalSize("rim", rim).height,
      lay: true,
      azimuth: 62,
      elevation: 14,
      build: () => createRimGeometry(rim),
    });
  });
});
