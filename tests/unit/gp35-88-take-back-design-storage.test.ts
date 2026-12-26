// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { isDesignViewSuppressed, removeDesignStorage, takeBackDesignStorage } from "@/lib/designStorageCleanup";

describe("taking back what was written beside a design that could not be stored", () => {
  beforeEach(() => window.localStorage.clear());

  it("clears it and still keeps the view once the design is stored after all", () => {
    window.localStorage.setItem("layerling.designDescription.new", "mine");
    takeBackDesignStorage("new");
    expect(window.localStorage.getItem("layerling.designDescription.new")).toBeNull();
    expect(isDesignViewSuppressed("new")).toBe(false);
  });

  it("leaves a design deleted before as deleted", () => {
    removeDesignStorage(["gone"]);
    takeBackDesignStorage("gone");
    expect(isDesignViewSuppressed("gone")).toBe(true);
  });
});
