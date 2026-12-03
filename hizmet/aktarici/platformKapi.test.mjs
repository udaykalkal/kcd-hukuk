// node --test hizmet/aktarici/platformKapi.test.mjs
// Platform lane 2.22: every test is named after the finding it covers (R-<n>).
// No live service is touched.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { deflateSync } from "node:zlib";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu, tabloIstegi, beklenenOzeti } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { YEDEK_KLASORU, driveSahte } from "./driveSahte.mjs";
import { yedekDrive, yedekHizmeti } from "./yedek.mjs";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { ofisli } from "./testOfis.mjs";
import { pdfMetni } from "./hesapDayanaklari.mjs";

const KOK = fileURLToPath(new URL("../..", import.meta.url));
const BAG = "baglantiDosyasi01";
const VERI = "veriDosyasi000001";
const AN = new Date("2026-11-26T07:00:00Z");
const sekme = (sekmeId, ad, sira, hucre) => ({ sekmeId, ad, sira, satir: 1000, sutun: 26, hucre, yapi: { donuk: 1, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } });
const kitap = (ad, sekmeler) => ({ ad, locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: sekmeler.map(([id, a, h], i) => sekme(id, a, i, h)) });
const DAVALAR = [["KCD NO", "KONU", "ÜCRET"], ["D-0001", "Alacak", 125000], ["D-0002", "Kira", 10]];
const EKIP = [["AD SOYAD", "E-POSTA", "ROL", "AKTİF"], ["Ayşe", "ayse@example.test", "yönetici", "EVET"]];
const KLASORLER = [["ROL", "BÜRO", "KLASÖR ID", "AD", "YAZMA"], ["yedekler", "KCD", YEDEK_KLASORU, "YEDEK", "VAR"]];
const NUMARALAR = [["TÜR", "TAVAN"], ["D", 10]];

async function kur({ kitaplar = [[BAG, kitap("Ayarlar", [[11, "EKİP", EKIP], [12, "KLASÖRLER", KLASORLER], [13, "NUMARALAR", NUMARALAR]])], [VERI, kitap("Dosyalar", [[1, "DAVALAR", DAVALAR]])]], sinir, f = firestoreSahte(), drive = driveSahte() } = {}) {
  const saat = { t: AN.getTime() };
  const simdi = () => new Date(saat.t);
  const kapi = veritabaniKapisi({ getir: f.getir, saat: simdi, ...(sinir ? { sinir } : {}) });
  const depo = tabloDeposu({ kapi, saat: simdi, canliAcik: () => true });
  for (const [id, k] of kitaplar) assert.equal((await depo.dosyaYaz("deneme", id, "tohum", k)).ok, true);
  const hizmet = yedekHizmeti({ depo, drive: yedekDrive({ iste: drive.iste, bekle: async () => {} }), klasor: async () => YEDEK_KLASORU, baglanti: () => BAG, surum: "t", saat: simdi });
  return { f, depo, kapi, hizmet, drive, saat, ilerle: (ms) => { saat.t += ms; } };
}
const hucre = async (d, aralik) => (await d.oku("deneme", VERI, aralik)).degerler[0];

// ---------- R-21 / R-42: the write door ----------

test("R-21: a cell write with no fingerprint is refused (today it is a legal write: beklenenUygun(undefined) is true)", async () => {
  const { depo } = await kur();
  const y = await depo.yazCok("deneme", VERI, "uye@example.test", [{ aralik: "'DAVALAR'!B2", degerler: [["ÜZERİNE YAZILDI"]] }]);
  assert.equal(y.ok, false, "a write with no `beklenen` must not be accepted for a cell that already holds a value");
});

test("R-21: updateCells is not open to a member on an ordinary workbook without any fingerprint", async () => {
  const { depo } = await kur();
  const y = await depo.duzenle("deneme", VERI, "uye@example.test", [{ updateCells: { start: { sheetId: 1, rowIndex: 1, columnIndex: 1 }, rows: [{ values: [{ userEnteredValue: { stringValue: "ÜZERİNE YAZILDI" } }] }], fields: "userEnteredValue" } }]);
  assert.equal(y.ok, false, "updateCells overwrote a cell with no 'still the value I read' check");
});

