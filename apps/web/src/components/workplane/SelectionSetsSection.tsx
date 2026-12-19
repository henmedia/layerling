"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookmarkPlus, Pencil, Trash2 } from "lucide-react";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { t } from "@/lib/i18n";
import { MAX_SELECTION_SET_NAME, MAX_SELECTION_SETS, selectionSetCounts, type SelectionSet } from "@/lib/selectionSets";

/** The named selections of the design at the top of the object list (Discussion #1472). */
export function SelectionSetsSection({
  sets,
  shapes,
  selectedIds,
  renaming,
  onSave,
  onSelect,
  onRename,
  onRemove,
  onRenameStarted,
}: {
  sets: SelectionSet[];
  shapes: readonly { id: string }[];
  selectedIds: string[];
  /** A set just saved from the menu or the command search: its name opens for typing. */
  renaming?: string | null;
  onSave: () => void;
  onSelect: (name: string, add: boolean) => void;
  onRename: (name: string, next: string) => void;
  onRemove: (name: string) => void;
  onRenameStarted?: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const editingRef = useRef<string | null>(null);
  const draftRef = useRef("");
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<{ kind: "row"; index: number } | { kind: "delete"; index: number } | null>(null);

  const start = (name: string) => {
    editingRef.current = name;
    draftRef.current = name;
    setEditing(name);
    setDraft(name);
  };
  useEffect(() => {
    if (!renaming) return;
    start(renaming);
    onRenameStarted?.();
  }, [renaming, onRenameStarted]);

  const commit = (restoreFocus = false) => {
    const current = editingRef.current;
    if (current === null) return;
    editingRef.current = null;
    if (restoreFocus) {
      const index = sets.findIndex((s) => s.name === current);
      pendingFocusRef.current = { kind: "row", index: index >= 0 ? index : 0 };
    }
    if (draftRef.current.trim() !== current) onRename(current, draftRef.current);
    setEditing(null);
  };

  const cancel = (restoreFocus = false) => {
    const current = editingRef.current;
    editingRef.current = null;
    if (restoreFocus && current !== null) {
      const index = sets.findIndex((s) => s.name === current);
      pendingFocusRef.current = { kind: "row", index: index >= 0 ? index : 0 };
    }
    setEditing(null);
  };

  const commitRef = useRef(commit);
  commitRef.current = commit;

  // Keep keyboard focus inside the section after inline rename or delete unmounts the focused control.
  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;
    const container = containerRef.current;
    if (!container) return;
    const now = document.activeElement;
    if (now && now !== document.body && container.contains(now)) return;
    const rows = container.querySelectorAll<HTMLElement>(".outliner-set");
    if (rows.length > 0) {
      const row = rows[Math.min(target.index, rows.length - 1)];
      if (target.kind === "delete") {
        const actions = row.querySelectorAll<HTMLButtonElement>(".outliner-action-btn:not(:disabled)");
        const button = actions[actions.length - 1] ?? row.querySelector<HTMLButtonElement>("button:not(:disabled)");
        if (button) {
          button.focus({ preventScroll: true });
          return;
        }
      } else {
        const button =
          row.querySelector<HTMLButtonElement>(".outliner-set-name:not(:disabled)") ??
          row.querySelector<HTMLButtonElement>("button:not(:disabled)");
        if (button) {
          button.focus({ preventScroll: true });
          return;
        }
      }
    }
    container.querySelector<HTMLButtonElement>(".outliner-set-save:not(:disabled)")?.focus({ preventScroll: true });
  }, [editing, sets.length]);

  // Clicking the 3D viewport or a movable panel header calls preventDefault() on pointerdown, so the input never
  // blurs on its own (Discussion #2662). Commit on any pointerdown outside the input without double-committing on blur.
  useEffect(() => {
    if (editing === null) return;
    const onOutsidePointerDown = (event: globalThis.PointerEvent) => {
      const input = inputRef.current;
      if (!input || (event.target instanceof Node && input.contains(event.target))) return;
      commitRef.current();
    };
    document.addEventListener("pointerdown", onOutsidePointerDown, true);
    return () => document.removeEventListener("pointerdown", onOutsidePointerDown, true);
  }, [editing]);
  const counts = useMemo(() => selectionSetCounts(sets, shapes), [sets, shapes]);
  if (sets.length === 0 && selectedIds.length === 0) return null;
  const full = sets.length >= MAX_SELECTION_SETS;
  return (
    <div ref={containerRef} className="outliner-sets" data-testid="selection-sets">
      {sets.map((set, index) => {
        const count = counts[index] ?? 0;
        return (
          <div key={set.name} className={`outliner-set ${count === 0 ? "empty" : ""}`}>
            {editing === set.name ? (
              <input
                ref={inputRef}
                className="outliner-set-input"
                aria-label={t("common.rename")}
                value={draft}
                maxLength={MAX_SELECTION_SET_NAME}
                autoFocus
                onFocus={(event) => event.currentTarget.select()}
                onChange={(event) => {
                  draftRef.current = event.target.value;
                  setDraft(event.target.value);
                }}
                onBlur={() => commit()}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commit(true);
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    markEscapeHandled(event.nativeEvent);
                    cancel(true);
                  }
                }}
              />
            ) : (
              <button
                type="button"
                className="outliner-set-name"
                disabled={count === 0}
                title={count === 0 ? t("selectionSets.emptyHint") : t("selectionSets.selectHint")}
                onClick={(event) => onSelect(set.name, event.ctrlKey || event.metaKey || event.shiftKey)}
              >
                <span>{set.name}</span>
                <small>{count === set.ids.length ? count : `${count}/${set.ids.length}`}</small>
              </button>
            )}
            <button type="button" className="outliner-action-btn" title={t("common.rename")} aria-label={t("common.rename")} onClick={() => start(set.name)}>
              <Pencil size={13} />
            </button>
            <button
              type="button"
              className="outliner-action-btn"
              title={t("selectionSets.remove")}
              aria-label={t("selectionSets.remove")}
              onClick={() => {
                pendingFocusRef.current = { kind: "delete", index };
                onRemove(set.name);
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="outliner-set-save"
        disabled={selectedIds.length === 0 || full}
        title={full ? t("selectionSets.full", { count: MAX_SELECTION_SETS }) : t("selectionSets.saveHint")}
        onClick={onSave}
      >
        <BookmarkPlus size={14} aria-hidden="true" /> {t("selectionSets.save")}
      </button>
    </div>
  );
}
