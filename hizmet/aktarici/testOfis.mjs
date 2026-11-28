// For the relay's tests only (not copied into the service image): an office whose settings workbook is already in the fake
// database. Database calls go to the stand-in; every other call goes to the test's own stand-in for Google.
import assert from "node:assert/strict";
import { firestoreSahte } from "./firestoreSahte.mjs";
import { tabloDeposu } from "./tabloDeposu.mjs";
import { OFIS_ORTAMI, veritabaniKapisi } from "./veritabani.mjs";

const tabloKitabi = (dosya, sekmeler) => ({ ad: dosya, locale: "tr_TR", saatDilimi: "Europe/Istanbul", meta: {}, sekmeler: sekmeler.map(([sekmeId, ad, hucre], sira) => ({ sekmeId, ad, sira, satir: 100, sutun: 26, hucre, yapi: { donuk: 0, korumalar: [], dogrulama: {}, bicim: {}, meta: {} } })) });

/** A workbook written whole into the fake database, as the one-time import does (araclar/ice-aktar.mjs). */
export async function tohumla(f, dosya, sekmeler) {
  const depo = tabloDeposu({ kapi: veritabaniKapisi({ getir: f.getir }), canliAcik: () => true });
  const y = await depo.dosyaYaz(OFIS_ORTAMI, dosya, "tohum", tabloKitabi(dosya, sekmeler));
  assert.equal(y.ok, true, JSON.stringify(y));
}

/**
 * `sekmeler` = [[sekmeId, ad, rows]] of the workbook `dosya`. `google` stands for everything that is not the database.
 * `durum.kapali = true` makes the database answer 503; `durum.cagri` lists the database calls.
 */
export async function ofisli(google, sekmeler, dosya = "bag") {
  const f = firestoreSahte();
  if (sekmeler) await tohumla(f, dosya, sekmeler);
  const durum = { kapali: false, cagri: [] };
  const getir = async (adres, init = {}) => {
    const s = String(adres);
    if (s.startsWith("http://metadata.google.internal/") || s.startsWith("https://firestore.googleapis.com/")) {
      durum.cagri.push(s);
      if (durum.kapali && s.startsWith("https://firestore.googleapis.com/")) return new Response("{}", { status: 503 });
      const y = await f.getir(adres, init);
      return new Response(await y.text(), { status: y.status });
    }
    return google(adres, init);
  };
  return { f, getir, durum };
}
