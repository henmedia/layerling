import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { numberLocale } from "@/lib/i18n";
import { formatFractionalInches, lengthDisplayUnit, showsInchFractions } from "@/lib/measurementUnits";
import { displayShapeName } from "@/lib/shapeCatalog";

export type CutOutLabelWorkspace = Pick<WorkplaneWorkspaceSettings, "units" | "scale" | "accuracy"> & {
  inchFormat?: WorkplaneWorkspaceSettings["inchFormat"];
};

function formatCoord(valueMm: number, workspace: CutOutLabelWorkspace): string {
  const unit = lengthDisplayUnit(workspace);
  const shown = valueMm / unit.millimetersPerUnit;
  if (unit.label === "in" && showsInchFractions(workspace)) {
    return formatFractionalInches(shown).replace(/^-/, "−");
  }
  let decimals = Math.max(unit.label === "mm" ? 1 : 2, workspace.accuracy);
  if (Math.abs(shown) >= 0.5e-6) {
    while (decimals < 6 && Math.abs(shown) < 0.5 * 10 ** -decimals) decimals += 1;
  }
  const rounded = Number(shown.toFixed(decimals));
  const clean = Object.is(rounded, -0) ? 0 : rounded;
  return clean.toLocaleString(numberLocale(), { maximumFractionDigits: 6 }).replace(/^-/, "−");
}

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/**
 * Builds display labels for the bodies of a Cut out selection (#3098).
 * Bodies whose name is unique in the selection keep it as-is.
 * Bodies that share a name get their centre position in the workspace's unit and number format
 * (with Y = −z, as elsewhere in the editor): first `(X …, Y …)`, adding `Z …` if those still match,
 * and a running number `#1`, `#2`, … if even all three coordinates match.
 */
export function cutOutBodyLabels(
  shapes: readonly WorkplaneShape[],
  workspace: CutOutLabelWorkspace,
  nameOf: (shape: WorkplaneShape) => string = displayShapeName,
): Map<string, string> {
  const labels = new Map<string, string>();
  const byName = groupBy(shapes, nameOf);

  for (const [baseName, sameName] of byName) {
    if (sameName.length === 1) {
      labels.set(sameName[0].id, baseName);
      continue;
    }

    const byXY = groupBy(sameName, (shape) => {
      const x = formatCoord(shape.x, workspace);
      const y = formatCoord(-shape.z, workspace);
      return `${baseName} (X ${x}, Y ${y})`;
    });

    for (const [xyLabel, sameXY] of byXY) {
      if (sameXY.length === 1) {
        labels.set(sameXY[0].id, xyLabel);
        continue;
      }

      const byXYZ = groupBy(sameXY, (shape) => {
        const x = formatCoord(shape.x, workspace);
        const y = formatCoord(-shape.z, workspace);
        const z = formatCoord((shape.elevation ?? 0) + shape.height / 2, workspace);
        return `${baseName} (X ${x}, Y ${y}, Z ${z})`;
      });

      for (const [xyzLabel, sameXYZ] of byXYZ) {
        if (sameXYZ.length === 1) {
          labels.set(sameXYZ[0].id, xyzLabel);
          continue;
        }
        sameXYZ.forEach((shape, index) => {
          labels.set(shape.id, `${xyzLabel} #${index + 1}`);
        });
      }
    }
  }

  return labels;
}