test("R-42: a valid fingerprint of one cell does not license a write of another cell", async () => {
  const { depo } = await kur();
  const okunan = (await depo.okuCok("deneme", VERI, ["'DAVALAR'!A1"])).degerler;
  const beklenen = { r: ["'DAVALAR'!A1"], h: beklenenOzeti(okunan) };
  const y = await depo.yazCok("deneme", VERI, "uye@example.test", [{ aralik: "'DAVALAR'!B2", degerler: [["BAŞKA HÜCRE"]] }], beklenen);
  assert.equal(y.ok, false, "the hash covers A1, the write is B2");
  assert.deepEqual(await hucre(depo, "'DAVALAR'!B2"), [["Alacak"]]);
});

test("R-42 (route): the same through POST /db/tablo/yaz", async () => {
  const { depo } = await kur();
  const okunan = (await depo.okuCok("deneme", VERI, ["'DAVALAR'!A1"])).degerler;
  const s = await tabloIstegi(depo, { alt: "yaz", yontem: "POST", kisi: "uye@example.test", yonetici: false, govde: { ortam: "deneme", dosya: VERI, yazimlar: [{ aralik: "'DAVALAR'!B2", degerler: [["BAŞKA HÜCRE"]] }], beklenen: { r: ["'DAVALAR'!A1"], h: beklenenOzeti(okunan) } } });
  assert.notEqual(s.durum, 200);
});

