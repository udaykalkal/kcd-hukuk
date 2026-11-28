// node --test hizmet/aktarici/klasorBagla.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";
import { veritabaniKapisi } from "./veritabani.mjs";
import { driveIstegiDenetle, silmeIstegiMi } from "./koruma.mjs";
import { BAGLANABILIR, klasorBagla, klasorKimligi } from "./klasorBagla.mjs";

const BAG = "baglantiDosyasi01";
const UYG = "uygulamaKlasoru0001";
const YENI = "yeniKlasorKimligi001";
const KLASOR = "application/vnd.google-apps.folder";
const YAPI = { donuk: 1, korumalar: [], dogrulama: {}, bicim: {}, meta: {} };
const sekme = (sekmeId, ad, hucre, sira) => ({ sekmeId, ad, sira, satir: 100, sutun: 8, hucre, yapi: YAPI });
const SATIRLAR = [
  ["ROL", "BÜRO", "KLASÖR ID", "AD BAĞLANDIĞI ANDA", "YAZMA"],
  ["uygulama", "KCD", UYG, "KCDAI", "VAR"],
  ["yedekler", "KCD", "eskiYedekKlasoru001", "Eski yedek", "VAR"],
  ["dosyasız çalışmalar", "KCD", "eskiDosyasiz0000001", "DENEME", "VAR"],
];

async function kur({ klasorler = {} } = {}) {
  const f = firestoreSahte();
  const depo = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir }), canliAcik: () => true });
  const kitap = { ad: "B", locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: [sekme(1, "KLASÖRLER", SATIRLAR, 0), sekme(2, "AYARLAR", [["ANAHTAR", "DEĞER"], ["driveYerleri", JSON.stringify({ dosyasiz: "eskiDosyasiz0000001", baska: "x" })]], 1)] };
  assert.equal((await depo.dosyaYaz("canli", BAG, "tohum", kitap)).ok, true);
  const tum = { [UYG]: { name: "9- KCDAI", mimeType: KLASOR, trashed: false, parents: ["ust0000000001"] }, [YENI]: { name: "Yedekler", mimeType: KLASOR, trashed: false, parents: [UYG] }, ...klasorler };
  const cagrilar = [];
  const iste = async (adres, init = {}) => {
    assert.equal(silmeIstegiMi(adres, init), false);
    assert.equal(driveIstegiDenetle(adres, init).ok, true, adres);
    cagrilar.push({ adres, yontem: init.method ?? "GET" });
    const k = tum[new URL(adres).pathname.split("/").at(-1)];
    return new Response(JSON.stringify(k ?? {}), { status: k ? 200 : 404 });
  };
  const is = klasorBagla({ depo, iste, ortam: "canli", baglanti: BAG });
  const oku = async (aralik) => (await depo.oku("canli", BAG, aralik)).degerler[0];
  return { f, is, oku, cagrilar, tum };
}

test("a folder link or a bare id gives the id; anything else gives nothing", () => {
  assert.equal(klasorKimligi(`https://drive.google.com/drive/folders/${YENI}?usp=sharing`), YENI);
  assert.equal(klasorKimligi(`  ${YENI} `), YENI);
  for (const kotu of ["", "https://kotu.example/folders/abcdefghijk", "kısa", "a b c d e f g h i j k"]) assert.equal(klasorKimligi(kotu), null, kotu);
});

test("only the program's own folders can be re-linked, never a client root or the income folder", () => {
  assert.deepEqual(BAGLANABILIR, ["yedekler", "uygulama şablonları", "UYAP gelen", "dosyasız çalışmalar"]);
});

test("the list says which linked folder is gone or in the trash", async () => {
  const o = await kur({ klasorler: { eskiDosyasiz0000001: { name: "DENEME", mimeType: KLASOR, trashed: true, parents: [UYG] } } });
  const l = await o.is.liste();
  assert.deepEqual(l.klasorler.map((k) => [k.rol, k.durum]), [["yedekler", "yok"], ["uygulama şablonları", "bagli_degil"], ["UYAP gelen", "bagli_degil"], ["dosyasız çalışmalar", "copte"]]);
  assert.equal(o.f.commitler().length, 1);
});

test("a new folder inside the program's folder is linked: id and name cells of that row only", async () => {
  const o = await kur();
  const r = await o.is.bagla("sahip@example.test", "yedekler", `https://drive.google.com/drive/folders/${YENI}`);
  assert.deepEqual(r, { ok: true, ad: "Yedekler" });
  assert.deepEqual(await o.oku("'KLASÖRLER'!A1:E4"), [SATIRLAR[0], SATIRLAR[1], ["yedekler", "KCD", YENI, "Yedekler", "VAR"], SATIRLAR[3]]);
});

test("a role without a line gets one; work without a file also moves the setting the page reads", async () => {
  const o = await kur();
  assert.equal((await o.is.bagla("a", "UYAP gelen", YENI)).ok, true);
  assert.deepEqual((await o.oku("'KLASÖRLER'!A5:E5"))[0], ["UYAP gelen", "KCD", YENI, "Yedekler", "VAR"]);
  assert.equal((await o.is.bagla("a", "dosyasız çalışmalar", YENI)).ok, true);
  assert.equal((await o.oku("'AYARLAR'!B2"))[0][0], JSON.stringify({ dosyasiz: YENI, baska: "x" }));
});

test("refused, with nothing written: unknown role, bad link, not a folder, trashed, outside the program's folder", async () => {
  const o = await kur({ klasorler: {
    dosyaKimligi00000001: { name: "d", mimeType: "application/pdf", trashed: false, parents: [UYG] },
    copKlasoru0000000001: { name: "c", mimeType: KLASOR, trashed: true, parents: [UYG] },
    disKlasor00000000001: { name: "x", mimeType: KLASOR, trashed: false, parents: ["baska00000000001"] },
  } });
  const once = o.f.commitler().length;
  const dene = async (rol, adres) => (await o.is.bagla("a", rol, adres)).kod;
  assert.equal(await dene("müvekkil kökü", YENI), "rol_gecersiz");
  assert.equal(await dene("mali yeri (D-2)", YENI), "rol_gecersiz");
  assert.equal(await dene("yedekler", "abc"), "adres_gecersiz");
  assert.equal(await dene("yedekler", "yokKlasor00000000001"), "klasor_yok");
  assert.equal(await dene("yedekler", "dosyaKimligi00000001"), "klasor_degil");
  assert.equal(await dene("yedekler", "copKlasoru0000000001"), "klasor_copte");
  assert.equal(await dene("yedekler", "disKlasor00000000001"), "klasor_disarida");
  assert.equal(await dene("yedekler", UYG), "klasor_disarida");
  assert.equal(o.f.commitler().length, once);
});
