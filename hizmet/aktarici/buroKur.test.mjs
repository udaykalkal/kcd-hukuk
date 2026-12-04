// node --test hizmet/aktarici/buroKur.test.mjs
// "Büro ekle": who may, what Google must confirm first, which cells are written, and that nothing else changes.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ofisli } from "./testOfis.mjs";
import { aktariciKur, oturumImzala } from "./aktarici.mjs";
import { silmeIstegiMi } from "./koruma.mjs";

const SIR = "deneme-sirri";
const cerez = (eposta) => ({ cookie: `kcd_o=${oturumImzala(SIR, eposta, Date.now() + 60_000)}` });
const ORIGIN = "http://localhost:0";
const YONETICI = "sahip@example.test";
const UYE = "uye@example.test";
const KLASOR = "application/vnd.google-apps.folder";

const KCD_TAKVIM = "kcd@group.calendar.example.test";
const YENI_DURUSMA = "yeni.durusma@group.calendar.example.test";
const YENI_GOREV = "yeni.gorev@group.calendar.example.test";
const OKUNUR = "salt.okunur@group.calendar.example.test";
const ULASILMAZ = "yok@group.calendar.example.test";

const [UYG, MUV, GELIR, USTU, YENI_MUV, YENI_SABLON, GELIR_ICI, KOKTE] = ["uygulamaKlasor0001", "muvekkilKokKcd0001", "ozelGelirKlasoru001", "buyukUstKlasor0001", "yeniMuvekkilKoku001", "yeniSablonKlasoru01", "gelirIcindeki000001", "suruculeriKoku0001"];
const kl = (name, ust, ek = {}) => ({ name, mimeType: KLASOR, trashed: false, parents: ust ? [ust] : [], capabilities: { canAddChildren: true }, ...ek });
const DRIVE = {
  surucu0000000001: kl("Drive'ım", null),
  [USTU]: kl("Her şey", "surucu0000000001"),
  [UYG]: kl("9- UYGULAMA", USTU),
  [MUV]: kl("8- MÜVEKKİL", USTU),
  [GELIR]: kl("Gelir", USTU),
  [GELIR_ICI]: kl("Gelir alt", GELIR),
  [YENI_MUV]: kl("1- MÜVEKKİL LİSTESİ", "baskaUst000000001"),
  baskaUst000000001: kl("Ortak", "surucu0000000001"),
  [YENI_SABLON]: kl("Şablonlar", UYG, { capabilities: { canAddChildren: false } }),
  [KOKTE]: kl("Kök", null),
  copte000000000001: kl("Eski", "baskaUst000000001", { trashed: true }),
  belge000000000001: { name: "a.docx", mimeType: "application/msword", trashed: false, parents: ["baskaUst000000001"] },
};
const TAKVIM = { [KCD_TAKVIM]: "owner", [YENI_DURUSMA]: "writer", [YENI_GOREV]: "owner", [OKUNUR]: "reader" };

const SEKMELER = () => [
  [1, "BÜROLAR", [["KOD", "AD", "RENK", "ANA BÜRO"], ["KCD", "Örnek Büro", "#039be5", "Evet"], ["AYH", "Başka Büro", "#33b679", "Hayır"]]],
  [2, "TAKVİMLER", [["BÜRO", "ROL", "TAKVİM ID", "YAZMA"], ["KCD", "duruşma", KCD_TAKVIM, "VAR"], ["AYH", "duruşma", OKUNUR, "YOK"]]],
  [3, "KLASÖRLER", [["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"], ["uygulama", "KCD", UYG, "9- UYGULAMA", "VAR"], ["müvekkil kökü", "KCD", MUV, "8- MÜVEKKİL", "VAR"], ["gelir", "KCD", GELIR, "Gelir", "VAR"]]],
  [4, "EKİP", [["KISA AD", "AD", "BÜRO", "E-POSTA", "AKTİF"], ["UY", "Üye", "KCD", UYE, "E"], ["IK", "İkinci", "", "ikinci@example.test", "E"]]],
  [5, "AYARLAR", [["ANAHTAR", "DEĞER"], ["a", "b"]]],
];
const ARALIKLAR = ["'BÜROLAR'!A1:Z10", "'TAKVİMLER'!A1:Z10", "'KLASÖRLER'!A1:Z12", "'EKİP'!A1:E3"];

