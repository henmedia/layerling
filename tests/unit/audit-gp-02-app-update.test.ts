import { describe, expect, it, vi } from "vitest";
import { fetchLatestGitHubRelease, githubReleasesLatestApiUrl } from "@/lib/appUpdate";

describe("audit gp-02: appUpdate GitHub URL validation and timeout cleanup", () => {
  it("rejects non-github.com hosts that merely contain github.com as a substring", () => {
    expect(githubReleasesLatestApiUrl("https://github.com/henmedia/layerling")).toBe(
      "https://api.github.com/repos/henmedia/layerling/releases/latest",
    );
    expect(githubReleasesLatestApiUrl("https://www.github.com/henmedia/layerling")).toBe(
      "https://api.github.com/repos/henmedia/layerling/releases/latest",
    );
    expect(githubReleasesLatestApiUrl("https://github.com.evil.example/henmedia/layerling")).toBeNull();
    expect(githubReleasesLatestApiUrl("https://evil-github.com/henmedia/layerling")).toBeNull();
  });

  it("clears the abort timer even when fetch throws", async () => {
    const clearSpy = vi.spyOn(globalThis, "clearTimeout");
    const result = await fetchLatestGitHubRelease("https://github.com/henmedia/layerling", {
      force: true,
      storage: null,
      fetchFn: (async () => {
        throw new Error("offline");
      }) as unknown as typeof fetch,
    });
    expect(result).toBeNull();
    expect(clearSpy).toHaveBeenCalled();
    clearSpy.mockRestore();
  });
});
