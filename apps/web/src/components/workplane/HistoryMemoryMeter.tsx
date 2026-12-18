"use client";

import { formatHistoryBytes, VERY_LARGE_HISTORY_BYTES } from "@/lib/historyStepSizes";
import {
  MEMORY_METER_STEPS,
  MEMORY_METER_TEXTS,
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
 * The memory bar beside the brand (Facebook, 16.12.2026): twenty small steps from green through yellow and orange to
 * red. Pointing at it tells the figures, a click opens the history's list of steps with their sizes, where the largest
 * ones or the whole history can go. See historyMemoryMeter.ts for what fills it.
 */
export function HistoryMemoryMeter({ historyBytes, storage, onOpen }: {
  historyBytes: number;
  storage?: BrowserStorageUse | null;
  onOpen: () => void;
}) {
  useLanguage();
  const level = memoryMeterLevel(historyBytes, storage);
  const zone = memoryMeterZone(level);
  const lit = memoryMeterLitSteps(level);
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
      className={`history-memory-meter zone-${zone}`}
      data-testid="history-memory-meter"
      data-zone={zone}
      data-lit={lit}
      aria-label={`${t("memoryMeter.label")}: ${lines.join(" ")}`}
      title={lines.join("\n")}
      onClick={onOpen}
    >
      {STEPS.map((index) => (
        <span key={index} className={index < lit ? `lit zone-${memoryMeterStepZone(index)}` : undefined} aria-hidden="true" />
      ))}
    </button>
  );
}
