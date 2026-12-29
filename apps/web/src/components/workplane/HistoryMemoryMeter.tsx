"use client";

import { memo } from "react";
import { formatHistoryBytes, VERY_LARGE_HISTORY_BYTES } from "@/lib/historyStepSizes";
import {
  MEMORY_METER_STEPS,
  MEMORY_METER_TEXTS,
  memoryMeterCaption,
  memoryMeterLevel,
  memoryMeterLitSteps,
  memoryMeterStepZone,
  memoryMeterZone,
  type BrowserStorageUse,
} from "@/lib/historyMemoryMeter";
import { numberLocale, t } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";

const STEPS = Array.from({ length: MEMORY_METER_STEPS }, (_, index) => index);

/**
 * The memory bar in the middle of the footer (Facebook, 16.12.2026; PR #2817), where it takes no room from the title row
 * or the view: twenty small steps from green through yellow and orange to red, and under them a line that says what they
 * are. Where the footer has no room or is not there (focus mode), it stands over the foot of the view instead. Pointing
 * at it tells the figures, a click opens the history's list of steps with their sizes, where the largest ones or the
 * whole history can go. See historyMemoryMeter.ts for what fills it.
 */
export const HistoryMemoryMeter = memo(function HistoryMemoryMeter({ historyBytes, storage, overView = false, onOpen }: {
  historyBytes: number;
  storage?: BrowserStorageUse | null;
  /** Over the foot of the view, where the footer has no room for it. */
  overView?: boolean;
  onOpen: () => void;
}) {
  useLanguage();
  const level = memoryMeterLevel(historyBytes, storage);
  const zone = memoryMeterZone(level);
  const lit = memoryMeterLitSteps(level);
  const caption = t(memoryMeterCaption(historyBytes, storage));
  const locale = numberLocale();
  const lines = [
    t(MEMORY_METER_TEXTS[zone].title),
    t("memoryMeter.history", { size: formatHistoryBytes(historyBytes, locale), limit: formatHistoryBytes(VERY_LARGE_HISTORY_BYTES, locale) }),
    storage && storage.quota > 0
      ? t("memoryMeter.storage", { used: formatHistoryBytes(storage.usage, locale), quota: formatHistoryBytes(storage.quota, locale) })
      : null,
    t(MEMORY_METER_TEXTS[zone].advice),
    t("memoryMeter.open"),
  ].filter((line): line is string => Boolean(line));
  return (
    <button
      type="button"
      className={`history-memory-meter zone-${zone}${overView ? " over-view" : ""}`}
      data-testid="history-memory-meter"
      data-zone={zone}
      data-lit={lit}
      aria-label={`${caption}: ${lines.join(" ")}`}
      title={lines.join("\n")}
      onClick={onOpen}
    >
      <span className="history-memory-meter-steps" aria-hidden="true">
        {STEPS.map((index) => (
          <span key={index} className={index < lit ? `lit zone-${memoryMeterStepZone(index)}` : undefined} />
        ))}
      </span>
      <span className="history-memory-meter-caption" aria-hidden="true">{caption}</span>
    </button>
  );
});
