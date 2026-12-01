// Tests of the lane guard (araclar/seritKontrol.mjs). Pure decisions only: no git needed.
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { dosyaIzinliMi, seritDenetle, seritBul } from "./seritKontrol.mjs";

const json = JSON.parse(readFileSync(new URL("./seritler.json", import.meta.url), "utf8"));
const bul = (s, l) => seritBul(json, s, l);

test("a change list inside the lane passes", () => {
  const r = seritDenetle(bul("2.16", "S"), ["hizmet/aktarici/a.mjs", "hizmet/x/y/z.mjs"], json, "2.16", "S");
  assert.deepEqual(r, []);
});

test("one file outside the lane is named and fails", () => {
  const r = seritDenetle(bul("2.16", "S"), ["hizmet/a.mjs", "src/ui/App.tsx"], json, "2.16", "S");
  assert.equal(r.length, 1);
  assert.match(r[0], /src\/ui\/App\.tsx/);
});

test("a haric file fails even when a glob allows it", () => {
  const k2 = bul("2.16", "K2");
  assert.equal(dosyaIzinliMi(k2, "src/alan/hukuk/kira.ts"), true);
  assert.equal(dosyaIzinliMi(k2, "src/alan/hukuk/kontrolKurallari.ts"), false);
  assert.equal(dosyaIzinliMi(bul("2.17", "K"), "src/ui/App.tsx"), false);
});

test("a frozen file fails for a 2.17 lane and passes for 2.16 K1", () => {
  const f = "src/gizlilik/maske.ts";
  assert.equal(seritDenetle(bul("2.17", "K"), [f], json, "2.17", "K").length, 1);
  assert.deepEqual(seritDenetle(bul("2.16", "K1"), [f, "src/servis/asistanIste.ts"], json, "2.16", "K1"), []);
  assert.equal(seritDenetle(bul("2.16", "K2"), ["src/servis/asistan.ts"], json, "2.16", "K2").length, 1);
});

test("a test file follows its subject", () => {
  const s = bul("2.18", "A");
  assert.equal(dosyaIzinliMi(s, "src/ui/ekranlar/dosya/Dosya.test.tsx"), true);
  assert.equal(dosyaIzinliMi(s, "src/ui/ekranlar/belge/sohbetDurum.test.ts"), true);
  const b = bul("2.18", "B");
  assert.equal(dosyaIzinliMi(b, "src/ui/ekranlar/belge/sohbetDurum.test.ts"), false);
  assert.equal(dosyaIzinliMi(b, "src/ui/ekranlar/belge/Belge.test.tsx"), true);
  const k = bul("2.17", "K");
  assert.equal(seritDenetle(k, ["src/gizlilik/maske.test.ts"], json, "2.17", "K").length, 1);
  assert.equal(dosyaIzinliMi(bul("prep", "P1"), "araclar/seritKontrol.test.mjs"), true);
  assert.equal(dosyaIzinliMi(bul("2.16", "S"), "hizmet/aktarici/x.test.mjs"), true);
  assert.equal(dosyaIzinliMi(bul("2.16", "S"), "src/oturum/oturum.test.ts"), false);
});

test("the frozen pseudo-lane passes only if no frozen file changed", () => {
  const ok = seritDenetle("frozen", ["src/ui/App.tsx", "hizmet/a.mjs"], json, "2.18", "frozen");
  assert.deepEqual(ok, []);
  const bad = seritDenetle("frozen", ["src/ui/App.tsx", "src/cekirdek/yapiliYanit.ts"], json, "2.18", "frozen");
  assert.equal(bad.length, 1);
  assert.match(bad[0], /yapiliYanit/);
});

test("glob rules: ** crosses folders, * stays in one segment", () => {
  const s = { izinli: ["a/*.ts", "b/**"], haric: [] };
  assert.equal(dosyaIzinliMi(s, "a/x.ts"), true);
  assert.equal(dosyaIzinliMi(s, "a/x/y.ts"), false);
  assert.equal(dosyaIzinliMi(s, "b/x/y/z.ts"), true);
});

test("every lane in the JSON has at least one glob", () => {
  for (const [sur, seritler] of Object.entries(json.surumler))
    for (const [ad, s] of Object.entries(seritler)) assert.ok(s.izinli.length > 0, `${sur} ${ad}`);
});

test("the lane names match the plan", () => {
  const beklenen = {
    prep: ["P1", "P2"],
    "2.16": ["S", "K1", "K2", "U"],
    "2.17": ["S", "K", "U"],
    "2.18": ["A", "B", "C", "DS"],
    "2.19": ["S", "K", "UA", "UB", "SON", "DS"],
  };
  assert.deepEqual(Object.keys(json.surumler).sort(), Object.keys(beklenen).sort());
  for (const [s, l] of Object.entries(beklenen)) assert.deepEqual(Object.keys(json.surumler[s]).sort(), [...l].sort(), s);
});
