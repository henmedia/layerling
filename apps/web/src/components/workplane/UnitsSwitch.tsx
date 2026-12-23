import { BrickUnitIcon } from "@/components/BrickUnitIcon";
import { t } from "@/lib/i18n";
import { lengthDisplayUnit, measurementOptionLabel, WORKSPACE_UNIT_OPTIONS } from "@/lib/measurementUnits";

type BrickCheckShape = {
  kind: string;
  parametricSource?: { kind?: string } | null;
  groupedShapes?: readonly BrickCheckShape[];
  edgeTreatmentHistory?: readonly { before?: BrickCheckShape | null }[] | null;
};

function isBrickShape(shape: BrickCheckShape): boolean {
  if (shape.kind === "brick" || shape.parametricSource?.kind === "brick") return true;
  if (shape.groupedShapes?.length && hasBrickShape(shape.groupedShapes)) return true;
  if (shape.edgeTreatmentHistory?.some((entry) => Boolean(entry.before && isBrickShape(entry.before)))) return true;
  return false;
}

/** Whether the list contains at least one building-brick body (including inside groups, baked sources, or edge-treatment history). */
export function hasBrickShape(shapes: readonly BrickCheckShape[] | undefined | null): boolean {
  if (!shapes?.length) return false;
  for (const shape of shapes) {
    if (isBrickShape(shape)) return true;
  }
  return false;
}

/**
 * The "stud" button beside the snap grid is only offered when working with bricks:
 * the design is already in Bricks/stud units (so the user is never trapped), or at least one
 * building-brick body exists in the design or is selected.
 */
export function shouldShowStudUnit(
  units: string,
  shapes?: readonly BrickCheckShape[] | null,
  selectedShapes?: readonly BrickCheckShape[] | null,
): boolean {
  return units === "Bricks" || hasBrickShape(shapes) || hasBrickShape(selectedShapes);
}

export function visibleUnitOptions(units: string, showStuds = false) {
  return showStuds || units === "Bricks"
    ? WORKSPACE_UNIT_OPTIONS
    : WORKSPACE_UNIT_OPTIONS.filter((system) => system !== "Bricks");
}

/**
 * The switch between the unit systems next to the snap step (#422, Discussion #1933). "stud" is shown only when
 * `showStuds` is true or `units === "Bricks"` (so the user can never be trapped in stud units). The chosen system's
 * button names the scale in use (cm, m, ft, stud), not only the system, and its tooltip the whole scale
 * ("1:10 (centimeters)"); the others say which system they switch to (Issue #2884). The stud button shows a small brick,
 * since hardly anyone knows the word, and its tooltip says what is measured. Interactive Help reads the one
 * name of the whole switch from `data-help`, not the scale.
 */
export function UnitsSwitch({
  units,
  scale,
  showStuds = false,
  onUnitsChange,
}: {
  units: string;
  scale?: string;
  showStuds?: boolean;
  onUnitsChange: (units: string) => void;
}) {
  const options = visibleUnitOptions(units, showStuds);
  return (
    <span className="snap-units" role="group" aria-label={t("inspector.unitsSwitch")} title={t("inspector.unitsSwitch")}>
      {options.map((system) => {
        const chosen = units === system;
        const unit = lengthDisplayUnit({ units: system, scale: chosen && scale ? scale : "" });
        const bricks = system === "Bricks";
        const help = bricks ? t("units.bricksHint") : chosen && scale ? measurementOptionLabel(scale) : measurementOptionLabel(system);
        return (
          <button key={system} type="button" data-help={t("inspector.unitsSwitch")} title={help} aria-label={bricks ? help : undefined} aria-pressed={chosen} onClick={() => onUnitsChange(system)}>
            {bricks ? <BrickUnitIcon size={15} strokeWidth={2.2} /> : unit.label}
          </button>
        );
      })}
    </span>
  );
}
