// node --test hizmet/aktarici/tanikOkuyucu.test.mjs
// 20-S-08: the reader of the witness-fee tariff (table tanik-ucreti), on the REAL notice page of 26.12.2025 (ornekler/rg-tanik.txt).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tanikOnerileri } from "./hesapDayanaklari.mjs";
import { kur } from "./oranSahte.mjs";

const ayir = (ad) => { const t = readFileSync(fileURLToPath(new URL(`./ornekler/${ad}`, import.meta.url)), "utf8"); const i = t.indexOf("\n"); return { baslik: t.slice(0, i), metin: t.slice(i + 1) }; };
const ADRES = "https://www.resmigazete.gov.tr/eskiler/2025/12/20251226-5.htm";

test("20-S-08: the fixture is the real page: day, number and address on its first line", () => {
  assert.match(ayir("rg-tanik.txt").baslik, /^# 26\.12\.2025 · Resmî Gazete 33119 · https:\/\/www\.resmigazete\.gov\.tr\/eskiler\/2025\/12\/20251226-5\.htm/);
});

test("20-S-08: the two figures, quoted exactly, under the new dated row names (start day from the page's own yürürlük article)", () => {
  const { metin } = ayir("rg-tanik.txt");
  const r = tanikOnerileri(metin, ADRES, 2026);
  assert.deepEqual(r.map((x) => [x.tablo, x.satir.a, x.satir.b]), [
    ["tanik-ucreti", "2026-01-01 – 2026-12-31 · Günlük ücret · alt sınır", 130],
    ["tanik-ucreti", "2026-01-01 – 2026-12-31 · Günlük ücret · üst sınır", 200],
  ]);
  for (const x of r) {
    assert.equal(x.kaynakMetni, "Tanığa, tanıklık nedeniyle kaybettiği zamanla orantılı olarak günlük 130,00 ilâ 200,00 Türk Lirasına kadar ücret ödenir.");
    assert.equal(x.kaynakAdresi, ADRES);
    assert.match(x.neAnlama, /^Tanıklık ücret tarifesi yayımlandı \(CMK m\.61\); hukuk davalarında uygulanacak tutarı avukat onaylar$/);
  }
  // another start day on the page is used as it stands
  assert.equal(tanikOnerileri(metin.replace("1/1/2026", "1/7/2026"), ADRES, 2026)[0].satir.a, "2026-07-01 – 2026-12-31 · Günlük ücret · alt sınır");
});

test("20-S-08: a changed layout proposes nothing", () => {
  const { metin } = ayir("rg-tanik.txt");
  assert.deepEqual(tanikOnerileri(metin, ADRES, 2027), [], "another year's tariff");
  assert.deepEqual(tanikOnerileri(metin.replace("ilâ 200,00", "ile 200,00"), ADRES, 2026), []);
  assert.deepEqual(tanikOnerileri(metin.replace("130,00 ilâ 200,00", "250,00 ilâ 200,00"), ADRES, 2026), [], "lower limit above the upper");
  assert.deepEqual(tanikOnerileri(metin.replace("130,00", "0,00"), ADRES, 2026), []);
  assert.deepEqual(tanikOnerileri(metin.replace("Bu Tarife 1/1/2026 tarihinde yürürlüğe girer.", "Bu Tarife yayımı tarihinde yürürlüğe girer."), ADRES, 2026), []);
  assert.deepEqual(tanikOnerileri(metin.replace("1/1/2026", "1/1/2027"), ADRES, 2026), [], "start in another year");
  assert.deepEqual(tanikOnerileri(`${metin}\n${metin.split("\n")[1]}`, ADRES, 2026), [], "the sentence twice");
  assert.deepEqual(tanikOnerileri("", ADRES, 2026), []);
  assert.deepEqual(tanikOnerileri(undefined, ADRES, 2026), []);
});

test("20-S-08: the daily check runs it when the gazette index announces the family", async () => {
  const CP = { "ş": 0xfe, "Ş": 0xde, "ğ": 0xf0, "Ğ": 0xd0, "ı": 0xfd, "İ": 0xdd, "ü": 0xfc, "Ü": 0xdc, "ö": 0xf6, "Ö": 0xd6, "ç": 0xe7, "Ç": 0xc7, "’": 0x92, "–": 0x96, "î": 0xee, "â": 0xe2 };
  const ham = (h) => Buffer.from([...h].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : (CP[c] ?? 63))));
  const RG = "https://www.resmigazete.gov.tr/eskiler/2025/12/";
  const indeks = readFileSync(fileURLToPath(new URL("./ornekler/rg-fihrist-20251226.htm", import.meta.url)));
  const sayfa = ham(`<html><body>${ayir("rg-tanik.txt").metin.split("\n").filter(Boolean).map((s) => `<p>${s}</p>`).join("\n")}</body></html>`);
  const k = kur(async (adres) => adres === RG + "20251226.htm" ? new Response(indeks, { status: 200 }) : adres === ADRES ? new Response(sayfa, { status: 200 }) : new Response("", { status: 404 }));
  k.saat.an = Date.parse("2025-12-27T08:00:00Z");
  const d = (await k.yeni()("otomatik-kontrol", "sahip")).govde;
  assert.deepEqual(d.adaylar.filter((x) => x.kaynak === "belge-tanik").map((x) => x.satir.b), [130, 200]);
  assert.ok(d.gazeteOgeleri.some((o) => o.aile === "Tanıklık Ücret Tarifesi" && /CMK m\.61/.test(o.neAnlama)));
});