const acik = [];
after(() => { for (const s of acik) { s.closeAllConnections?.(); s.close(); } });

async function ofis() {
  const giden = [];
  const google = async (adres, init = {}) => {
    const u = new URL(adres);
    if (u.host === "oauth2.googleapis.com") return new Response(JSON.stringify({ access_token: "ofis", expires_in: 3600 }));
    assert.equal(silmeIstegiMi(adres, init), false);
    giden.push({ yontem: init.method ?? "GET", yol: u.pathname });
    const t = /^\/calendar\/v3\/calendars\/([^/]+)\/events$/.exec(u.pathname);
    if (t) {
      const rol = TAKVIM[decodeURIComponent(t[1])];
      return rol ? new Response(JSON.stringify({ summary: "Takvim adı", accessRole: rol, items: [] })) : new Response("{}", { status: 404 });
    }
    const f = DRIVE[u.pathname.split("/").at(-1)];
    return new Response(JSON.stringify(f ?? {}), { status: f ? 200 : 404 });
  };
  const o = await ofisli(google, SEKMELER());
  const veri = mkdtempSync(join(tmpdir(), "buro-"));
  writeFileSync(join(veri, "ayar.json"), JSON.stringify({ oturumSirri: SIR, dbCanli: true, istemciId: "i", istemciSirri: "s", baglanti: "bag", yoneticiler: [YONETICI] }));
  writeFileSync(join(veri, "jeton.json"), JSON.stringify({ yenileme: "r" }));
  const { sunucu } = aktariciKur({ veri, sayfa: join(veri, "yok.html"), port: 0, getir: o.getir });
  await new Promise((r) => sunucu.listen(0, "127.0.0.1", r));
  acik.push(sunucu);
  const taban = `http://127.0.0.1:${sunucu.address().port}`;
  const iste = async (govde, kim = YONETICI, origin = ORIGIN) => {
    const y = await fetch(`${taban}/aktarici/buro`, { method: "POST", headers: { ...(kim ? cerez(kim) : {}), origin, "content-type": "application/json" }, body: JSON.stringify(govde) });
    return { durum: y.status, ...(await y.json()) };
  };
  const oku = async () => (await (await fetch(`${taban}/aktarici/db/tablo/oku`, { method: "POST", headers: { ...cerez(YONETICI), origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ ortam: "canli", dosya: "bag", araliklar: ARALIKLAR }) })).json()).degerler;
  const takvimler = async () => (await (await fetch(`${taban}/aktarici/takvim`, { headers: cerez(UYE) })).json()).takvimler;
  return { taban, iste, oku, takvimler, giden };
}

const YENI = { is: "kaydet", yeni: true, kod: "yeni", ad: "Yeni Büro", renk: "#AA3355", durusma: YENI_DURUSMA, gorev: YENI_GOREV, muvekkil: `https://drive.google.com/drive/folders/${YENI_MUV}`, kisiler: ["UY", "IK"] };

test("only a signed-in yönetici, from the program's own page", async () => {
  const o = await ofis();
  assert.equal((await o.iste(YENI, null)).durum, 401);
  assert.deepEqual([(await o.iste(YENI, UYE)).durum, (await o.iste(YENI, UYE)).kod], [403, "yonetici_degil"]);
  assert.equal((await o.iste(YENI, YONETICI, "https://kotu.example")).durum, 403);
  assert.equal(o.giden.length, 0);
});

