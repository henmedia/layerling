import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 4; });
import "./shellDrawerFrontTurned.cases";
