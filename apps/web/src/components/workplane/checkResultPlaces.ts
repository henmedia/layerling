import type { ClearanceMark } from "@/components/workplane/ClearanceMarkOverlay";
import type { PrintCheckLine } from "@/components/workplane/PrintCheckPanel";
import { clearancePairKey, type ClearanceBox, type ClearanceResult, type ClearanceVec3 } from "@/lib/clearanceCheck";
import { formatEstimateNumber } from "@/lib/editorBooleans";
import { t } from "@/lib/i18n";
import { lengthDisplayUnit, millimetersToDisplay } from "@/lib/measurementUnits";
import { printCheckFloating, printCheckSmallContacts, printCheckTopLevelId, type PrintCheckResult } from "@/lib/printCheck";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * What the editor and the findings' texts take from the results of the clearance check and the print check: kept
 * apart from ClearancePanel.tsx and PrintCheckPanel.tsx, which load when their panel is opened (Antigravity round 22).
 */

/** A length of the result in the unit of the work area: hundredths of a millimetre, thousandths of an inch, more when tiny so a real gap never reads as 0. */
export function formatClearanceLength(mm: number, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">) {
  const unit = lengthDisplayUnit(workspace);
  const shown = millimetersToDisplay(mm, workspace);
  const baseDigits = unit.millimetersPerUnit >= 100 ? 5 : unit.label === "mm" ? 2 : 3;
  const abs = Math.abs(shown);
  const digits = Math.abs(mm) >= 0.0005 && abs < 0.5 * 10 ** -baseDigits ? Math.min(7, Math.ceil(-Math.log10(abs))) : baseDigits;
  return `${formatEstimateNumber(shown, digits)} ${unit.label}`;
}

const middle = (a: ClearanceVec3, b: ClearanceVec3): ClearanceVec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

const boxAround = (a: ClearanceVec3, b: ClearanceVec3): ClearanceBox => ({
  min: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])],
  max: [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])],
});

/** Where a row of the result lies, for the view: the gap's two points, or the middle of an overlap or of a touch. */
export function clearanceMarkFor(result: ClearanceResult, key: string, workspace: Pick<WorkplaneWorkspaceSettings, "units" | "scale">, request: number): ClearanceMark | null {
  const same = (entry: { a: string; b: string }) => clearancePairKey(entry.a, entry.b) === key;
  const lid = result.lids.find((entry) => entry.key === key);
  if (lid?.overlap) {
    return { kind: "overlap", a: lid.overlap.center, b: lid.overlap.center, box: lid.overlap.box, request, label: `${formatEstimateNumber(lid.overlap.volumeMm3, lid.overlap.volumeMm3 < 10 ? 2 : 1)} mm³` };
  }
  if (lid?.pointLid && lid.pointBody && lid.gapMm !== null) {
    return { kind: lid.tight ? "tight" : "fine", a: lid.pointLid, b: lid.pointBody, box: boxAround(lid.pointLid, lid.pointBody), request, label: formatClearanceLength(lid.gapMm, workspace) };
  }
  const overlap = result.overlaps.find(same);
  if (overlap) {
    return { kind: "overlap", a: overlap.center, b: overlap.center, box: overlap.box, request, label: `${formatEstimateNumber(overlap.volumeMm3, overlap.volumeMm3 < 10 ? 2 : 1)} mm³` };
  }
  const touch = result.touching.find(same);
  if (touch) {
    // Without a point of contact (the two share a sliver too thin to count) the middle of where their boxes meet.
    const a = result.parts.find((part) => part.key === touch.a)?.box;
    const b = result.parts.find((part) => part.key === touch.b)?.box;
    const point = touch.point ?? (a && b ? middle(
      [Math.max(a.min[0], b.min[0]), Math.max(a.min[1], b.min[1]), Math.max(a.min[2], b.min[2])],
      [Math.min(a.max[0], b.max[0]), Math.min(a.max[1], b.max[1]), Math.min(a.max[2], b.max[2])],
    ) : null);
    return point ? { kind: "touching", a: point, b: point, box: boxAround(point, point), request, label: t("clearance.kind.touching") } : null;
  }
  const tight = result.tight.find(same);
  const gap = tight ?? result.fine.find(same);
  if (!gap) return null;
  return { kind: tight ? "tight" : "fine", a: gap.pointA, b: gap.pointB, box: boxAround(gap.pointA, gap.pointB), request, label: formatClearanceLength(gap.gapMm, workspace) };
}

/** The objects a row of the result names: marked in the view while the row is shown. */
export function clearanceRowIds(result: ClearanceResult, key: string): string[] {
  const lid = result.lids.find((entry) => entry.key === key);
  if (lid) return [lid.lid, lid.body];
  const ids = result.parts.filter((part) => key.split("\u0000").includes(part.key)).map((part) => part.id);
  return [...new Set(ids)];
}

/** An area as the panel writes it: mm² up to 100 (with extra places below 0.005 so a real area never reads as 0.00), cm² above. */
export function formatPrintCheckArea(mm2: number) {
  if (mm2 < 100) {
    const digits = mm2 >= 0.5e-6 && mm2 < 0.005 ? Math.min(6, Math.ceil(-Math.log10(mm2))) : mm2 < 10 ? 2 : 1;
    return `${formatEstimateNumber(mm2, digits)} mm²`;
  }
  return `${formatEstimateNumber(mm2 / 100, mm2 < 1000 ? 2 : 1)} cm²`;
}

