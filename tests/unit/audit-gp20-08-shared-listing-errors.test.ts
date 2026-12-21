import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sharedListingFailureOutcome } from "@/lib/sharedProjectTarget";

describe("shared-projects listing failure handling (audit gp20-08)", () => {
  it("reports 403 and 500 errors even when the error payload omits enabled: true", () => {
    const forbidden = sharedListingFailureOutcome({
      status: 403,
      payload: { error: "Shared projects only accept same-origin requests" },
      wasEnabled: false,
    });
    expect(forbidden.keepEnabled).toBe(false);
    // Before the tab was ever shown, a 403 without "enabled" stays silent, as on a host without a store.
    expect(forbidden.notice).toBe(null);
    expect(sharedListingFailureOutcome({ status: 200, payload: null, wasEnabled: false })).toEqual({ keepEnabled: false, notice: null });
    expect(sharedListingFailureOutcome({ status: 500, payload: { enabled: true, error: "Could not read shared projects" }, wasEnabled: false }))
      .toEqual({ keepEnabled: true, notice: "Could not read shared projects" });
    const lostAccess = sharedListingFailureOutcome({ status: 403, payload: { error: "Shared projects only accept same-origin requests" }, wasEnabled: true });
    expect(lostAccess).toEqual({ keepEnabled: true, notice: "Shared projects only accept same-origin requests" });

    const serverError = sharedListingFailureOutcome({
      status: 500,
      payload: { error: "Could not read shared projects" },
      wasEnabled: true,
    });
    expect(serverError.keepEnabled).toBe(true);
    expect(serverError.notice).toBe("Could not read shared projects");
  });

  it("keeps the server tab and shows a fallback notice on 502 HTML or network timeout when already enabled", () => {
    const html502 = sharedListingFailureOutcome({ status: 502, payload: null, wasEnabled: true });
    expect(html502.keepEnabled).toBe(true);
    expect(html502.notice).toBe("");

    const networkErr = sharedListingFailureOutcome({ status: null, payload: null, wasEnabled: true });
    expect(networkErr.keepEnabled).toBe(true);
    expect(networkErr.notice).toBe("");
  });

  it("stays silent on disabled store, initial 404, or initial offline probe", () => {
    expect(sharedListingFailureOutcome({ status: 403, payload: { enabled: false }, wasEnabled: true }))
      .toEqual({ keepEnabled: false, notice: null });
    expect(sharedListingFailureOutcome({ status: 404, payload: null, wasEnabled: false }))
      .toEqual({ keepEnabled: false, notice: null });
    expect(sharedListingFailureOutcome({ status: null, payload: null, wasEnabled: false }))
      .toEqual({ keepEnabled: false, notice: null });
  });

  it("wires sharedListingFailureOutcome into refreshSharedProjects in page.tsx", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(source).toContain("sharedListingFailureOutcome(");
  });
});
