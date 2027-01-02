import { vi } from "vitest";
vi.hoisted(() => { (globalThis as { testPart?: number }).testPart = 2; });
import "./audit-gp34-66-pole-faces-step.cases";
