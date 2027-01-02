"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { t, tPlural } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import {
  otherPlatesHiddenToggled,
  packBackOntoPlates, packOntoPlates,
  packedOnItsOwn,
  plateCenterX,
  plateCenterZ,
  plateCount,
  plateHiddenToggled,
  plateName,
  plateOfShape,
  platesMoved,
  platesRemoved,
  platesRenamed,
  platesWithAdded,
  platesPerRow,
  shapeMovedBy,
  shapesMovedToPlate,
} from "@/lib/buildPlates";
import { normalizePlateNames, MAX_BUILD_PLATES } from "@/lib/buildPlateNames";
import { placementWorkplaneIsBase, type PlacementPoint, type PlacementWorkplane } from "@/lib/placementWorkplane";
import type { BedOverhang } from "@/lib/printBed";
import { isNonSolidShape } from "@/lib/workplaneShapes";
import type { GridSize, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";
import type { PlateBarPlate } from "@/components/workplane/PlateBar";
import { historyPlateChange, type HistoryPlateChange } from "@/lib/editorHistory";

/** "Plate 2", or "Plate 2: Lid" for a plate with a name of its own. */
export function plateDisplayLabel(workspace: Pick<WorkplaneWorkspaceSettings, "width" | "depth" | "plates">, index: number) {
  const name = plateName(workspace, index);
  return name ? t("plates.named", { number: index + 1, name }) : t("plates.plate", { number: index + 1 });
}

/**
 * The editor's side of the build plates (Discussion #456): which plate is active, the bar's chips and what
 * its buttons do. The plates are names kept in the design's workplane settings; moving bodies between them
 * is an ordinary change of the scene and goes into the history.
 */
export function useBuildPlates({
  workspace,
  workspaceRef,
  snapGridRef,
  shapes,
  shapesRef,
  selectedIdsRef,
  selectedCount,
  overhangs,
  roundPlate,
  commitShapes,
  updateWorkspace,
  setNotice,
  historyPlatesRef,
  platesWrittenOutsideHistory,
}: {
  workspace: WorkplaneWorkspaceSettings;
  workspaceRef: MutableRefObject<WorkplaneWorkspaceSettings>;
  snapGridRef: MutableRefObject<GridSize>;
  shapes: readonly WorkplaneShape[];
  shapesRef: MutableRefObject<WorkplaneShape[]>;
  selectedIdsRef: MutableRefObject<string[]>;
  selectedCount: number;
  overhangs: readonly BedOverhang[];
  roundPlate: boolean;
  /**
   * `plateChange`: what the step did to the plates, so Undo puts them back with the bodies (Antigravity round 24).
   * Returns false when the step was refused (History view, a shape lock): the plates are then left as they were.
   */
  commitShapes: (next: WorkplaneShape[], selection?: string | string[] | null, message?: string, plateChange?: HistoryPlateChange) => boolean | void;
  updateWorkspace: (settings: { workspace: WorkplaneWorkspaceSettings; snap: GridSize }) => void;
  setNotice: (message: string, warn?: boolean) => void;
  /** Set by Undo and Redo when they put other plates back: a plate the view looked at that went away takes the view along (#2849). */
  historyPlatesRef?: MutableRefObject<boolean>;
  /**
   * A plate added or renamed, which is no step of its own: the history keeps the plates as now written, so Redo does not
   * put back older ones (#2849).
   */
  platesWrittenOutsideHistory?: (plates: string[] | undefined) => void;
}) {
  const count = plateCount(workspace);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const [wanted, setWanted] = useState(false);
  const [hidden, setHidden] = useState(false);
  /** What the export window writes while the design has several plates: all of them, one file per plate, or one plate. */
  const [exportPlate, setExportPlate] = useState<"all" | "each" | number>("all");
  useEffect(() => {
    if (typeof exportPlate === "number" && exportPlate >= count) setExportPlate("all");
  }, [count, exportPlate]);
  const barOpen = !hidden && (count > 1 || wanted);

  const language = useLanguage();
  const plates: PlateBarPlate[] = useMemo(() => {
    const bodies = Array.from({ length: count }, () => 0);
    const hiddenBodies = Array.from({ length: count }, () => 0);
    const outside = Array.from({ length: count }, () => 0);
    for (const shape of shapes) {
      const plate = plateOfShape(workspace, shape);
      bodies[plate] += 1;
      if (shape.hidden) hiddenBodies[plate] += 1;
    }
    for (const overhang of overhangs) outside[plateOfShape(workspace, overhang.shape)] += 1;
    return Array.from({ length: count }, (_, index) => ({
      label: plateDisplayLabel(workspace, index),
      name: plateName(workspace, index),
      bodies: bodies[index],
      overhangs: outside[index],
      hidden: bodies[index] > 0 && hiddenBodies[index] === bodies[index],
    }));
    // The labels are in the language of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, language, overhangs, shapes, workspace]);

  const writePlates = useCallback((names: string[] | undefined) => {
    updateWorkspace({ workspace: { ...workspaceRef.current, plates: normalizePlateNames(names) }, snap: snapGridRef.current });
  }, [snapGridRef, updateWorkspace, workspaceRef]);

  const frame = useCallback((from: number, to = from) => {
    // The view is rebuilt with the new plates first, then looks at them.
    window.setTimeout(() => window.layerlingFramePlates?.(from, to), 0);
  }, []);

  // A plate removed under the active one: the last remaining one is active.
  useEffect(() => {
    const fromHistory = historyPlatesRef?.current ?? false;
    if (historyPlatesRef) historyPlatesRef.current = false;
    if (active >= count) {
      activeRef.current = count - 1;
      setActive(count - 1);
      // Undo or Redo took the plate away: the view goes to the one active now (Antigravity, #2849). Not when another
      // design opens with fewer plates: it keeps the view it was saved with.
      if (fromHistory) frame(count - 1);
    }
  }, [active, count, frame, historyPlatesRef]);

  const select = useCallback((index: number) => {
    activeRef.current = index;
    setActive(index);
    frame(index);
  }, [frame]);

  const add = useCallback(() => {
    const names = platesWithAdded(workspaceRef.current);
    if (!names) {
      setNotice(t("plates.full", { max: MAX_BUILD_PLATES }), true);
      return null;
    }
    writePlates(names);
    platesWrittenOutsideHistory?.(normalizePlateNames(names));
    const index = names.length - 1;
    activeRef.current = index;
    setActive(index);
    setWanted(true);
    setHidden(false);
    frame(index);
    setNotice(t("status.plateAdded", { plate: plateDisplayLabel({ ...workspaceRef.current, plates: names }, index) }));
    return index;
  }, [frame, platesWrittenOutsideHistory, setNotice, workspaceRef, writePlates]);

  const rename = useCallback((index: number, name: string) => {
    const names = platesRenamed(workspaceRef.current, index, name);
    writePlates(names);
    platesWrittenOutsideHistory?.(normalizePlateNames(names));
  }, [platesWrittenOutsideHistory, workspaceRef, writePlates]);

  const move = useCallback((index: number, to: number) => {
    // Named before the plates are written: afterwards another plate stands at `index`.
    const label = plateDisplayLabel(workspaceRef.current, index);
    const platesBefore = workspaceRef.current.plates;
    const result = platesMoved(workspaceRef.current, shapesRef.current, index, to);
    // The bodies first: a refused step (History view, a shape lock) left the plates moved under bodies that were not
    // (Antigravity round 32). The plates are only names, so writing them after the bodies changes nothing else.
    if (commitShapes(result.shapes, selectedIdsRef.current, t("status.plateMoved", { plate: label, number: to + 1 }), historyPlateChange(platesBefore, normalizePlateNames(result.plates))) === false) return;
    writePlates(result.plates);
    activeRef.current = to;
    setActive(to);
    frame(to);
  }, [commitShapes, frame, selectedIdsRef, shapesRef, workspaceRef, writePlates]);

  const remove = useCallback((index: number) => {
    const before = workspaceRef.current;
    if (plateCount(before) <= 1 || index < 0 || index >= plateCount(before)) return;
    const label = plateDisplayLabel(before, index);
    const onIt = shapesRef.current.filter((shape) => plateOfShape(before, shape) === index).length;
    const result = platesRemoved(before, shapesRef.current, index, "move");
    if (commitShapes(result.shapes, selectedIdsRef.current, onIt > 0
      ? t("status.plateRemovedMoved", { plate: label, count: onIt, target: plateDisplayLabel({ ...before, plates: result.plates }, 0) })
      : t("status.plateRemoved", { plate: label }), historyPlateChange(before.plates, normalizePlateNames(result.plates))) === false) return;
    writePlates(result.plates);
    // The active plate stays the one it was; removing a plate before it moves it one place on (Antigravity, #2849).
    const current = activeRef.current;
    const next = current > index ? current - 1 : Math.max(0, Math.min(current, plateCount({ ...before, plates: result.plates }) - 1));
    activeRef.current = next;
    setActive(next);
    // The view goes along when the plate it looked at was removed or moved: it still looked at where that stood (#2849).
    if (current >= index) frame(next);
  }, [commitShapes, frame, selectedIdsRef, shapesRef, workspaceRef, writePlates]);

  /** Hides or shows every shape on `index` (defaults to active plate) in one undo step (Discussion #3339). */
  const setPlateHidden = useCallback((index: number, forceHidden?: boolean) => {
    const workspaceNow = workspaceRef.current;
    const result = plateHiddenToggled(workspaceNow, shapesRef.current, selectedIdsRef.current, index, forceHidden);
    if (result.empty) {
      setNotice(t("plates.hideEmpty"));
      return result;
    }
    if (result.changed === 0) return result;
    const label = plateDisplayLabel(workspaceNow, index);
    const message = t(result.hidden ? "status.plateHidden" : "status.plateShown", { plate: label });
    if (commitShapes(result.shapes, result.selectedIds, message) === false) return { ...result, changed: 0 };
    return result;
  }, [commitShapes, selectedIdsRef, setNotice, shapesRef, workspaceRef]);

  const togglePlateHidden = useCallback((index?: number) => {
    const target = index ?? Math.min(activeRef.current, plateCount(workspaceRef.current) - 1);
    return setPlateHidden(target);
  }, [setPlateHidden, workspaceRef]);

  /** Shift+click on the plate eye (Discussion #3339): hides all other plates, or brings them back when already hidden. */
  const toggleOtherPlatesHidden = useCallback((index?: number, forceHide = false) => {
    const workspaceNow = workspaceRef.current;
    const target = index ?? Math.min(activeRef.current, plateCount(workspaceNow) - 1);
    const result = otherPlatesHiddenToggled(workspaceNow, shapesRef.current, selectedIdsRef.current, target, forceHide);
    if (result.noOthers) {
      setNotice(t("plates.noOtherBodies"));
      return result;
    }
    if (result.changed === 0) return result;
    const label = plateDisplayLabel(workspaceNow, target);
    const message = t(result.hidden ? "status.otherPlatesHidden" : "status.otherPlatesShown", { plate: label });
    if (commitShapes(result.shapes, result.selectedIds, message) === false) return { ...result, changed: 0 };
    return result;
  }, [commitShapes, selectedIdsRef, setNotice, shapesRef, workspaceRef]);

  /** The view was centred on plate `index` (a double click on it): it becomes the active one, the view stays (#2849). */
  const follow = useCallback((index: number) => {
    if (index === activeRef.current || index < 0 || index >= plateCount(workspaceRef.current)) return;
    activeRef.current = index;
    setActive(index);
  }, [workspaceRef]);

  /** The selection onto plate `target`, at the same spot on it; -1 puts it on a new plate. */
  const moveSelectionToPlate = useCallback((target: number, only?: readonly string[]): number | null => {
    const ids = new Set(only ?? selectedIdsRef.current);
    if (!ids.size) return null;
    let workspaceNow = workspaceRef.current;
    const platesBefore = workspaceNow.plates;
    let index = target;
    let added: string[] | null = null;
    if (target < 0) {
      added = platesWithAdded(workspaceNow);
      if (!added) {
        setNotice(t("plates.full", { max: MAX_BUILD_PLATES }), true);
        return null;
      }
      workspaceNow = { ...workspaceNow, plates: added };
      index = added.length - 1;
    }
    const next = shapesMovedToPlate(workspaceNow, shapesRef.current, ids, index);
    // The new plate is written only once the bodies went onto it (a refused step left an empty plate behind).
    if (commitShapes(next, [...ids], t("status.movedToPlate", { count: ids.size, plate: plateDisplayLabel(workspaceNow, index) }), historyPlateChange(platesBefore, added ? normalizePlateNames(added) : platesBefore)) === false) return null;
    if (added) {
      writePlates(added);
      setWanted(true);
      setHidden(false);
    }
    activeRef.current = index;
    setActive(index);
    frame(index);
    return index;
  }, [commitShapes, frame, selectedIdsRef, setNotice, shapesRef, workspaceRef, writePlates]);

  /**
   * "Arrange on plates": the selection, or every body, row by row onto the plates, adding plates as needed.
   * Arranging a selection starts on the plate the selected bodies share, or the active plate when they span
   * several plates, so work on plate 2 stays on plate 2 instead of jumping back to plate 1.
   */
  const arrange = useCallback((only?: readonly string[], options: { back?: boolean } = {}) => {
    const workspaceNow = workspaceRef.current;
    const selection = only ? [...only] : selectedIdsRef.current;
    const ids = new Set(selection.length ? selection : shapesRef.current.map((shape) => shape.id));
    // Only solid, unlocked, visible bodies are packed: notes, rulers, locked or hidden bodies and loose holes are not counted as moved.
    const packableShapes = shapesRef.current.filter((shape) => ids.has(shape.id) && packedOnItsOwn(shape));
    const packable = packableShapes.length;
    let startPlate = 0;
    if (selection.length > 0 && packable > 0) {
      const selectionPlates = new Set(packableShapes.map((shape) => plateOfShape(workspaceNow, shape)));
      startPlate = selectionPlates.size === 1
        ? [...selectionPlates][0]
        : Math.min(activeRef.current, plateCount(workspaceNow) - 1);
    }
    const onto = startPlate > 0
      ? Array.from({ length: MAX_BUILD_PLATES - startPlate }, (_, index) => startPlate + index)
      : undefined;
    // `back`: the overhang warning's button, each body to its own plate.
    const packed = options.back
      ? packBackOntoPlates(workspaceNow, shapesRef.current, ids, { round: roundPlate })
      : packOntoPlates(workspaceNow, shapesRef.current, ids, { round: roundPlate, onto });
    const moved = packable - packed.leftOver.length;
    // Left over for want of room on the plates from `startPlate` on, not for being larger than a plate.
    const noRoom = packed.noRoom.length;
    const tooLarge = packed.leftOver.length - noRoom;
    if (moved <= 0) {
      const onlyLocked = packable === 0 && shapesRef.current.some((shape) => ids.has(shape.id) && !isNonSolidShape(shape) && shape.locked);
      setNotice(t(onlyLocked ? "status.objectLocked" : noRoom > 0 ? "status.platesArrangeNoRoom" : "status.platesArrangeNothing"), true);
      return { arranged: 0, plates: plateCount(workspaceNow), leftOver: packed.leftOver };
    }
    const names = Array.from({ length: packed.plateCount }, (_, index) => plateName(workspaceNow, index));
    const platesChange = packed.plateCount !== plateCount(workspaceNow);
    const afterWorkspace = { ...workspaceNow, plates: names };
    const leftOverSet = new Set(packed.leftOver);
    const movedPlates = [...new Set(packed.shapes
      .filter((shape) => ids.has(shape.id) && packedOnItsOwn(shape) && !leftOverSet.has(shape.id))
      .map((shape) => plateOfShape(afterWorkspace, shape)))].sort((a, b) => a - b);
    const leftOver = (tooLarge > 0 ? ` ${t("status.platesArrangedLeftOver", { count: tooLarge })}` : "")
      + (noRoom > 0 ? ` ${t("status.platesArrangedNoRoom", { count: noRoom })}` : "");
    // A selection names the plates it went onto: "on Plate 2", not the design's plate count.
    const arranged = selection.length > 0 && movedPlates.length === 1
      ? tPlural(moved, "status.platesArrangedOnPlateOne", "status.platesArrangedOnPlate", { plate: plateDisplayLabel(afterWorkspace, movedPlates[0]) })
      : t("status.platesArranged", { count: moved, plates: selection.length > 0 ? movedPlates.length : packed.plateCount });
    // Plates written after the bodies, and only when the step was taken (Antigravity round 32).
    if (commitShapes(packed.shapes, selection, arranged + leftOver, historyPlateChange(workspaceNow.plates, platesChange ? normalizePlateNames(names) : workspaceNow.plates)) === false) {
      return { arranged: 0, plates: plateCount(workspaceNow), leftOver: packed.leftOver };
    }
    if (platesChange) writePlates(names);
    // The overhang warning's button leaves the plate bar as it is, unless plates had to be added.
    if (!options.back || platesChange) {
      setWanted(true);
      setHidden(false);
    }
    if (selection.length > 0 && movedPlates.length > 0) {
      frame(movedPlates[0], movedPlates[movedPlates.length - 1]);
    } else {
      frame(0, packed.plateCount - 1);
    }
    return { arranged: moved, plates: packed.plateCount, leftOver: packed.leftOver };
  }, [commitShapes, frame, roundPlate, selectedIdsRef, setNotice, shapesRef, workspaceRef, writePlates]);

  /**
   * Before an action lays bodies out on plates of their own (Split to fit the printer, Discussion #2242): the plates'
   * names written when there are new ones, and the bar opened on all of them.
   */
  const showPlates = useCallback((names: string[]) => {
    if (names.length !== plateCount(workspaceRef.current)) writePlates(names);
    setWanted(true);
    setHidden(false);
    frame(0, names.length - 1);
  }, [frame, workspaceRef, writePlates]);

  /** How many plates stand in a row, 0 for all of them (Discussion #2073); the bodies move with their plates. */
  const setPerRow = useCallback((perRow: number) => {
    const wantedPerRow = perRow > 0 && perRow < MAX_BUILD_PLATES ? Math.round(perRow) : undefined;
    updateWorkspace({ workspace: { ...workspaceRef.current, platesPerRow: wantedPerRow }, snap: snapGridRef.current });
    setWanted(true);
    setHidden(false);
    frame(0, plateCount(workspaceRef.current) - 1);
  }, [frame, snapGridRef, updateWorkspace, workspaceRef]);

  const toggleBar = useCallback(() => {
    if (barOpen) {
      setHidden(true);
      setWanted(false);
    } else {
      setHidden(false);
      setWanted(true);
    }
  }, [barOpen]);

  /** Where a shape put in without a spot lands: the middle of the active plate, when the workplane is the plate. */
  const newShapeOrigin = useCallback((workplane: PlacementWorkplane): PlacementPoint => {
    if (!placementWorkplaneIsBase(workplane)) return workplane.origin;
    const index = Math.min(activeRef.current, plateCount(workspaceRef.current) - 1);
    return index > 0 ? { ...workplane.origin, x: workplane.origin.x + plateCenterX(workspaceRef.current, index), z: workplane.origin.z + plateCenterZ(workspaceRef.current, index) } : workplane.origin;
  }, [workspaceRef]);
  /**
   * Bodies that come in around the first plate's middle - an imported file - moved along by as much as the active
   * plate's middle lies further on, so they land on the plate you are on, as a new shape does (#1514).
   */
  const ontoActivePlate = useCallback((bodies: WorkplaneShape[]): WorkplaneShape[] => {
    const index = Math.min(activeRef.current, plateCount(workspaceRef.current) - 1);
    if (index <= 0) return bodies;
    const dx = plateCenterX(workspaceRef.current, index);
    const dz = plateCenterZ(workspaceRef.current, index);
    return bodies.map((shape) => shapeMovedBy(shape, dx, dz));
  }, [workspaceRef]);

  return {
    count,
    exportPlate: count > 1 ? exportPlate : "all" as const,
    setExportPlate,
    active,
    plates,
    barOpen,
    selectedCount,
    select,
    follow,
    add,
    rename,
    move,
    remove,
    setPlateHidden,
    togglePlateHidden,
    toggleOtherPlatesHidden,
    moveSelectionToPlate,
    arrange,
    showPlates,
    /** The plates in a row, 0 while all of them stand in one. */
    perRow: platesPerRow(workspace) < count ? platesPerRow(workspace) : 0,
    setPerRow,
    toggleBar,
    closeBar: () => {
      setHidden(true);
      setWanted(false);
    },
    showAll: () => frame(0, count - 1),
    newShapeOrigin,
    ontoActivePlate,
  };
}
