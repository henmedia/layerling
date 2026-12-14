// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkAppUpdate,
  githubReleasesLatestApiUrl,
  parseSemver,
  releaseNotesUrl,
  runsOnThisComputer,
  UPDATE_CHECK_CACHE_KEY,
} from "@/lib/appUpdate";

const pkgVersion = JSON.parse(readFileSync(path.resolve(__dirname, "../../package.json"), "utf8")).version as string;

describe("audit gp2-02: appUpdate URL normalization, simulation default, semver, and cache bounds", () => {
  const originalUrl = window.location.href;
  const originalAppVersion = process.env.NEXT_PUBLIC_APP_VERSION;

  afterEach(() => {
    window.history.replaceState({}, "", originalUrl);
    window.localStorage.clear();
    process.env.NEXT_PUBLIC_APP_VERSION = originalAppVersion;
  });

  it("strips .git suffix and rejects empty/invalid repo path segments in GitHub URLs", () => {
    expect(githubReleasesLatestApiUrl("https://github.com/henmedia/layerling.git")).toBe(
      "https://api.github.com/repos/henmedia/layerling/releases/latest",
    );
    expect(releaseNotesUrl("https://github.com/henmedia/layerling.git/")).toBe(
      "https://github.com/henmedia/layerling/releases",
    );
    expect(githubReleasesLatestApiUrl("https://github.com/henmedia//extra")).toBeNull();
    expect(githubReleasesLatestApiUrl("https://github.com/henmedia/.git")).toBeNull();
  });

  it("simulates a version newer than the current package version on ?simulateUpdate=1", async () => {
    process.env.NEXT_PUBLIC_APP_VERSION = pkgVersion;
    window.history.replaceState({}, "", "/?simulateUpdate=1");
    const update = await checkAppUpdate(pkgVersion, "https://github.com/henmedia/layerling");
    expect(update).not.toBeNull();
    expect(update?.currentVersion).toBe(pkgVersion);
  });

  it("rejects partial or trailing-garbage semver strings and accepts bare IPv6 ::1 loopback", () => {
    expect(parseSemver("1abc.2.3")).toBeNull();
    expect(parseSemver("1.2x.3")).toBeNull();
    expect(parseSemver("42")).toBeNull();
    expect(parseSemver("1.2")).toBeNull();
    expect(parseSemver("1.201.0")).toEqual({ major: 1, minor: 201, patch: 0, prerelease: undefined });
    expect(runsOnThisComputer("::1")).toBe(true);
  });

  it("ignores cached update entries with future timestamps or missing latestVersion", async () => {
    window.localStorage.setItem(
      UPDATE_CHECK_CACHE_KEY,
      JSON.stringify({ timestamp: Date.now() + 86_400_000, latestVersion: "v1.0.0", releaseUrl: "https://example.com" }),
    );
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ tag_name: "v99.1.0", html_url: "https://github.com/henmedia/layerling/releases/tag/v99.1.0" }),
    });
    const update = await checkAppUpdate("1.201.0", "https://github.com/henmedia/layerling", {
      fetchFn: mockFetch as unknown as typeof fetch,
      storage: window.localStorage,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(update?.latestVersion).toBe("v99.1.0");
  });
});
