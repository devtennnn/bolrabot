import assert from "node:assert/strict";
import { test } from "node:test";
import { dicts, f } from "../src/i18n";

type Tree = { [k: string]: unknown };

function walk(en: unknown, km: unknown, path: string, out: string[]) {
  if (typeof en === "string") {
    if (typeof km !== "string" || !km.trim()) return out.push(`${path}: missing`);
    const ph = (s: string) => (s.match(/\{[a-z_:]+[^}]*\}/gi) ?? []).sort().join(",");
    if (ph(en) !== ph(km)) out.push(`${path}: placeholders ${ph(en)} vs ${ph(km)}`);
    return;
  }
  if (Array.isArray(en)) {
    if (!Array.isArray(km) || km.length !== en.length) return out.push(`${path}: array length`);
    en.forEach((v, i) => walk(v, km[i], `${path}[${i}]`, out));
    return;
  }
  for (const k of Object.keys(en as Tree)) walk((en as Tree)[k], (km as Tree)?.[k], `${path}.${k}`, out);
}

test("the Khmer dictionary has every English key, with the same placeholders", () => {
  const problems: string[] = [];
  walk(dicts.en, dicts.km, "km", problems);
  assert.deepEqual(problems, []);
});

test("f() fills placeholders and leaves unknown ones", () => {
  assert.equal(f("Hi {name}, {n} left {x}", { name: "Dara", n: 3 }), "Hi Dara, 3 left {x}");
});
