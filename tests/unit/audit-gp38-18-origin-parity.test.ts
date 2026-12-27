import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseHostOrigins } from "@/lib/embedHost";
import { originMatchesRequest } from "@/lib/sameOrigin";

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

function evalStorePhp(phpBody: string): unknown {
  const src = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  const cut = src.indexOf("// --------------------------------------------------------------------- entry");
  return JSON.parse(execFileSync("php", ["-n"], { input: `${src.slice(0, cut)}\n${phpBody}`, encoding: "utf8" }));
}

describe("Audit gp38-18: Node and PHP origin normalization parity", () => {
  it("accepts IPv4-mapped IPv6 origins and normalizes LAYERLING_ALLOWED_ORIGINS consistently in Node and PHP", () => {
    const cases: Array<{
      label: string;
      expected: boolean;
      origin: string;
      host: string;
      xfp?: string;
      allowed?: string;
    }> = [
      { label: "ipv6-v4mapped-same-host", expected: true, origin: "http://[::ffff:192.168.1.10]:3000", host: "[::ffff:192.168.1.10]:3000" },
      { label: "ipv6-v4mapped-hex-vs-dotted", expected: true, origin: "http://[::ffff:c0a8:10a]:3000", host: "[::ffff:192.168.1.10]:3000" },
      { label: "ipv6-v4mapped-allowed-hex", expected: true, origin: "http://[::ffff:c0a8:10a]:3000", host: "127.0.0.1:3000", allowed: "http://[::ffff:c0a8:10a]:3000" },
      { label: "ipv6-v4mapped-allowed-dotted", expected: true, origin: "http://[::ffff:c0a8:10a]:3000", host: "127.0.0.1:3000", allowed: "http://[::ffff:192.168.1.10]:3000" },
      { label: "ipv4-trailing-dot-vs-clean", expected: true, origin: "http://192.168.1.5.:3000", host: "192.168.1.5:3000" },
      { label: "allowed-https-default-port", expected: true, origin: "https://cad.example.org", host: "127.0.0.1:3000", allowed: "https://cad.example.org:443" },
      { label: "allowed-https-default-port-both", expected: true, origin: "https://cad.example.org:443", host: "127.0.0.1:3000", allowed: "https://cad.example.org:443" },
      { label: "allowed-http-default-port", expected: true, origin: "http://cad.example.org", host: "127.0.0.1:3000", allowed: "http://cad.example.org:80" },
      { label: "allowed-bare-host-default-port", expected: true, origin: "https://cad.example.org", host: "127.0.0.1:3000", allowed: "cad.example.org:443" },
      { label: "allowed-bare-host-wrong-scheme-port", expected: false, origin: "http://cad.example.org", host: "127.0.0.1:3000", allowed: "cad.example.org:443" },
      { label: "allowed-ipv6-uncompressed", expected: true, origin: "http://[::1]:3000", host: "127.0.0.1:3000", allowed: "http://[0:0:0:0:0:0:0:1]:3000" },
      { label: "allowed-bare-ipv6-uncompressed", expected: true, origin: "http://[::1]:3000", host: "127.0.0.1:3000", allowed: "[0:0:0:0:0:0:0:1]:3000" },
      { label: "reject-invalid-ipv6-dotted", expected: false, origin: "http://[::ffff:999.1.1.1]:3000", host: "127.0.0.1:3000", allowed: "http://[::ffff:999.1.1.1]:3000" },
    ];

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      for (const entry of cases) {
        const headers: Record<string, string> = { origin: entry.origin, host: entry.host };
        if (entry.xfp) headers["x-forwarded-proto"] = entry.xfp;
        const req = new Request("http://localhost:3000/api/shared-projects", { method: "POST", headers });
        const env = entry.allowed ? { LAYERLING_ALLOWED_ORIGINS: entry.allowed } : {};
        expect([entry.label, originMatchesRequest(req, env)]).toEqual([entry.label, entry.expected]);
      }
    } finally {
      warn.mockRestore();
    }

    if (!hasPhp) return;
    const phpResults = evalStorePhp(`
      $cases = json_decode(${JSON.stringify(JSON.stringify(cases))}, true);
      $out = [];
      foreach ($cases as $c) {
        $_SERVER = ['HTTP_ORIGIN' => $c['origin'], 'HTTP_HOST' => $c['host']];
        if (isset($c['xfp'])) $_SERVER['HTTP_X_FORWARDED_PROTO'] = $c['xfp'];
        putenv('LAYERLING_ALLOWED_ORIGINS=' . ($c['allowed'] ?? ''));
        $out[$c['label']] = same_origin();
      }
      echo json_encode($out);
    `) as Record<string, boolean>;

    for (const entry of cases) {
      expect([entry.label, phpResults[entry.label]]).toEqual([entry.label, entry.expected]);
    }
  });

  it("canonicalizes IPv4-mapped IPv6 and trailing-dot IPv4 identically in embedHost and store.php", () => {
    const inputs = [
      "https://[::ffff:127.0.0.1]",
      "http://[::ffff:192.168.1.5]:3000/",
      "http://[::ffff:c0a8:105]:3000",
      "https://127.0.0.1.",
      "http://127.0.0.1.:80/",
      "https://[::ffff:999.0.0.1]",
    ];
    const expected: Record<string, string[]> = {
      "https://[::ffff:127.0.0.1]": ["https://[::ffff:7f00:1]"],
      "http://[::ffff:192.168.1.5]:3000/": ["http://[::ffff:c0a8:105]:3000"],
      "http://[::ffff:c0a8:105]:3000": ["http://[::ffff:c0a8:105]:3000"],
      "https://127.0.0.1.": ["https://127.0.0.1"],
      "http://127.0.0.1.:80/": ["http://127.0.0.1"],
      "https://[::ffff:999.0.0.1]": [],
    };
    for (const raw of inputs) {
      expect([raw, parseHostOrigins(raw)]).toEqual([raw, expected[raw]]);
    }
    if (!hasPhp) return;
    const phpOut = evalStorePhp(`
      $inputs = json_decode(${JSON.stringify(JSON.stringify(inputs))}, true);
      $out = [];
      foreach ($inputs as $raw) {
        putenv('LAYERLING_EMBED_HOST_ORIGINS=' . $raw);
        $out[$raw] = embed_host_origins();
      }
      echo json_encode($out);
    `) as Record<string, string[]>;
    for (const raw of inputs) {
      expect([raw, phpOut[raw]]).toEqual([raw, expected[raw]]);
    }
  });
});