// ---------- R-22: the second wall ----------

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });
async function modelSunucusu() {
  const veri = mkdtempSync(join(tmpdir(), "platform-"));
  const SIR = "deneme-sirri-deneme-sirri-deneme-sirri";
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: [] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: async () => new Response("{}"), model: async () => assert.fail("the model must not be called") });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const gonder = (istem) => fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/model`, { method: "POST", headers: { cookie: `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}`, origin: "http://localhost:0", "content-type": "application/json" }, body: JSON.stringify({ istem }) });
  return gonder;
}
test("R-22: the model route refuses an open e-mail address (the page mask rewrites EPOSTA, the relay does not look)", async () => {
  const gonder = await modelSunucusu();
  const y = await gonder("Müvekkil Ali Veli, ali.veli@example.com adresinden yazdı.");
  assert.equal(y.status, 400, "an e-mail passed the second wall");
});
test("R-22: the model route refuses an open card number (Luhn-valid)", async () => {
  const gonder = await modelSunucusu();
  const y = await gonder("Ödeme 4111 1111 1111 1111 kartı ile yapıldı.");
  assert.equal(y.status, 400, "a card number passed the second wall");
});

// ---------- R-24: a photo failure after matching workbooks is not reported as partial ----------

test("R-24: a restore that rewrote photo bytes and then failed says it is partial", async () => {
  const o = await kur();
  const foto = (c) => `data:image/png;base64,${Buffer.from(`foto-${c}`).toString("base64")}`;
  const idler = Array.from({ length: 51 }, (_, i) => `foto${String(i).padStart(6, "0")}`);
  assert.equal((await o.depo.fotolariYaz("deneme", new Map(idler.map((id) => [id, foto("A")])))).ok, true);
  const r = await o.hizmet.al("deneme", { kim: "ayse@example.test" });
  assert.equal(r.ok, true);
  o.ilerle(3600_000);
  // after the backup, one photo changes; the workbooks stay exactly as backed up
  assert.equal((await o.depo.fotolariYaz("deneme", new Map([[idler[0], foto("B")]]))).ok, true);
  o.ilerle(3600_000);
  // the second photo batch (51 photos = 50 + 1) is refused
  const asil = o.kapi.yazdir.bind(o.kapi);
  let parti = 0;
  o.kapi.yazdir = async (yap) => {
    if (yap("k").some((w) => w.update?.name.includes("/ekipFoto/")) && ++parti === 2) return { ok: false, kod: "baglanti_yok" };
    return asil(yap);
  };
  const g = await o.hizmet.geriYukle("deneme", "ayse@example.test", r.son.dosyaId, r.son.ad);
  assert.equal(g.ok, false);
  const bayt = (await o.depo.fotolariOku("deneme")).get(idler[0]);
  assert.equal(bayt, foto("A"), "premise: the first photo batch really did change live bytes");
  assert.equal(g.yarim, true, "photo bytes were rewritten and the restore stopped: it must be reported as partial");
});

// ---------- R-25: the day's write ceiling holds because one copy of the service runs ----------
// The counter is kept in each copy's memory, so two copies could together pass the ceiling. The decision of 2.22: the ceiling stays
// as it is and the number of copies is fixed at one, in ONE place (the publish workflow), which this test reads.

test("R-25: the publish workflow names the number of copies once, and it is 1", () => {
  const yml = readFileSync(join(KOK, ".github/workflows/yayin.yml"), "utf8");
  assert.match(yml, /^ {2}MAKS_ORNEK: "1"$/m, "the one place that names the number of copies");
  const bayraklar = yml.match(/--max-instances\s+\S+/g) ?? [];
  assert.deepEqual(bayraklar, ['--max-instances "$MAKS_ORNEK"'], "every deploy reads the number from that one place");
  const paket = JSON.parse(readFileSync(join(KOK, "package.json"), "utf8"));
  assert.ok(!JSON.stringify(paket.scripts).includes("max-instances"), "no second place in package.json");
});

test("R-25: with one copy the day's counter never passes the ceiling", async () => {
  const f = firestoreSahte();
  const saat = () => new Date("2026-11-25T10:00:00Z");
  const a = veritabaniKapisi({ getir: f.getir, saat, sinir: 4 });
  await a.kotaTazele();
  const yaz = (n) => a.yazdir((kok) => [{ update: { name: `${kok}/ortam/deneme/notlar/N-${n}`, fields: { metin: { stringValue: "x" } } } }]);
  const sonuc = [await yaz(1), await yaz(2), await yaz(3), await yaz(4), await yaz(5)];
  const kota = [...f.belgeler.entries()].find(([ad]) => ad.includes("/kota/"));
  assert.ok(Number(kota?.[1]?.fields?.yazilan?.integerValue ?? 0) <= 4, sonuc.map((x) => x.kod ?? "ok").join(","));
  assert.equal(sonuc[4].ok, false);
});

// ---------- R-27: the calendar call has no deadline ----------

test("R-27: a calendar call that never answers is cut off by the relay within a few seconds", { timeout: 20_000 }, async () => {
  const o = await ofisli(async (adres) => {
    const s = String(adres);
    if (s.includes("oauth2.googleapis.com")) return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    // hangs for ever (R27_KONTROL=1 is the control run: it answers at once, proving the route reaches this call)
    if (s.includes("/calendar/v3/")) return process.env.R27_KONTROL ? new Response('{"items":[]}', { headers: { "content-type": "application/json" } }) : new Promise(() => {});
    return new Response("{}");
  }, [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "uye@example.test", "Evet"]]], [2, "TAKVİMLER", [["BÜRO", "ROL", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", "kcd.durusma@example.test", "VAR"]]]]);
  const veri = mkdtempSync(join(tmpdir(), "platform-"));
  const SIR = "deneme-sirri-deneme-sirri-deneme-sirri";
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir, disCagriSuresi: 1500 });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const sinyal = AbortSignal.timeout(8000);
  const y = await fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/takvim/v3/calendars/${encodeURIComponent("kcd.durusma@example.test")}/events?timeMin=2026-12-01T00:00:00Z`, { headers: { cookie: `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}`, origin: "http://localhost:0" }, signal: sinyal }).catch((e) => ({ status: `no answer in 8 s (${e.name})` }));
  assert.equal(y.status, 504, String(y.status));
});

// ---------- R-28: tariff PDF inflate has no output cap ----------

test("R-28: pdfMetni does not inflate a stream into hundreds of megabytes", () => {
  const dosya = join(mkdtempSync(join(tmpdir(), "platform-")), "bomba.mjs");
  writeFileSync(dosya, `
    import { deflateSync } from "node:zlib";
    import { pdfMetni } from ${JSON.stringify(new URL("./hesapDayanaklari.mjs", import.meta.url).href)};
    const sifir = deflateSync(Buffer.alloc(400 * 1024 * 1024), { level: 9 });
    const pdf = Buffer.concat([Buffer.from("%PDF-1.4\\n1 0 obj\\n<< /Filter /FlateDecode >>\\nstream\\n", "latin1"), sifir, Buffer.from("\\nendstream\\n%%EOF", "latin1")]);
    const once = process.resourceUsage().maxRSS;
    pdfMetni(pdf);
    console.log(JSON.stringify({ artisMB: Math.round((process.resourceUsage().maxRSS - once) / 1024), pdfKB: Math.round(pdf.length / 1024) }));
  `);
  const c = spawnSync(process.execPath, [dosya], { encoding: "utf8", timeout: 60_000 });
  const o = JSON.parse(c.stdout.trim().split("\n").at(-1));
  assert.ok(o.artisMB < 100, `a ${o.pdfKB} KB stream grew the process by ${o.artisMB} MB`);
});

