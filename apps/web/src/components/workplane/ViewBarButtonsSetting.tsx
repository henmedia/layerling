"use client";

import { useId } from "react";
import { t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { setViewBarButtonShown, useViewBarHidden, VIEW_BAR_BUTTONS, writeViewBarHidden } from "@/lib/viewBarHidden";

/**
 * "Buttons in the view bar" in the settings window (Discussion #2645): every button of the view bar with a tick, as the
 * ribbon has it. What is taken out leaves the bar only; the keys and the command search still run it.
 */
export function ViewBarButtonsSetting() {
  const hidden = useViewBarHidden();
  const boxId = useId();
  return (
    <div className="ribbon-buttons-setting view-bar-buttons-setting" data-help={t("workspace.viewBarButtons")}>
      <div className="workspace-toggle ribbon-buttons-head">
        <span className="workspace-toggle-copy">
          <span {...settingHintProps(t("workspace.viewBarButtons"), t("workspace.viewBarButtonsHint"))}>{t("workspace.viewBarButtons")}</span>
          <small>{t("workspace.viewBarButtonsHint")}</small>
        </span>
        <span className="ribbon-buttons-head-actions">
          <button type="button" className="make-default-button" disabled={hidden.size === 0} onClick={() => writeViewBarHidden([])}>
            {t("workspace.ribbonShowAll")}
          </button>
        </span>
      </div>
      <div className="ribbon-buttons-tools">
        {VIEW_BAR_BUTTONS.map((button) => (
          <label className="workspace-toggle ribbon-buttons-row" key={button.id} htmlFor={`${boxId}-${button.id}`}>
            <span className="workspace-toggle-copy">
              <span>{t(button.label)}</span>
            </span>
            <input
              id={`${boxId}-${button.id}`}
              type="checkbox"
              checked={!hidden.has(button.id)}
              onChange={(event) => setViewBarButtonShown(button.id, event.currentTarget.checked)}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
