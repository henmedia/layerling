import { brailleLayout, brailleSettings } from "@/lib/braille";
import { CAGED_LADDER_THIN, cagedLadderLayout } from "@/lib/cagedLadder";
import { eggOpenWallPlan } from "@/lib/eggOpenWall";
import { EGG_OPEN_WALL_MAX_CELLS, eggHasHalves, eggPlan, isParametricEgg } from "@/lib/eggPlan";
import { ENTRY_STAIRS_THIN, entryStairsLayout } from "@/lib/entryStairs";
import { gratingPlatformLayout } from "@/lib/gratingPlatform";
import { hingeLeavesCollide, hingePlan } from "@/lib/hingeGeometry";
import { numberLocale, translate, type MessageKey } from "@/lib/i18n";
import { LATTICE_TOWER_THIN, latticeTowerLayout } from "@/lib/latticeTower";
import { marbleTrackLayout } from "@/lib/marbleTrack";
import { formatFractionalInches, lengthDisplayUnit, showsInchFractions } from "@/lib/measurementUnits";
import { panelScaleResolvedLayout } from "@/lib/panelScaleText";
import { normalizeSketchStroke } from "@/lib/sketchStroke";
import { snapFitDoesNotCatch, snapFitPlan } from "@/lib/snapFit";
import { textFillIsEmpty } from "@/lib/textFill";
import { formatThreadPlayWarning, threadShapePlayWarning } from "@/lib/threadGeometry";
import { floorLayout, threadSize as vaseThreadSize } from "@/lib/vase/vase-geometry.mjs";
import { vaseNote } from "@/lib/vaseNotes";
import { normalizeVaseSettings, vaseSettingsInFrame } from "@/lib/vaseSettings";
import { vesaLayout } from "@/lib/vesaPlate";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { MeasurementAccuracy, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

function formatLengthEn(valueMm: number, workspace: WorkplaneWorkspaceSettings, minAccuracy: MeasurementAccuracy = 1): string {
  const ws = { ...workspace, accuracy: Math.max(workspace.accuracy, minAccuracy) as MeasurementAccuracy };
  const unit = lengthDisplayUnit(ws);
  const shown = valueMm / unit.millimetersPerUnit;
  if (unit.label === "in" && showsInchFractions(ws)) {
    const fraction = formatFractionalInches(shown);
    if (fraction !== "0" || Math.abs(shown) < 0.5e-6) return `${fraction} ${unit.label}`;
  }
  let decimals = Math.max(unit.label === "mm" ? 1 : 2, ws.accuracy);
  if (Math.abs(shown) >= 0.5e-6) {
    while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
  }
  const rounded = Number(shown.toFixed(decimals));
  return `${(Object.is(rounded, -0) ? 0 : rounded).toLocaleString(numberLocale("en"), { maximumFractionDigits: 6 })} ${unit.label}`;
}

/**
 * Shared English warning for MCP `create_shape` and `update_object` answers whenever the shape's
 * inspector shows a warning that the part could not be made as asked (same sentence in English;
 * undefined when the screen shows no warning).
 */
export function mcpShapeWarning(
  shape: WorkplaneShape,
  workspace: WorkplaneWorkspaceSettings,
  others?: readonly WorkplaneShape[],
): string | undefined {
  const notes: string[] = [];

  if (shape.kind === "thread") {
    const warning = threadShapePlayWarning(shape, workspace, others, "en");
    if (warning) notes.push(warning);
  } else if (shape.kind === "vase" && shape.vase) {
    const vase = normalizeVaseSettings(shape.vase);
    const hollow = vase.body === "hohl";
    if (vase.lidMode === "schraube" && hollow && vase.lamp === "keine" && vase.insertMode !== "stecker" && vase.insertMode !== "roehrchen") {
      const warning = formatThreadPlayWarning(vaseThreadSize(vase).depth, vase.lidClearance, workspace, "en");
      if (warning) notes.push(warning);
    }
    const open = hollow && vase.lamp === "keine" && vase.bottom === 0;
    if (hollow && !open && vase.drainHoles > 0 && vase.lamp === "keine") {
      const drainLayout = floorLayout(vaseSettingsInFrame(vase, shapeWidth(shape), shapeDepth(shape), shape.height));
      for (const note of drainLayout.drainNotes) {
        notes.push(vaseNote(note, workspace, "en"));
      }
    }
  } else if (isParametricEgg(shape)) {
    const plan = eggPlan(shape);
    if (eggHasHalves(shape) && plan.openWall) {
      const state = eggOpenWallPlan(plan);
      if (state.status === "tooMany") {
        notes.push(translate("en", "shell.openWallTooMany", { count: state.seedCount, limit: EGG_OPEN_WALL_MAX_CELLS }));
      } else if (state.status === "noRoom") {
        notes.push(translate("en", "prop.eggOpenWallNoRoom"));
      }
    }
  } else if (shape.kind === "panelScale") {
    const layout = panelScaleResolvedLayout(shape, shape.height);
    if (layout.warnings.includes("crowdedTicks")) notes.push(translate("en", "panelScale.crowdedTicks"));
    if (layout.warnings.includes("labelsThinned")) notes.push(translate("en", "panelScale.labelsThinned"));
  } else if (shape.kind === "marbleTrack") {
    const layout = marbleTrackLayout(shape);
    if (layout.warnings.includes("slopeRaised")) {
      notes.push(translate("en", "marbleTrack.slopeRaised", { slope: Math.round(layout.slope * 1000) / 10 }));
    }
    if (layout.warnings.includes("radiusRaised")) {
      notes.push(translate("en", "marbleTrack.radiusRaised", { radius: formatLengthEn(Math.round(layout.radius * 100) / 100, workspace, 2) }));
    }
    if (layout.warnings.includes("noPins")) notes.push(translate("en", "marbleTrack.noPins"));
  } else if (shape.kind === "latticeTower") {
    const layout = latticeTowerLayout(shape);
    if (layout.warnings.includes("thickened")) notes.push(translate("en", "latticeTower.thickened", { width: formatLengthEn(layout.settings.towerMinRod, workspace, 2) }));
    if (layout.warnings.includes("narrowed")) notes.push(translate("en", "latticeTower.narrowed"));
    if (layout.warnings.includes("thin")) {
      notes.push(translate("en", "latticeTower.thin", { width: formatLengthEn(LATTICE_TOWER_THIN, workspace, 2) }));
    }
    if (layout.warnings.includes("noBolts")) {
      notes.push(translate("en", layout.settings.towerPart === "wallBracket" ? "latticeTower.noBracketBolts" : "latticeTower.noBolts"));
    }
    if (layout.warnings.includes("noPins")) notes.push(translate("en", "latticeTower.noPins"));
    if (layout.warnings.includes("noPinsLean")) notes.push(translate("en", "latticeTower.noPinsLean"));
    if (layout.warnings.includes("steep")) notes.push(translate("en", "latticeTower.steep", { width: formatLengthEn(Math.round(layout.faceTop * 100) / 100, workspace, 2) }));
  } else if (shape.kind === "hinge") {
    if (hingeLeavesCollide(hingePlan(shape))) notes.push(translate("en", "prop.hingeAngleCollide"));
  } else if (shape.kind === "snapFit") {
    const plan = snapFitPlan(shape);
    if (plan.part === "both" && snapFitDoesNotCatch(plan)) notes.push(translate("en", "snapFit.noCatch"));
  } else if (shape.kind === "braille") {
    const layout = brailleLayout(brailleSettings(shape));
    if (layout.encoded.skipped.length > 0) {
      notes.push(translate("en", "braille.skipped", { chars: layout.encoded.skipped.join(", ") }));
    }
  } else if (shape.kind === "text") {
    if (Boolean(normalizeSketchStroke(shape.textStroke)) && textFillIsEmpty(shape) === true) {
      notes.push(translate("en", "prop.textFillEmpty"));
    }
  } else if (shape.kind === "vesaPlate") {
    const layout = vesaLayout(shapeWidth(shape), shapeDepth(shape), shape);
    if (!layout.fits) {
      notes.push(translate("en", "vesaPlate.noRoom", {
        hole: formatLengthEn(layout.hole, workspace, 2),
        min: formatLengthEn(layout.minSize, workspace, 2),
      }));
    }
  } else if (shape.kind === "cagedLadder") {
    const layout = cagedLadderLayout(shape.height, shape);
    for (const warning of layout.warnings) {
      notes.push(
        warning === "thin"
          ? translate("en", "cagedLadder.thin", { width: formatLengthEn(CAGED_LADDER_THIN, workspace, 2) })
          : translate("en", `cagedLadder.${warning}` as MessageKey),
      );
    }
  } else if (shape.kind === "entryStairs") {
    const layout = entryStairsLayout(shape);
    for (const warning of layout.warnings) {
      notes.push(
        warning === "thin"
          ? translate("en", "entryStairs.thin", { width: formatLengthEn(ENTRY_STAIRS_THIN, workspace, 2) })
          : translate("en", `entryStairs.${warning}` as MessageKey),
      );
    }
  } else if (shape.kind === "gratingPlatform") {
    const layout = gratingPlatformLayout(shape);
    for (const warning of layout.warnings) {
      notes.push(
        translate("en", `gratingPlatform.${warning}` as MessageKey, {
          width: formatLengthEn(layout.settings.platformMinimum, workspace, 2),
        }),
      );
    }
  }

  return notes.length > 0 ? notes.join(" ") : undefined;
}