test("a calendar is confirmed by Google: reachable or not, writable or not", async () => {
  const o = await ofis();
  assert.deepEqual(await o.iste({ is: "takvim-dene", takvim: YENI_DURUSMA }), { durum: 200, ok: true, id: YENI_DURUSMA, ad: "Takvim adı", yazilir: true });
  assert.equal((await o.iste({ is: "takvim-dene", takvim: OKUNUR })).yazilir, false);
  assert.equal((await o.iste({ is: "takvim-dene", takvim: ULASILMAZ })).kod, "buro_takvim_bulunamadi");
  for (const kotu of ["", "primary", "a b@c.test", "x@y.test/events", "../x@y.test", "https://calendar.google.com/x"]) assert.equal((await o.iste({ is: "takvim-dene", takvim: kotu })).kod, "buro_takvim_adresi", kotu);
  // trying writes nothing and sends no entry
  assert.equal(o.giden.every((g) => g.yontem === "GET"), true);
});

test("a folder must be alive, below the drive's top, outside the private folders and not around a bound one", async () => {
  const o = await ofis();
  const dene = async (adres, tur = "muvekkil", kod = "YENI") => (await o.iste({ is: "klasor-dene", adres, tur, kod }));
  assert.deepEqual(await dene(YENI_MUV), { durum: 200, ok: true, ad: "1- MÜVEKKİL LİSTESİ", yazilir: true });
  // templates may live inside the program's folder; the client root may not, and nothing may live in the income folder
  assert.equal((await dene(YENI_SABLON, "sablon")).yazilir, false);
  assert.equal((await dene(YENI_SABLON, "muvekkil")).kod, "buro_klasor_ozel");
  assert.equal((await dene(GELIR_ICI)).kod, "buro_klasor_ozel");
  assert.equal((await dene(GELIR_ICI, "sablon")).kod, "buro_klasor_ozel");
  assert.equal((await dene(USTU)).kod, "buro_klasor_kapsiyor");
  assert.equal((await dene(MUV)).kod, "buro_klasor_bagli");
  assert.equal((await dene(GELIR)).kod, "buro_klasor_bagli");
  assert.equal((await dene(KOKTE)).kod, "buro_klasor_kok");
  assert.equal((await dene("surucu0000000001")).kod, "buro_klasor_kok");
  assert.equal((await dene("copte000000000001")).kod, "buro_klasor_copte");
  assert.equal((await dene("belge000000000001")).kod, "buro_klasor_degil");
  assert.equal((await dene("hicolmayan0000001")).kod, "buro_klasor_yok");
  assert.equal((await dene("kısa")).kod, "buro_klasor_adresi");
  assert.equal((await dene(YENI_MUV, "yedekler")).kod, "buro_klasor_turu");
});

test("a new büro: its row, its calendars, its folder and its people are written; nothing else moves", async () => {
  const o = await ofis();
  const once = await o.oku();
  assert.deepEqual(await o.iste(YENI), { durum: 200, ok: true, kod: "YENİ", notlar: [] });
  const [buro, takvim, klasor, ekip] = await o.oku();
  assert.deepEqual(buro[0], ["KOD", "AD", "RENK", "ANA BÜRO", "KLASÖR YAZMA"]);
  assert.deepEqual(buro.slice(1, 3), once[0].slice(1));
  assert.deepEqual(buro[3], ["YENİ", "Yeni Büro", "#aa3355", "Hayır", "VAR"]);
  assert.deepEqual(takvim.slice(0, 3), once[1]);
  assert.deepEqual(takvim.slice(3), [["YENİ", "duruşma", YENI_DURUSMA, "VAR"], ["YENİ", "görev", YENI_GOREV, "VAR"]]);
  assert.deepEqual(klasor.slice(0, 4), once[2]);
  assert.deepEqual(klasor[4], ["müvekkil kökü", "YENİ", YENI_MUV, "1- MÜVEKKİL LİSTESİ", "VAR"]);
  assert.deepEqual([ekip[1][2], ekip[2][2]], ["KCD+YENİ", "KCD+YENİ"]);
  // the relay serves the new calendar at once
  assert.equal((await o.takvimler()).some((t) => t.id === YENI_GOREV && t.yazma), true);
  // a second try with the same code is refused
  assert.equal((await o.iste({ ...YENI, durusma: "", gorev: "", muvekkil: "", kisiler: [] })).kod, "buro_kod_var");
});

