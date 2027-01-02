// @vitest-environment jsdom
import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 1; });
import "./audit-gp35r-e-browser-back.cases";
