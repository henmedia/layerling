import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 3; });
import "./cadGearBodyHerringbone.cases";