test("what Google does not confirm is not bound, and then nothing at all is written", async () => {
  const o = await ofis();
  const once = JSON.stringify(await o.oku());
  for (const [istek, kod] of [
    [{ ...YENI, gorev: ULASILMAZ }, "buro_takvim_bulunamadi"],
    [{ ...YENI, muvekkil: GELIR_ICI }, "buro_klasor_ozel"],
    [{ ...YENI, sablon: YENI_MUV }, "buro_klasor_bagli"],
    [{ ...YENI, kod: "Büro" }, "buro_kod_gecersiz"],
    [{ ...YENI, kod: "A+B" }, "buro_kod_gecersiz"],
    [{ ...YENI, kod: "AYH" }, "buro_kod_var"],
    [{ ...YENI, ad: " " }, "buro_ad_gerekli"],
    [{ ...YENI, renk: "kırmızı" }, "buro_renk"],
  ]) assert.equal((await o.iste(istek)).kod, kod, kod);
  assert.equal(JSON.stringify(await o.oku()), once);
});

test("whether a calendar is written is Google's answer, never the page's; one calendar keeps one rule", async () => {
  const o = await ofis();
  const y = await o.iste({ ...YENI, durusma: OKUNUR, gorev: "", muvekkil: "", kisiler: [], yazma: "VAR", yazilir: true });
  assert.deepEqual(y.notlar, ["durusma_salt_okunur"]);
  assert.deepEqual((await o.oku())[1][3], ["YENİ", "duruşma", OKUNUR, "YOK"]);
});

test("an existing büro is completed in its own rows; the main büro is not touched here", async () => {
  const o = await ofis();
  assert.equal((await o.iste({ is: "kaydet", kod: "AYH", durusma: YENI_DURUSMA })).ok, true);
  const [buro, takvim] = await o.oku();
  assert.deepEqual(takvim[2], ["AYH", "duruşma", YENI_DURUSMA, "VAR"]);
  assert.equal(takvim.length, 3);
  // no folder was given and nothing was said about writing: the büro stays as it was
  assert.deepEqual(buro[0], ["KOD", "AD", "RENK", "ANA BÜRO"]);
  assert.equal((await o.iste({ is: "kaydet", kod: "KCD", durusma: YENI_DURUSMA })).kod, "buro_ana");
  assert.equal((await o.iste({ is: "anahtar", kod: "KCD", kapali: true })).kod, "buro_ana");
  assert.equal((await o.iste({ is: "kaydet", kod: "OLMAYAN" })).kod, "buro_yok");
});

test("a büro is switched off and on again; its rows, calendars and folders stay", async () => {
  const o = await ofis();
  const once = await o.oku();
  assert.equal((await o.iste({ is: "anahtar", kod: "AYH", kapali: true, klasorYazma: false })).ok, true);
  let [buro, takvim, klasor] = await o.oku();
  assert.deepEqual(buro[0].slice(4), ["KAPALI", "KLASÖR YAZMA"]);
  assert.deepEqual(buro[2], ["AYH", "Başka Büro", "#33b679", "Hayır", "Evet", "YOK"]);
  assert.deepEqual([takvim, klasor], [once[1], once[2]]);
  assert.equal((await o.iste({ is: "anahtar", kod: "AYH", kapali: false })).ok, true);
  [buro] = await o.oku();
  assert.equal(buro[2][4], "Hayır");
});

test("no request of this door removes anything or writes to Google", async () => {
  const o = await ofis();
  await o.iste(YENI);
  await o.iste({ is: "anahtar", kod: "YENİ", kapali: true });
  assert.equal(o.giden.every((g) => g.yontem === "GET"), true);
});