// ---------- R-30: the publish paths and the health probe ----------

test("R-30: there is no local publish script that deploys with traffic at once; if there is one it goes through the candidate", () => {
  const paket = JSON.parse(readFileSync(join(KOK, "package.json"), "utf8"));
  assert.ok(!paket.scripts.yayinla || /--no-traffic/.test(paket.scripts.yayinla));
  assert.ok(!Object.values(paket.scripts).some((x) => /gcloud run deploy/.test(x) && !/--no-traffic/.test(x)), "no script deploys with traffic at once");
});

test("R-30: the candidate probe opens the health route, which reads the database", () => {
  const yml = readFileSync(join(KOK, ".github/workflows/yayin.yml"), "utf8");
  const aday = yml.slice(yml.indexOf("Açmadan yokla"), yml.indexOf("Yayına al"));
  assert.match(aday, /\/aktarici\/saglik/);
  assert.match(aday, /"db":true/);
});

async function saglikSunucusu({ sekmeler = [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "uye@example.test", "Evet"]]]] } = {}) {
  const o = await ofisli(async () => new Response("{}"), sekmeler);
  const veri = mkdtempSync(join(tmpdir(), "platform-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: "deneme-sirri-deneme-sirri-deneme-sirri", dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  let an = 1_000_000;
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir, simdi: () => an });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  return { o, ilerle: (ms) => (an += ms), git: () => fetch(`http://127.0.0.1:${sunucu.address().port}/aktarici/saglik`) };
}

test("R-30: /aktarici/saglik needs no sign-in, answers nothing but a boolean, and says false when the database cannot be read", async () => {
  const s = await saglikSunucusu();
  const iyi = await s.git();
  assert.equal(iyi.status, 200);
  assert.deepEqual(await iyi.json(), { db: true });
  s.o.durum.kapali = true; // the database now answers 503
  s.ilerle(60_000); // past the short memory of the last answer
  const kotu = await s.git();
  assert.equal(kotu.status, 503);
  assert.deepEqual(await kotu.json(), { db: false });
});

test("R-30: the probe is not a way to run up reads: callers within 30 seconds share one database read", async () => {
  const s = await saglikSunucusu();
  await s.git();
  const once = s.o.durum.cagri.length;
  for (let i = 0; i < 20; i++) assert.equal((await s.git()).status, 200);
  assert.equal(s.o.durum.cagri.length, once);
});

// ---------- R-46: sign out everywhere ----------

test("R-46: 'sign out everywhere' does not answer {iptal:true} when the durable record could not be written", async () => {
  const o = await ofisli(async (adres) => new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 })), [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "uye@example.test", "Evet"]]]]);
  const veri = mkdtempSync(join(tmpdir(), "platform-"));
  const SIR = "deneme-sirri-deneme-sirri-deneme-sirri";
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: ["sahip@example.test"] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const cookie = `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}`;
  assert.equal((await fetch(`${taban}/aktarici/durum`, { headers: { cookie } })).status, 200); // warms the list and the team cache
  o.durum.kapali = true; // the database now answers 503
  const y = await fetch(`${taban}/aktarici/oturum/hepsini-kapat`, { method: "POST", headers: { cookie, origin: "http://localhost:0" } });
  const g = await y.json();
  assert.notDeepEqual(g, { iptal: true }, "told the lawyer other sessions are dead, while only this process knows");
});

// ---------- R-27: the fixed event id passes the calendar door, only on a new event ----------

test("R-27: a new event may carry a fixed id of Calendar's alphabet; a change or a badly formed id may not", async () => {
  const { takvimIstegiHazirla } = await import("./koruma.mjs");
  const gonder = (yontem, govde) => JSON.parse(takvimIstegiHazirla({ yontem, sorgu: new URLSearchParams(), govde: Buffer.from(JSON.stringify(govde)) }).govde.toString("utf8"));
  assert.equal(gonder("POST", { summary: "x", id: "0123456789abcdef0123456789abcdef" }).id, "0123456789abcdef0123456789abcdef");
  assert.equal(gonder("PATCH", { summary: "x", id: "0123456789abcdef0123456789abcdef" }).id, undefined);
  for (const kotu of ["AB", "abcdw", "a b c d e", "../../x", 5]) assert.equal(gonder("POST", { summary: "x", id: kotu }).id, undefined, String(kotu));
});

