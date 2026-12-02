// Tests of the lane guard (araclar/seritKontrol.mjs). Pure decisions only: no git needed.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dosyaIzinliMi, seritDenetle, seritBul } from "./seritKontrol.mjs";

const json = JSON.parse(readFileSync(new URL("./seritler.json", import.meta.url), "utf8"));
const bul = (s, l) => seritBul(json, s, l);

describe("seritKontrol", () => {
it("a change list inside the lane passes", () => {
  const r = seritDenetle(bul("2.16", "S"), ["hizmet/aktarici/a.mjs", "hizmet/x/y/z.mjs"], json, "2.16", "S");
  expect(r).toEqual([]);
});

it("one file outside the lane is named and fails", () => {
  const r = seritDenetle(bul("2.16", "S"), ["hizmet/a.mjs", "src/ui/App.tsx"], json, "2.16", "S");
  expect(r.length).toBe(1);
  expect(r[0]).toMatch(/src\/ui\/App\.tsx/);
});

it("a haric file fails even when a glob allows it", () => {
  const k2 = bul("2.16", "K2");
  expect(dosyaIzinliMi(k2, "src/alan/hukuk/kira.ts")).toBe(true);
  expect(dosyaIzinliMi(k2, "src/alan/hukuk/kontrolKurallari.ts")).toBe(false);
  expect(dosyaIzinliMi(bul("2.17", "K"), "src/ui/App.tsx")).toBe(false);
});

it("a frozen file fails for a 2.17 lane and passes for 2.16 K1", () => {
  const f = "src/gizlilik/maske.ts";
  expect(seritDenetle(bul("2.17", "K"), [f], json, "2.17", "K").length).toBe(1);
  expect(seritDenetle(bul("2.16", "K1"), [f, "src/servis/asistanIste.ts"], json, "2.16", "K1")).toEqual([]);
  expect(seritDenetle(bul("2.16", "K2"), ["src/servis/asistan.ts"], json, "2.16", "K2").length).toBe(1);
});

it("a test file follows its subject", () => {
  const s = bul("2.18", "A");
  expect(dosyaIzinliMi(s, "src/ui/ekranlar/dosya/Dosya.test.tsx")).toBe(true);
  expect(dosyaIzinliMi(s, "src/ui/ekranlar/belge/sohbetDurum.test.ts")).toBe(true);
  const b = bul("2.18", "B");
  expect(dosyaIzinliMi(b, "src/ui/ekranlar/belge/sohbetDurum.test.ts")).toBe(false);
  expect(dosyaIzinliMi(b, "src/ui/ekranlar/belge/Belge.test.tsx")).toBe(true);
  const k = bul("2.17", "K");
  expect(seritDenetle(k, ["src/gizlilik/maske.test.ts"], json, "2.17", "K").length).toBe(1);
  expect(dosyaIzinliMi(bul("prep", "P1"), "araclar/seritKontrol.test.mjs")).toBe(true);
  expect(dosyaIzinliMi(bul("2.16", "S"), "hizmet/aktarici/x.test.mjs")).toBe(true);
  expect(dosyaIzinliMi(bul("2.16", "S"), "src/oturum/oturum.test.ts")).toBe(false);
});

it("the frozen pseudo-lane passes only if no frozen file changed", () => {
  const ok = seritDenetle("frozen", ["src/ui/App.tsx", "hizmet/a.mjs"], json, "2.18", "frozen");
  expect(ok).toEqual([]);
  const bad = seritDenetle("frozen", ["src/ui/App.tsx", "src/cekirdek/yapiliYanit.ts"], json, "2.18", "frozen");
  expect(bad.length).toBe(1);
  expect(bad[0]).toMatch(/yapiliYanit/);
});

it("glob rules: ** crosses folders, * stays in one segment", () => {
  const s = { izinli: ["a/*.ts", "b/**"], haric: [] };
  expect(dosyaIzinliMi(s, "a/x.ts")).toBe(true);
  expect(dosyaIzinliMi(s, "a/x/y.ts")).toBe(false);
  expect(dosyaIzinliMi(s, "b/x/y/z.ts")).toBe(true);
});

it("every lane in the JSON has at least one glob", () => {
  for (const [sur, seritler] of Object.entries(json.surumler))
    for (const [ad, s] of Object.entries(seritler)) expect(s.izinli.length, `${sur} ${ad}`).toBeGreaterThan(0);
});

it("the lane names match the plan", () => {
  const beklenen = {
    prep: ["P1", "P2"],
    "2.16": ["S", "K1", "K2", "U"],
    "2.17": ["S", "K", "U"],
    "2.18": ["A", "B", "C", "DS"],
    "2.19": ["S", "K", "UA", "UB", "SON", "DS"],
    "2.20": ["S", "K", "DS", "UA", "UB"],
  };
  expect(Object.keys(json.surumler).sort()).toEqual(Object.keys(beklenen).sort());
  for (const [s, l] of Object.entries(beklenen)) expect(Object.keys(json.surumler[s]).sort(), s).toEqual([...l].sort());
});
});
