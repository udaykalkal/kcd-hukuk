// A stand-in relay for the rate routes, for tests only (not copied into the service image): one shared Firestore stand-in with
// version preconditions, and any number of "copies of the service" (oranlarKur) over it.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { oranlarKur } from "./oranlar.mjs";

export const ALTI_SAAT = 6 * 3600 * 1000;

/** One shared Firestore stand-in with version preconditions (as oranDeposu.test.mjs), so two service copies can race. */
export function ortakDb() {
  const docs = new Map();
  let rev = 0;
  return {
    belge: async (p) => (docs.has(p) ? { ok: true, belge: docs.get(p) } : { ok: true, yok: true }),
    yazdir: async (f) => {
      const writes = f("root"), pre = writes[0].currentDocument, ad = writes[0].update.name.slice(5);
      const var_ = docs.get(ad);
      if (pre.exists === false ? Boolean(var_) : !var_ || var_.updateTime !== pre.updateTime) return { ok: false, kod: "cakisma" };
      rev++;
      for (const w of writes) docs.set(w.update.name.slice(5), { fields: w.update.fields, updateTime: String(rev) });
      return { ok: true, sonuclar: [{ updateTime: String(rev) }] };
    },
  };
}

export function kopya({ db, getir, saat }) {
  let govdeIst;
  const eskiOrtam = process.env.KCD_DB_ORTAM;
  process.env.KCD_DB_ORTAM = "deneme";
  const { oranIstegi } = oranlarKur({
    veri: mkdtempSync(join(tmpdir(), "otokontrol-")), getir, simdi: () => saat.an, db,
    anahtarlar: { al: async () => null, ozet: async () => null },
    yanit: (res, durum, govde) => { res.durum = durum; res.govde = govde; return true; },
    govdeOku: async () => { saat.govdeOkundu = true; return Buffer.from(typeof govdeIst === "string" ? govdeIst : JSON.stringify(govdeIst ?? {})); },
    yoneticiMi: (k) => k === "sahip",
  });
  if (eskiOrtam === undefined) delete process.env.KCD_DB_ORTAM; else process.env.KCD_DB_ORTAM = eskiOrtam;
  return async (yol, kisi, yontem = "POST", govde) => {
    const res = {};
    govdeIst = govde;
    const tam = yol.startsWith("/") ? yol : "/aktarici/oran/" + yol;
    await oranIstegi({ req: { method: yontem }, res, u: new URL("http://x" + tam), yol: tam.split("?")[0], kisi });
    return res;
  };
}
export const kur = (getirIc) => {
  const saat = { an: Date.parse("2026-12-02T08:00:00Z"), govdeOkundu: false }; // yil-izinli: a fixed day of the test clock, never used by the service
  const giden = [];
  const sar = (ic) => async (adres, init) => { giden.push(String(adres)); return ic(String(adres), init); };
  const db = ortakDb();
  /** A copy of the service over the shared store; `ic` gives it another way out (what the sources answer). */
  return { saat, giden, db, yeni: (ic = getirIc) => kopya({ db, getir: sar(ic), saat }) };
};