// ---------- R-28 / R-44 / R-9: the case-law door of the relay ----------

async function ictihatSunucusu(makine, ek = {}) {
  const veri = mkdtempSync(join(tmpdir(), "platform-"));
  const SIR = "deneme-sirri-deneme-sirri-deneme-sirri";
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", yoneticiler: [], ictihatAdres: "http://ictihat.ic:8765", ictihatAnahtari: "gizli" }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const giden = [];
  const getir = async (adres, init = {}) => {
    giden.push(String(adres));
    return makine(String(adres), init);
  };
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir, ...ek });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const git = (yol) => fetch(`http://127.0.0.1:${sunucu.address().port}${yol}`, { headers: { cookie: `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000)}` }, signal: AbortSignal.timeout(8000) }).catch((e) => ({ status: `no answer (${e.name})` }));
  return { git, giden };
}

test("R-28: a case-law machine that never answers is cut off by the relay (504), not waited for", { timeout: 20_000 }, async () => {
  const s = await ictihatSunucusu(() => new Promise(() => {}), { disCagriSuresi: 1200 });
  const y = await s.git("/aktarici/ictihat/ara?q=kira");
  assert.equal(y.status, 504, String(y.status));
});

test("R-44: a search that skips more than 500 is refused by the relay before the machine is asked", async () => {
  const s = await ictihatSunucusu(async () => new Response('{"donen":0,"sonuclar":[],"sorgu":"","aranan":[],"basarisiz":[]}'));
  assert.equal((await s.git("/aktarici/ictihat/ara?q=kira&atla=100000000")).status, 400);
  assert.equal(s.giden.length, 0, "nothing was forwarded");
  assert.equal((await s.git("/aktarici/ictihat/ara?q=kira&atla=500")).status, 200);
  assert.equal(s.giden.length, 1);
});

test("R-9: the machine's list of failed sources and its 503 `ictihat_kaynak_yok` reach the page unchanged", async () => {
  const kismen = { donen: 0, sonuclar: [], sorgu: "x", aranan: ["yargitay", "danistay"], basarisiz: ["danistay"] };
  const s1 = await ictihatSunucusu(async () => new Response(JSON.stringify(kismen), { headers: { "content-type": "application/json" } }));
  const y1 = await s1.git("/aktarici/ictihat/ara?q=kira");
  assert.deepEqual([y1.status, (await y1.json()).basarisiz], [200, ["danistay"]]);
  const s2 = await ictihatSunucusu(async () => new Response(JSON.stringify({ kod: "ictihat_kaynak_yok", basarisiz: ["yargitay"], aranan: ["yargitay"] }), { status: 503, headers: { "content-type": "application/json" } }));
  const y2 = await s2.git("/aktarici/ictihat/ara?q=kira");
  const g2 = await y2.json();
  assert.deepEqual([y2.status, g2.kod, g2.basarisiz], [503, "ictihat_kaynak_yok", ["yargitay"]]);
});

// ---------- R-45: the checked address is the address that is connected to ----------

