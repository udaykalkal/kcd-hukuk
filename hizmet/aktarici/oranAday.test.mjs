// node --test hizmet/aktarici/oranAday.test.mjs
// 17-S-03 (contract C-4.6): POST /aktarici/oran/metinden-adaylar reads one known source's published text on request and returns
// proposed rows { tablo, satir: { a, b }, kaynakMetni, kaynakAdresi }[]. Nothing is written; a person approves every row.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { DAYANAKLAR } from "./hesapDayanaklari.mjs";

const SIR = "deneme-sirri";
const ORIGIN = "http://localhost:0";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}`, origin: ORIGIN, "content-type": "application/json" });
const KIDEM = DAYANAKLAR.find((d) => d.tablo === "belge-kidem-2026");
const YIL = Number(new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Europe/Istanbul" }).format(new Date()));
const METIN = `Kıdem Tazminatı Tavanı (TL)
01.01.${YIL - 1} - 30.06.${YIL - 1}   40.000,00
01.07.${YIL - 1} - 31.12.${YIL - 1}   41.500,50
01.01.${YIL} - 30.06.${YIL}   43.000,00 TL`;
const PDF = Buffer.concat([
  Buffer.from("%PDF-1.7\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n"),
  deflateSync(Buffer.from("BT\n" + METIN.split("\n").map((x) => "<" + Buffer.from(x, "utf16le").swap16().toString("hex") + "> Tj\n").join("") + "ET\n", "latin1")),
  Buffer.from("\nendstream\nendobj\n%%EOF"),
]);

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });
async function kur(getir, yayinlar = { "belge-kidem-2026": { tablo: "belge-kidem-2026", ad: KIDEM.ad, adres: KIDEM.adres, gruplar: KIDEM.gruplar, kabul: "", surum: "x" } }) {
  const veri = mkdtempSync(join(tmpdir(), "oranaday-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, istemciId: "i", istemciSirri: "s", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  writeFileSync(join(veri, "oran.json"), JSON.stringify({ surum: 3, yayinlar, oneriler: [] }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  return { veri, taban: `http://127.0.0.1:${sunucu.address().port}`, kapat: () => new Promise((r) => sunucu.close(r)) };
}
const cagir = (a, kim, govde, yontem = "POST") => fetch(`${a.taban}/aktarici/oran/metinden-adaylar`, { method: yontem, headers: kim ? cerez(kim) : { origin: ORIGIN }, ...(yontem === "GET" ? {} : { body: typeof govde === "string" ? govde : JSON.stringify(govde) }) });

test("17-S-03: the administrator gets the proposed rows of a source (C-4.6) with the quoted text; nothing is written and only the source's own address is asked", async () => {
  const gidenler = [];
  const getir = async (adres, init) => { gidenler.push(String(adres)); return String(adres) === KIDEM.adres ? new Response(PDF, { headers: { "content-type": "application/pdf" } }) : new Response("{}", { status: 404 }); };
  const a = await kur(getir);
  const oranOnce = readFileSync(join(a.veri, "oran.json"), "utf8");
  const y = await cagir(a, "sahip@example.test", { tablo: "belge-kidem-2026" });
  assert.equal(y.status, 200);
  const satirlar = await y.json();
  assert.ok(Array.isArray(satirlar));
  assert.deepEqual(satirlar.map((s) => [s.tablo, s.satir.a, s.satir.b]), [
    ["kidem-tavani", `${YIL - 1}-01-01 – ${YIL - 1}-06-30`, 40000],
    ["kidem-tavani", `${YIL - 1}-07-01 – ${YIL - 1}-12-31`, 41500.5],
    ["kidem-tavani", `${YIL}-01-01 – ${YIL}-06-30`, 43000],
  ]);
  assert.equal(satirlar[2].kaynakMetni, `01.01.${YIL} - 30.06.${YIL} 43.000,00 TL`);
  assert.equal(satirlar[2].kaynakAdresi, KIDEM.adres);
  assert.deepEqual(gidenler, [KIDEM.adres]);
  assert.equal(readFileSync(join(a.veri, "oran.json"), "utf8"), oranOnce, "the review record is not changed by asking");
  await a.kapat();
});

test("17-S-03: the proposal route is the administrator's POST only; the source must be one the review already knows; the address is never the caller's", async () => {
  const gidenler = [];
  const getir = async (adres) => { gidenler.push(String(adres)); return new Response(PDF, { headers: { "content-type": "application/pdf" } }); };
  const a = await kur(getir);
  assert.deepEqual([(await cagir(a, null, { tablo: "belge-kidem-2026" })).status], [401]);
  const uye = await cagir(a, "uye@example.test", { tablo: "belge-kidem-2026" });
  assert.deepEqual([uye.status, (await uye.json()).kod], [403, "yonetici_degil"]);
  assert.equal((await cagir(a, "sahip@example.test", {}, "GET")).status, 405);
  const bozuk = await cagir(a, "sahip@example.test", "{kirik");
  assert.deepEqual([bozuk.status, (await bozuk.json()).kod], [400, "istek_bozuk"]);
  for (const tablo of ["belge-yok", "kanun-3095", "https://kotu.example/x.pdf", "__proto__", undefined, 7]) {
    const y = await cagir(a, "sahip@example.test", { tablo, adres: "https://kotu.example/x.pdf" });
    assert.deepEqual([y.status, (await y.json()).kod], [404, "kaynak_yok"], String(tablo));
  }
  assert.deepEqual(gidenler, [], "nothing was fetched for any of these");
  await a.kapat();
});

test("17-S-03: a source with no reader gives an empty list, and a page that cannot be read gives 502 ulasilamadi (never an invented row)", async () => {
  const bilirkisi = DAYANAKLAR.find((d) => d.tablo === "belge-bilirkisi-2026");
  const a = await kur(async () => new Response("bozuk", { headers: { "content-type": "application/pdf" } }), {
    "belge-kidem-2026": { tablo: "belge-kidem-2026", adres: KIDEM.adres },
    "belge-bilirkisi-2026": { tablo: "belge-bilirkisi-2026", adres: bilirkisi.adres },
  });
  const yok = await cagir(a, "sahip@example.test", { tablo: "belge-bilirkisi-2026" });
  assert.deepEqual([yok.status, await yok.json()], [200, []]);
  const bozuk = await cagir(a, "sahip@example.test", { tablo: "belge-kidem-2026" });
  assert.deepEqual([bozuk.status, (await bozuk.json()).kod], [502, "ulasilamadi"]);
  await a.kapat();
});