/**
 * The parts Show selects for a line: those in the air, those on too little of the plate, the open meshes. The thin
 * walls are painted instead, and the overhangs hatched; their objects stay as they are selected.
 */
export function printCheckLineIds(result: PrintCheckResult, line: PrintCheckLine): string[] {
  const ids = line === "floating"
    ? printCheckFloating(result).flatMap((piece) => piece.ids)
    : line === "contact"
      ? printCheckSmallContacts(result).flatMap((piece) => piece.ids)
      : line === "openMesh"
        ? result.openMeshes.map((mesh) => mesh.id)
        : [];
  return [...new Set(ids)];
}

/** What the camera frames for a line: the boxes of what it found, together; null for the overhangs and an ok line. */
export function printCheckLineFocus(result: PrintCheckResult, line: PrintCheckLine): ClearanceBox | null {
  const boxes = line === "thin"
    ? (result.thinWalls?.places ?? []).map((place) => place.box)
    : line === "floating"
      ? printCheckFloating(result).map((piece) => piece.box)
      : line === "contact"
        ? printCheckSmallContacts(result).map((piece) => piece.box)
        : line === "openMesh"
          ? result.openMeshes.map((mesh) => mesh.box)
          : [];
  if (!boxes.length) return null;
  return {
    min: [0, 1, 2].map((axis) => Math.min(...boxes.map((box) => box.min[axis]))) as ClearanceBox["min"],
    max: [0, 1, 2].map((axis) => Math.max(...boxes.map((box) => box.max[axis]))) as ClearanceBox["max"],
  };
}

/** The objects of the design that Show selects for a line, a bundle's part by its bundle. */
function printCheckLineObjects(result: PrintCheckResult, line: PrintCheckLine, shapes: readonly WorkplaneShape[]): string[] {
  return [...new Set(printCheckLineIds(result, line).map((id) => printCheckTopLevelId(shapes, id)).filter((id): id is string => Boolean(id)))];
}

/** What decides which findings of a print check are in the view. */
export type PrintCheckShownState = {
  result: PrintCheckResult;
  /** The lines put in the view: the thin walls when the check opens, any other by its Show. */
  put: readonly PrintCheckLine[];
  /** The design changed since the result was found: the thin walls are not painted on bodies that are no longer so. */
  stale: boolean;
  /** "Show overhangs" is on, switched on here or anywhere else. */
  overhangsShown: boolean;
  selectedIds: readonly string[];
  shapes: readonly WorkplaneShape[];
};

/**
 * The lines whose finding is in the view now, each with Hide in place of Show: the thin walls while they are painted, the
 * overhangs while they are hatched, and the parts of the other lines for as long as they are all still selected. Whoever
 * clicks into the empty view has put those away as well, and their line offers Show again.
 */
export function printCheckShownLines({ result, put, stale, overhangsShown, selectedIds, shapes }: PrintCheckShownState): PrintCheckLine[] {
  const lines: PrintCheckLine[] = put.filter((line) => {
    if (line === "thin") return !stale && Boolean(result.thinWalls?.places.length);
    const objects = printCheckLineObjects(result, line, shapes);
    return objects.length > 0 && objects.every((id) => selectedIds.includes(id));
  });
  return overhangsShown ? [...lines, "overhang"] : lines;
}

/**
 * The lines still put in the view, without those whose parts were let go by hand: selected again later for another
 * reason, they are not shown again by themselves. The thin walls stay put while a changed design keeps them from being
 * painted, so they are back once it is checked again. The same list when nothing changes.
 */
export function printCheckLinesKept(put: readonly PrintCheckLine[], shown: readonly PrintCheckLine[]): readonly PrintCheckLine[] {
  const kept = put.filter((line) => line === "thin" || shown.includes(line));
  return kept.length === put.length ? put : kept;
}

/**
 * Puts one line's finding in the view or takes it out again, and leaves the other lines as they are, so that any of them
 * can be looked at alone or together (Discussion #3226). Shown, its parts are selected with those of the other lines
 * shown, and the camera goes there; hidden, its parts are let go, except those another shown line still holds. The
 * selection is null when the line has none to change. The overhangs are switched by "Show overhangs", not here.
 */
export function printCheckLineSwitched(state: PrintCheckShownState, line: PrintCheckLine, show: boolean) {
  const { result, put, selectedIds, shapes } = state;
  const others = put.filter((other) => other !== line);
  const objects = printCheckLineObjects(result, line, shapes);
  const held = printCheckShownLines({ ...state, put: others }).flatMap((other) => printCheckLineObjects(result, other, shapes));
  return {
    put: show && line !== "overhang" ? [...others, line] : others,
    selectedIds: !objects.length ? null : show ? [...new Set([...held, ...objects])] : selectedIds.filter((id) => !objects.includes(id) || held.includes(id)),
    focus: show ? printCheckLineFocus(result, line) : null,
  };
}