test("R-45: the name is resolved once and the connection goes to that checked address; a name that answers with a private one is refused", async () => {
  const { sabitAdresliGetir } = await import("./sabitGetir.mjs");
  const { PassThrough } = await import("node:stream");
  const baglanilan = [];
  const istek = (secenek, cevap) => {
    baglanilan.push(secenek);
    const yaz = [];
    const g = new PassThrough();
    g.on("data", (x) => yaz.push(x));
    queueMicrotask(() => {
      const yanit = new PassThrough();
      yanit.statusCode = 200;
      yanit.headers = { "content-type": "application/json" };
      cevap(yanit);
      yanit.end('{"data":[]}');
    });
    g.destroy = () => {};
    return g;
  };
  let cozumSayisi = 0;
  const cozucu = async () => (++cozumSayisi, [{ address: "93.184.216.34", family: 4 }]);
  const getir = sabitAdresliGetir({ cozucu, istek });
  const y = await getir("https://api.ornek.com/v1/models", { method: "GET", headers: { authorization: "Bearer k" } });
  assert.equal(y.status, 200);
  assert.deepEqual(await y.json(), { data: [] });
  assert.equal(cozumSayisi, 1, "resolved once");
  // the socket's own lookup answers the checked address whatever it is asked, both ways Node calls it
  const lookup = baglanilan[0].lookup;
  assert.deepEqual(await new Promise((r) => lookup("api.ornek.com", {}, (e, a, f) => r([e, a, f]))), [null, "93.184.216.34", 4]);
  assert.deepEqual(await new Promise((r) => lookup("api.ornek.com", { all: true }, (e, l) => r([e, l]))), [null, [{ address: "93.184.216.34", family: 4 }]]);
  assert.equal(baglanilan[0].servername, "api.ornek.com", "the name stays for the certificate");
  // a private answer (even beside a public one), a plain http address and a redirect are all refused
  const ozel = sabitAdresliGetir({ cozucu: async () => [{ address: "93.184.216.34", family: 4 }, { address: "169.254.169.254", family: 4 }], istek });
  await assert.rejects(() => ozel("https://api.ornek.com/v1/models"), /adres_ozel/);
  await assert.rejects(() => getir("http://api.ornek.com/v1/models"), /https_gerekli/);
  const yonlendiren = sabitAdresliGetir({ cozucu, istek: (s, cb) => istek(s, (y2) => { y2.statusCode = 302; cb(y2); }) });
  await assert.rejects(() => yonlendiren("https://api.ornek.com/v1/models"), /redirect/);
});

test("R-45: the Anthropic-style 'diger' path (SDK client) uses the pinned fetch: a name that rebinds to a private address never gets a request", async () => {
  const { sabitAdresliGetir } = await import("./sabitGetir.mjs");
  const { modelCagir } = await import("./modelAdaptor.mjs");
  let istekSayisi = 0;
  let sdkSecenek = null;
  // a stand-in for the SDK: it keeps the options it was given and sends its first request through the `fetch` option, as the real client does
  class SahteSdk {
    static AuthenticationError = class {};
    static PermissionDeniedError = class {};
    static RateLimitError = class {};
    static APIError = class {};
    constructor(secenek) {
      sdkSecenek = secenek;
      this.beta = { messages: { stream: () => { const p = secenek.fetch("https://api.ornek.com/v1/messages", { method: "POST", headers: new Headers({ "x-api-key": "k" }), body: "{}" }); p.catch(() => {}); return { on() {}, finalMessage: () => p }; } } };
    }
  }
  const getir = sabitAdresliGetir({ cozucu: async () => [{ address: "169.254.169.254", family: 4 }], istek: () => { istekSayisi++; throw new Error("must not connect"); } });
  await assert.rejects(() => modelCagir({ sdk: SahteSdk, anahtar: "k", model: "m", istem: "x", taban: "https://api.ornek.com", eforYok: true, tekDeneme: true, getir }), (e) => e.kod === "ulasilamadi");
  assert.equal(sdkSecenek.baseURL, "https://api.ornek.com");
  assert.equal(istekSayisi, 0, "the private address was never connected to");
});

test("R-46: the page's Çıkış (asks for JSON) is told `kalici: false` when the database could not hold the sign-out; a plain form post is still redirected", async () => {
  const o = await ofisli(async () => new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 })), [[1, "EKİP", [["KISA AD", "E-POSTA", "AKTİF"], ["AY", "uye@example.test", "Evet"]]]]);
  const veri = mkdtempSync(join(tmpdir(), "platform-"));
  const SIR = "deneme-sirri-deneme-sirri-deneme-sirri";
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const cookie = `kcd_o=${oturumImzala(SIR, "uye@example.test", Date.now() + 60_000, { s: "oturum-1", b: Date.now() + 60_000 })}`;
  const cik = (ek) => fetch(`${taban}/aktarici/oturum/cikis`, { method: "POST", redirect: "manual", headers: { cookie, origin: "http://localhost:0", ...ek } });
  assert.equal((await fetch(`${taban}/aktarici/durum`, { headers: { cookie } })).status, 200);
  const iyi = await cik({ accept: "application/json" });
  assert.deepEqual(await iyi.json(), { iptal: true });
  o.durum.kapali = true;
  const kotu = await cik({ accept: "application/json" });
  assert.deepEqual(await kotu.json(), { iptal: true, kalici: false });
  const form = await cik({});
  assert.equal(form.status, 303);
});
