import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { continuesKeyRun, KEY_RUN_GAP_MS } from "@/lib/editorHistory";
import { FULL_BACKUP_INTERVAL_MS, fullBackupDue } from "@/lib/fileBackupRules";

const root = path.resolve(__dirname, "../..");
const pageSource = readFileSync(path.join(root, "apps/web/src/app/page.tsx"), "utf8");
const editorSource = readFileSync(path.join(root, "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
const backupsDialogSource = readFileSync(path.join(root, "apps/web/src/components/FileBackupsDialog.tsx"), "utf8");

function loadPageDateHelpers() {
  const from = pageSource.indexOf("const dateFormatters = new Map<string, Intl.DateTimeFormat>();");
  const to = pageSource.indexOf("/** A backup's ZIP code", from);
  expect(from).toBeGreaterThan(-1);
  expect(to).toBeGreaterThan(from);
  const snippet = pageSource.slice(from, to);
  const js = ts.transpileModule(
    `${snippet}\nreturn { dateFormatter, formatUpdated, formatBackupTime };`,
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } },
  ).outputText;
  const translations: Record<string, string> = {
    "dashboard.justNow": "Just now",
    "dashboard.today": "Today",
  };
  const t = (key: string, params?: Record<string, unknown>) =>
    key === "dashboard.minutesAgo" ? `${params?.count}m ago` : (translations[key] ?? key);
  const numberLocale = () => "en-US";
  return new Function("t", "numberLocale", js)(t, numberLocale) as {
    dateFormatter: (language: string, style: "day" | "dayTime" | "dayTimeYear") => Intl.DateTimeFormat;
    formatUpdated: (timestamp: number, language: string) => string;
    formatBackupTime: (timestamp: number, language: string) => string;
  };
}

describe("Audit gp46-08: clock changes, invalid timestamps, and time zone switches", () => {
  it("formatUpdated does not label future timestamps as Just now, yesterday (<24h) as Today, or throw on invalid timestamps", () => {
    const { formatUpdated, formatBackupTime } = loadPageDateHelpers();

    // Out-of-range / NaN timestamps must not throw RangeError.
    expect(() => formatUpdated(1e20, "en")).not.toThrow();
    expect(() => formatUpdated(Number.NaN, "en")).not.toThrow();
    expect(() => formatBackupTime(1e20, "en")).not.toThrow();
    expect(formatUpdated(1e20, "en")).toBe("");
    expect(formatBackupTime(Number.NaN, "en")).toBe("");

    // Future timestamp (e.g. clock rolled back 3 days) must not say "Just now".
    const threeDaysFuture = Date.now() + 3 * 24 * 60 * 60 * 1000;
    expect(formatUpdated(threeDaysFuture, "en")).not.toBe("Just now");

    // Yesterday 23:00 viewed at 02:00 today (< 24h ago) must not say "Today".
    const originalNow = Date.now;
    const fakeNow = new Date(2026, 6, 15, 2, 0, 0).getTime();
    const yesterdayLate = new Date(2026, 6, 14, 23, 0, 0).getTime();
    Date.now = () => fakeNow;
    try {
      expect(formatUpdated(yesterdayLate, "en")).not.toBe("Today");
      expect(formatUpdated(new Date(2026, 6, 15, 0, 30, 0).getTime(), "en")).toBe("Today");
    } finally {
      Date.now = originalNow;
    }
  });

  it("dateFormatter invalidates its cache key when the local timezone offset changes", () => {
    const { dateFormatter } = loadPageDateHelpers();
    const originalOffset = Date.prototype.getTimezoneOffset;
    let fakeOffset = -120;
    Date.prototype.getTimezoneOffset = function () {
      return fakeOffset;
    };
    try {
      const first = dateFormatter("en", "dayTime");
      expect(dateFormatter("en", "dayTime")).toBe(first);
      fakeOffset = 240;
      const afterSwitch = dateFormatter("en", "dayTime");
      expect(afterSwitch).not.toBe(first);
    } finally {
      Date.prototype.getTimezoneOffset = originalOffset;
    }
  });

  it("continuesKeyRun does not merge arrow-key steps when the system clock moves backwards", () => {
    const entry = { id: "step-1" };
    const run = { key: "ArrowRight", at: 10_000, entry };
    expect(continuesKeyRun(run, "ArrowRight", 10_000 + KEY_RUN_GAP_MS, entry, true)).toBe(true);
    expect(continuesKeyRun(run, "ArrowRight", 5_000, entry, true)).toBe(false);
  });

  it("fullBackupDue does not freeze hourly folder backups when the clock is rolled back past the last backup", () => {
    const hour = FULL_BACKUP_INTERVAL_MS;
    const lastFullBackup = 200 * hour;
    const nowAfterRollback = 100 * hour;
    expect(fullBackupDue({
      lastFullBackup,
      designs: [{ updatedAt: nowAfterRollback - 1000 }],
      now: nowAfterRollback,
    })).toBe(true);
  });

  it("periodic timers and FileBackupsDialog guard against clock rollback and out-of-range timestamps", () => {
    expect(pageSource).toContain("now >= autoBackupTriedRef.current && now - autoBackupTriedRef.current < FULL_BACKUP_INTERVAL_MS");
    expect(pageSource).toContain("now >= last.at && now - last.at < 60000");
    expect(editorSource).toContain("now >= snapshotAtRef.current && now - snapshotAtRef.current < minutes * 60_000");
    expect(backupsDialogSource).toContain("Number.isNaN(date.getTime())");
  });
});
