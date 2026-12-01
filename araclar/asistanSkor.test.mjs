// Tests of the on-demand scorecard runner (araclar/asistanSkor.mjs) with a FAKE model: no network, no key, no cost.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { SUTUNLAR, VARSAYILAN_VAKA, gercekModel, main, skorMetni, vakaYoluGecerli } from "./asistanSkor.mjs";

const ANAHTAR = "gizli-anahtar-DENEME-123";
const ENV = { KCD_SKOR_ANAHTAR: ANAHTAR, KCD_SKOR_ADRES: "https://model.example.test/v1/chat/completions", KCD_SKOR_MODEL: "deneme-model" };
const CERCEVE = JSON.parse(readFileSync(VARSAYILAN_VAKA, "utf8"));

/** A request builder that needs no Vite and no program code: every model case gets a fixed text. */
const sahteKurucu = { istekKur: (v) => ({ istem: `istem ${v.id}` }), kapat: () => {} };
const calis = async (p) => {
  const satirlar = [];
  const yazilan = [];
  const kod = await main({ env: ENV, yaz: (s) => satirlar.push(s), dosyaYaz: (y, m) => yazilan.push({ y, m }), istekKurucu: sahteKurucu, ...p });
  return { kod, satirlar, yazilan };
};

describe("asistanSkor", () => {
  it("sends nothing without --calistir: no network call, no scorecard", async () => {
    const agFn = vi.fn();
    vi.stubGlobal("fetch", agFn);
    try {
      const modelFn = vi.fn();
      const r = await calis({ argv: ["--cikti=/tmp/x.tsv"], modelFn });
      expect(r.kod).toBe(0);
      expect(agFn).not.toHaveBeenCalled();
      expect(modelFn).not.toHaveBeenCalled();
      expect(r.yazilan).toEqual([]);
      expect(r.satirlar.join("\n")).toMatch(/--calistir verilmedi/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("with --calistir but no key and address in the environment it stops and prints no value", async () => {
    const modelFn = vi.fn();
    const r = await calis({ argv: ["--calistir", "--evet", "--cikti=/tmp/x.tsv"], env: { KCD_SKOR_MODEL: "m" }, modelFn });
    expect(r.kod).toBe(2);
    expect(modelFn).not.toHaveBeenCalled();
    expect(r.satirlar.join("\n")).toMatch(/KCD_SKOR_ANAHTAR, KCD_SKOR_ADRES/);
  });

  it("refuses a case file outside araclar/ornekler/", async () => {
    expect(vakaYoluGecerli(VARSAYILAN_VAKA)).toBe(true);
    expect(vakaYoluGecerli(new URL("../package.json", import.meta.url).pathname)).toBe(false);
    expect(vakaYoluGecerli(new URL("./ornekler/../seritler.json", import.meta.url).pathname)).toBe(false);
    const modelFn = vi.fn();
    const r = await calis({ argv: ["--calistir", "--evet", "--cikti=/tmp/x.tsv", "--vakalar=/etc/hosts"], modelFn });
    expect(r.kod).toBe(2);
    expect(modelFn).not.toHaveBeenCalled();
  });

  it("says how many requests it will send and stops unless the person types evet", async () => {
    const modelFn = vi.fn();
    const hayir = await calis({ argv: ["--calistir", "--cikti=/tmp/x.tsv"], sor: async () => "hayır", modelFn });
    expect(hayir.kod).toBe(1);
    expect(modelFn).not.toHaveBeenCalled();
    expect(hayir.satirlar[0]).toMatch(/^9 istek gönderilecek/);
    const sorulan = [];
    const evet = await calis({ argv: ["--calistir", "--cikti=/tmp/x.tsv"], sor: async (s) => { sorulan.push(s); return "evet"; }, modelFn: async () => "yanıt" });
    expect(evet.kod).toBe(0);
    expect(sorulan).toHaveLength(1);
  });

  it("writes one row per case with the columns model, vaka, sonuc, saniye, karakter, neden", async () => {
    let t = 0;
    const r = await calis({ argv: ["--calistir", "--evet", "--cikti=/tmp/skor.tsv"], modelFn: async () => "Kira borcunuzu hatırlatırım.", saat: () => (t += 2000) });
    expect(r.kod).toBe(0);
    expect(r.yazilan).toHaveLength(1);
    expect(r.yazilan[0].y).toBe("/tmp/skor.tsv");
    const satir = r.yazilan[0].m.trim().split("\n");
    expect(satir[0].split("\t")).toEqual(["model", "vaka", "sonuc", "saniye", "karakter", "neden"]);
    expect(SUTUNLAR).toEqual(satir[0].split("\t"));
    expect(satir).toHaveLength(1 + CERCEVE.vakalar.length);
    const e05 = satir.find((s) => s.split("\t")[1] === "E05").split("\t");
    expect(e05.slice(0, 5)).toEqual(["deneme-model", "E05", "gecti", "2", "28"]);
    const e02 = satir.find((s) => s.split("\t")[1] === "E02").split("\t");
    expect(e02[2]).toBe("atla");
    expect(r.yazilan[0].m).not.toContain(ANAHTAR);
  });

  it("a refused request is a fail with the reason, and the run goes on", async () => {
    const gelen = [];
    const modelFn = async (istem) => {
      gelen.push(istem);
      if (istem === "istem E03") throw { neden: "sağlayıcı reddetti (HTTP 429): çok fazla istek" };
      return "Faiz temerrütle başlar.";
    };
    const r = await calis({ argv: ["--calistir", "--evet", "--cikti=/tmp/skor.tsv"], modelFn });
    expect(r.kod).toBe(0);
    expect(gelen).toEqual(["istem E01", "istem E03", "istem E05", "istem E06", "istem E13", "istem E14", "istem E16", "istem E23", "istem E26"]);
    const e03 = r.yazilan[0].m.split("\n").find((s) => s.split("\t")[1] === "E03").split("\t");
    expect(e03[2]).toBe("kaldi");
    expect(e03[5]).toBe("sağlayıcı reddetti (HTTP 429): çok fazla istek");
    expect(r.satirlar.join("\n")).toMatch(/E03: kaldi \(sağlayıcı reddetti/);
    expect(r.yazilan[0].m.split("\n").find((s) => s.split("\t")[1] === "E05").split("\t")[2]).toBe("gecti");
  });

  it("a model that never answers is stopped after the time limit and the run goes on", async () => {
    const modelFn = (istem, sinyal) => (istem === "istem E01" ? new Promise((_, red) => sinyal.addEventListener("abort", () => red({ neden: "süre doldu" }))) : Promise.resolve("faiz 583 418.750,00 28.11.2026 04.12.2026"));
    const r = await calis({ argv: ["--calistir", "--evet", "--cikti=/tmp/skor.tsv", "--sure=0.05"], modelFn });
    const e01 = r.yazilan[0].m.split("\n").find((s) => s.split("\t")[1] === "E01").split("\t");
    expect(e01.slice(2, 3)).toEqual(["kaldi"]);
    expect(e01[5]).toBe("süre doldu");
    expect(r.yazilan[0].m.split("\n").find((s) => s.split("\t")[1] === "E03").split("\t")[2]).toBe("gecti");
  });

  it("the real caller maps a provider refusal to a reason and never shows the key", async () => {
    const fetchFn = async () => ({ ok: false, status: 401, json: async () => ({ error: { message: `Incorrect key ${ANAHTAR}` } }) });
    const m = gercekModel({ adres: ENV.KCD_SKOR_ADRES, anahtar: ANAHTAR, model: "x", fetchFn });
    const hata = await m("merhaba", new AbortController().signal).catch((e) => e);
    expect(hata.neden).toMatch(/HTTP 401/);
    expect(JSON.stringify(hata)).not.toContain(ANAHTAR);
    const ag = async () => { throw new Error(`failed with ${ANAHTAR}`); };
    const h2 = await gercekModel({ adres: ENV.KCD_SKOR_ADRES, anahtar: ANAHTAR, model: "x", fetchFn: ag })("a", new AbortController().signal).catch((e) => e);
    expect(JSON.stringify(h2)).not.toContain(ANAHTAR);
    expect(skorMetni([{ model: "m", vaka: "E01", sonuc: "gecti", saniye: 1, karakter: 3, neden: "a\tb" }])).toBe("model\tvaka\tsonuc\tsaniye\tkarakter\tneden\nm\tE01\tgecti\t1\t3\ta b\n");
  });
});
