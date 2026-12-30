"use client";

import { readViewHabits, VIEW_HABITS_CHANGED_EVENT, VIEW_HABITS_STORAGE_KEY, viewHabitPatch } from "@/lib/viewHabits";
import { useEffect, useRef, useState } from "react";
import { PenHoverTips } from "@/components/PenHoverTips";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { setAppTheme } from "@/lib/appTheme";
import { readStartView, START_VIEW_CHANGED_EVENT, START_VIEW_STORAGE_KEY, writeStartView } from "@/lib/designView";
import {
  EDITOR_VIEW_PREFERENCE_EVENT,
  MOVE_DIMENSIONS_ENABLED_STORAGE_KEY,
  ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY,
  START_IN_PERSPECTIVE_STORAGE_KEY,
  readMoveDimensionsEnabled,
  readOriginDimensionsEnabled,
  readStartInPerspective,
  writeEditorViewPreference,
} from "@/lib/editorViewPreferences";
import { useAppTheme } from "@/lib/useAppTheme";
import { lengthDisplayUnit, setLengthUnit } from "@/lib/measurementUnits";
import { installWheelForNumberFields } from "@/lib/wheelAnyField";
import { setWheelSettings } from "@/lib/wheelValueStep";
import { WORKSPACE_DEFAULT_PULLED_EVENT } from "@/lib/serverWorkspaceDefault";
import { DEFAULT_SNAP_GRID, normalizeSnapGrid, normalizeWorkspaceSettings, readWorkspaceDefault, saveWorkspaceDefault, WORKSPACE_DEFAULT_SAVED_EVENT, WORKSPACE_DEFAULT_STORAGE_KEY } from "@/lib/workplaneSettings";
import type { GridSize, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * The settings window from the start page (Discussion #2450): without a design open, what it changes is this
 * browser's default for new designs, saved at once, beside the settings that are the browser's anyway (backups, the
 * ribbon, the theme). Before, the window opened only in a design, and someone who wanted the backup
 * settings had to make an empty design to reach them.
 */
export function StartPageSettings({ onClose }: { onClose: () => void }) {
  const [initial] = useState(() => readWorkspaceDefault());
  const [workspace, setWorkspace] = useState<WorkplaneWorkspaceSettings>(() => initial?.workspace ?? normalizeWorkspaceSettings(undefined));
  const [snap, setSnap] = useState<GridSize>(() => initial?.snap ?? DEFAULT_SNAP_GRID);
  // The latest of both, as units and an imported file change them one after the other in the same click: each save
  // takes the other from here, not from the render before, which would put the old workspace back.
  const latest = useRef({ workspace, snap });
  const savingOwnDefault = useRef(false);
  const saveOwnDefault = (nextWorkspace: WorkplaneWorkspaceSettings, nextSnap: GridSize) => {
    savingOwnDefault.current = true;
    try {
      saveWorkspaceDefault(nextWorkspace, nextSnap);
    } finally {
      savingOwnDefault.current = false;
    }
  };
  const themePreference = useAppTheme();
  const [moveDimensionsEnabled, setMoveDimensionsEnabled] = useState(readMoveDimensionsEnabled);
  const [originDimensionsEnabled, setOriginDimensionsEnabled] = useState(readOriginDimensionsEnabled);
  const [startInPerspective, setStartInPerspective] = useState(readStartInPerspective);
  const [hasStartView, setHasStartView] = useState(() => readStartView() !== null);
  useEffect(() => {
    setLengthUnit(workspace);
    setWheelSettings({
      fieldStep: workspace.wheelFieldStep,
      dragStep: workspace.wheelDragStep,
      turnStep: workspace.wheelTurnStep,
      millimetersPerUnit: lengthDisplayUnit(workspace).millimetersPerUnit,
    });
  }, [workspace]);
  useEffect(() => installWheelForNumberFields(window), []);
  useEffect(() => {
    const syncViewPrefs = () => {
      setMoveDimensionsEnabled(readMoveDimensionsEnabled());
      setOriginDimensionsEnabled(readOriginDimensionsEnabled());
      setStartInPerspective(readStartInPerspective());
    };
    const syncStartView = () => setHasStartView(readStartView() !== null);
    let previousHabits = readViewHabits();
    const syncViewHabits = () => {
      const habits = readViewHabits();
      const patch = viewHabitPatch(previousHabits, habits);
      previousHabits = habits;
      if (Object.entries(patch).every(([name, value]) => latest.current.workspace[name as keyof typeof patch] === value)) return;
      latest.current = { ...latest.current, workspace: { ...latest.current.workspace, ...patch } };
      setWorkspace(latest.current.workspace);
    };
    const syncWorkspaceDefault = () => {
      const saved = readWorkspaceDefault();
      const nextWorkspace = saved?.workspace ?? normalizeWorkspaceSettings(undefined);
      const nextSnap = saved?.snap ?? DEFAULT_SNAP_GRID;
      previousHabits = readViewHabits();
      latest.current = { workspace: nextWorkspace, snap: nextSnap };
      setWorkspace(nextWorkspace);
      setSnap(nextSnap);
    };
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === null
        || event.key === MOVE_DIMENSIONS_ENABLED_STORAGE_KEY
        || event.key === ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY
        || event.key === START_IN_PERSPECTIVE_STORAGE_KEY
      ) {
        syncViewPrefs();
      }
      if (event.key === null || event.key === START_VIEW_STORAGE_KEY) syncStartView();
      if (event.key === null || event.key === WORKSPACE_DEFAULT_STORAGE_KEY) {
        syncWorkspaceDefault();
      } else if (event.key === VIEW_HABITS_STORAGE_KEY) {
        syncViewHabits();
      }
    };
    const onWorkspaceDefaultSaved = () => {
      if (!savingOwnDefault.current) syncWorkspaceDefault();
    };
    window.addEventListener(EDITOR_VIEW_PREFERENCE_EVENT, syncViewPrefs);
    window.addEventListener(START_VIEW_CHANGED_EVENT, syncStartView);
    window.addEventListener(VIEW_HABITS_CHANGED_EVENT, syncViewHabits);
    window.addEventListener(WORKSPACE_DEFAULT_PULLED_EVENT, syncWorkspaceDefault);
    window.addEventListener(WORKSPACE_DEFAULT_SAVED_EVENT, onWorkspaceDefaultSaved);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EDITOR_VIEW_PREFERENCE_EVENT, syncViewPrefs);
      window.removeEventListener(START_VIEW_CHANGED_EVENT, syncStartView);
      window.removeEventListener(VIEW_HABITS_CHANGED_EVENT, syncViewHabits);
      window.removeEventListener(WORKSPACE_DEFAULT_PULLED_EVENT, syncWorkspaceDefault);
      window.removeEventListener(WORKSPACE_DEFAULT_SAVED_EVENT, onWorkspaceDefaultSaved);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return (
    <>
    {/* The help cards of the options, as in the editor, where the footer brings them (Discussion #3140). */}
    {workspace.showHoverHints || workspace.hoverHintsOffOnWorkplaneOnly ? <PenHoverTips cards={workspace.showToolCards} /> : null}
    <WorkspaceSettingsModal
      forNewDesigns
      workspace={workspace}
      snap={snap}
      themePreference={themePreference}
      moveDimensionsEnabled={moveDimensionsEnabled}
      originDimensionsEnabled={originDimensionsEnabled}
      startInPerspective={startInPerspective}
      onWorkspaceChange={(next) => {
        const normalized = normalizeWorkspaceSettings(next);
        latest.current = { ...latest.current, workspace: normalized };
        setWorkspace(normalized);
        saveOwnDefault(normalized, latest.current.snap);
      }}
      onSnapChange={(next) => {
        const normalized = normalizeSnapGrid(next, DEFAULT_SNAP_GRID);
        latest.current = { ...latest.current, snap: normalized };
        setSnap(normalized);
        saveOwnDefault(latest.current.workspace, normalized);
      }}
      onThemePreferenceChange={(preference) => setAppTheme(preference)}
      onMoveDimensionsEnabledChange={(enabled) => {
        setMoveDimensionsEnabled(enabled);
        writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
      }}
      onOriginDimensionsEnabledChange={(enabled) => {
        setOriginDimensionsEnabled(enabled);
        writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
      }}
      onStartInPerspectiveChange={(perspective) => {
        setStartInPerspective(perspective);
        writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, perspective);
      }}
      hasStartView={hasStartView}
      onResetStartView={() => {
        writeStartView(null);
        setHasStartView(false);
      }}
      onMakeDefault={() => saveOwnDefault(latest.current.workspace, latest.current.snap)}
      onClose={onClose}
    />
    </>
  );
}
