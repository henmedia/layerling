import { t } from "@/lib/i18n";
import { lengthDisplayUnit, measurementOptionLabel, WORKSPACE_UNIT_OPTIONS } from "@/lib/measurementUnits";

/**
 * The switch between the unit systems next to the snap step (#422, Discussion #1933), one button for each system the
 * settings offer. The chosen system's button names the scale in use (cm, m, ft), not only the system, and its tooltip
 * the whole scale ("1:10 (centimeters)"); the others say which system they switch to (Issue #2884). Interactive Help reads the one name of the whole switch from `data-help`, not the scale.
 */
export function UnitsSwitch({ units, scale, onUnitsChange }: { units: string; scale?: string; onUnitsChange: (units: string) => void }) {
  return (
    <span className="snap-units" role="group" aria-label={t("inspector.unitsSwitch")} title={t("inspector.unitsSwitch")}>
      {WORKSPACE_UNIT_OPTIONS.map((system) => {
        const chosen = units === system;
        const unit = lengthDisplayUnit({ units: system, scale: chosen && scale ? scale : "" });
        const help = chosen && scale ? measurementOptionLabel(scale) : measurementOptionLabel(system);
        return (
          <button key={system} type="button" data-help={t("inspector.unitsSwitch")} title={help} aria-pressed={chosen} onClick={() => onUnitsChange(system)}>
            {unit.label}
          </button>
        );
      })}
    </span>
  );
}
