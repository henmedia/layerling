import { useCallback, useEffect, useMemo, useState } from "react";
import { formatHistoryStateTime } from "@/components/workplane/historyViewNames";
import { historyStateAt, type EditorHistoryEntry, type ResolvedHistoryState } from "@/lib/editorHistory";
import { broughtBackShapes, historyStateClockLabel, historyViewLevels } from "@/lib/historyRestore";
import { numberLocale, t, tPlural, type Language } from "@/lib/i18n";
import { displayShapeName, withNewName } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

type BringBackOptions = {
  /** The history as it stands now. */
  entries: () => EditorHistoryEntry[];
  /** Closes the History view, which blocks every edit while it is open. */
  closeView: () => void;
  /** Adds the copies to the design as one step, selected, with this message. */
  commit: (copies: WorkplaneShape[], message: string) => void;
  language: Language;
};

/**
 * What the History view has picked and opened, apart from the design: the
 * objects picked to bring back, and the groups opened to reach parts inside
 * them. Opening only lays the parts out to look at - nothing in the design or
 * the history changes. Moving to another state keeps what that state still
 * holds; closing the view forgets it all.
 */
export function useHistoryViewPicking(view: ResolvedHistoryState | null, { entries, closeView, commit, language }: BringBackOptions) {
  // `picked` is what the shown state holds of the picks; `watched` is what the list of steps follows (Discussion #2349):
  // the same picks, kept when a state does not hold an object (a step that deleted it, a state before it was made), so
  // the list does not forget it. Only a click on empty space, another pick or closing the view empties it. Both live in
  // one state, so a Shift-click adds or takes away the same object in both.
  const [selection, setSelection] = useState<{ picked: string[]; watched: string[] }>({ picked: [], watched: [] });
  const { picked, watched } = selection;
  const setPicked = useCallback((next: string[] | ((current: string[]) => string[])) => {
    setSelection((current) => {
      const picks = typeof next === "function" ? next(current.picked) : next;
      return picks === current.picked ? current : { ...current, picked: picks };
    });
  }, []);
  const setPickedAndWatched = useCallback((ids: string[]) => setSelection({ picked: ids, watched: ids }), []);
  const [levelIds, setLevelIds] = useState<string[]>([]);

  const levels = useMemo(() => (view ? historyViewLevels(view.shapes, levelIds) : null), [levelIds, view]);
  const shapes = levels?.shapes ?? null;

  useEffect(() => {
    if (!levels) {
      setSelection((current) => (current.picked.length || current.watched.length ? { picked: [], watched: [] } : current));
      setLevelIds((current) => (current.length ? [] : current));
      return;
    }
    // A state without one of the open groups ends the opening there.
    setLevelIds((current) => (levels.open.length < current.length ? current.slice(0, levels.open.length) : current));
    setPicked((current) => {
      const kept = current.filter((id) => levels.shapes.some((shape) => shape.id === id));
      return kept.length === current.length ? current : kept;
    });
  }, [levels]);

  const onPick = useCallback((id: string | null, toggle: boolean) => {
    setSelection((current) => {
      if (!id) return toggle ? current : { picked: [], watched: [] };
      if (!toggle) return { picked: [id], watched: [id] };
      if (current.picked.includes(id)) {
        return { picked: current.picked.filter((entry) => entry !== id), watched: current.watched.filter((entry) => entry !== id) };
      }
      return { picked: [...current.picked, id], watched: current.watched.includes(id) ? current.watched : [...current.watched, id] };
    });
  }, []);

  const pickOnly = useMemo(() => (view ? { ids: picked, onPick } : null), [onPick, picked, view]);

  /** The picked object, when it is exactly one group: what Edit group opens. */
  const pickedGroup = useMemo(() => {
    if (picked.length !== 1 || !shapes) return null;
    const shape = shapes.find((candidate) => candidate.id === picked[0]);
    return shape?.groupedShapes?.length ? shape : null;
  }, [picked, shapes]);

  /** Opens the picked group, its parts picked - as Edit group selects them in the design. */
  const openPickedGroup = useCallback(() => {
    if (!pickedGroup) return false;
    setLevelIds((current) => [...current, pickedGroup.id]);
    setPickedAndWatched(pickedGroup.groupedShapes?.map((part) => part.id) ?? []);
    return true;
  }, [pickedGroup]);

  /** Closes the innermost open group, the group itself picked. */
  const backOut = useCallback(() => {
    const innermost = levels?.open.at(-1);
    if (!innermost) return;
    setLevelIds((current) => current.slice(0, -1));
    setPickedAndWatched([innermost.id]);
  }, [levels]);

  /**
   * Adds copies of objects from a state of the history to the design, as they
   * were then and where they were then, as one step that Undo takes back. Each
   * is named after the time of the state, to tell it from the version the
   * design has now. Ids may be of parts at any depth inside groups.
   */
  const bringBack = useCallback((index: number, ids: readonly string[]) => {
    const state = historyStateAt(entries(), index);
    if (!state) return [];
    const originals = broughtBackShapes(state.shapes, ids);
    if (originals.length === 0) return [];
    const clock = historyStateClockLabel(state.entry.at, numberLocale(language));
    const copies = originals.map((copy) => (
      clock ? withNewName(copy, t("historyView.copyName", { name: displayShapeName(copy), time: clock })) : copy
    ));
    const time = formatHistoryStateTime(state.entry.at, numberLocale(language));
    const values = { name: displayShapeName(originals[0]), count: copies.length, time: time ?? "", index: state.index + 1 };
    closeView();
    commit(copies, time
      ? tPlural(copies.length, "status.broughtBackOne", "status.broughtBackMany", values)
      : tPlural(copies.length, "status.broughtBackOneNoTime", "status.broughtBackManyNoTime", values));
    return copies;
  }, [closeView, commit, entries, language]);

  return { shapes, open: levels?.open ?? [], picked, watched, pickOnly, pickedGroup, openPickedGroup, backOut, bringBack };
}
