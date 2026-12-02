// KCD aktarıcı: the second copy of a backup, outside Drive (19-S-06). OFF unless the setting `KCD_YEDEK_KOVASI` names a storage bucket
// (an empty or missing setting means off, and then nothing leaves this machine). After a backup has been written to Drive AND proved there,
// the very same zip is written to that bucket under the same name. The service's own identity is used, as for the database (no key file,
// no key of any kind in this program); that identity should hold a role that only CREATES objects there.
//
// SAFETY: create-only. The one request this file ever makes to the bucket is "create this object, and only if it does not exist yet"
// (`ifGenerationMatch=0`): no delete, no overwrite, no copy, no rewrite, no listing, no other bucket. `kovaIstegiDenetle` refuses everything
// else before it leaves. A failure of the second copy never fails or changes the Drive backup; it is only reported ("ikinci kopya alınamadı").
//
// The copy is checked by the bucket's own answer: the size and the MD5 of what it stored must be those of the zip that was sent. (A byte
// for byte read would need a role that may read; a role that only creates cannot, and that is the safer of the two.)
import { createHash } from "node:crypto";

const META = "http://metadata.google.internal/computeMetadata/v1";
const DEPO = "https://storage.googleapis.com";
/** A bucket name as this program accepts it: 3-63 characters of lower-case letters, digits, `-` and `_`, starting and ending with a letter or digit. Google also allows dots (domain-style names); this pattern does not. */
export const KOVA_ADI = /^[a-z0-9][a-z0-9_-]{1,61}[a-z0-9]$/;
/** The name of a backup file ("KCD Yedek 2026-12-01 (deneme).zip"): letters, digits, space, dot, dash, underscore, brackets; never a slash. */
const NESNE_ADI = /^[A-Za-z0-9][A-Za-z0-9 ._()-]{0,200}$/;
export const IKINCI_KOPYA_ILETISI = "ikinci kopya alınamadı";
const SURE_MS = 300_000;

/**
 * The only request that may leave for the bucket: POST …/upload/storage/v1/b/<bucket>/o?uploadType=media&name=<object>&ifGenerationMatch=0.
 * Returns { ok: true } or { ok: false, kod: "kova_yasak" }.
 */
export function kovaIstegiDenetle(adres, init = {}, kova = "") {
  let u;
  try {
    u = new URL(String(adres));
  } catch {
    return { ok: false, kod: "kova_yasak" };
  }
  const yol = `/upload/storage/v1/b/${kova}/o`;
  const anahtarlar = [...u.searchParams.keys()].sort().join(",");
  const iyi = (init.method ?? "GET") === "POST"
    && u.origin === DEPO && !u.username && !u.password && KOVA_ADI.test(kova) && u.pathname === yol
    && anahtarlar === "ifGenerationMatch,name,uploadType"
    && u.searchParams.get("uploadType") === "media" && u.searchParams.get("ifGenerationMatch") === "0"
    && NESNE_ADI.test(u.searchParams.get("name") ?? "");
  return iyi ? { ok: true } : { ok: false, kod: "kova_yasak" };
}

/**
 * `kova()` is the setting now (read at every use, so a change needs no restart); `getir` the fetch; `saat` the clock.
 * Returns { yaz(ad, zip) }: null when the feature is off, else { durum: "tamam" | "alinamadi", ad, zaman, neden?, ileti? }. Never throws.
 */
export function ikinciKopyaKur({ getir = fetch, kova = () => "", saat = () => new Date() }) {
  async function jeton() {
    const y = await getir(`${META}/instance/service-accounts/default/token`, { headers: { "metadata-flavor": "Google" } });
    if (y.status !== 200) throw new Error("kimlik_yok");
    return JSON.parse(await y.text()).access_token;
  }
  return {
    /** Is the feature switched on (a non-empty setting)? */
    acik: () => String(kova() ?? "").trim() !== "",
    async yaz(ad, zip) {
      const hedef = String(kova() ?? "").trim();
      if (!hedef) return null;
      const sonuc = (durum, ek = {}) => ({ durum, ad, zaman: saat().toISOString(), ...(durum === "tamam" ? {} : { ileti: IKINCI_KOPYA_ILETISI }), ...ek });
      try {
        if (!KOVA_ADI.test(hedef) || !NESNE_ADI.test(String(ad))) return sonuc("alinamadi", { neden: "kova_adi" });
        const adres = `${DEPO}/upload/storage/v1/b/${hedef}/o?uploadType=media&name=${encodeURIComponent(ad)}&ifGenerationMatch=0`;
        const init = { method: "POST", headers: { "content-type": "application/zip" }, body: zip };
        if (!kovaIstegiDenetle(adres, init, hedef).ok) return sonuc("alinamadi", { neden: "kova_yasak" });
        const t = await jeton();
        const y = await getir(adres, { ...init, headers: { ...init.headers, authorization: `Bearer ${t}` }, redirect: "error", signal: AbortSignal.timeout(SURE_MS) });
        // 412: an object of that name is already there; it is never written over
        if (y.status === 412) return sonuc("alinamadi", { neden: "zaten_var" });
        if (y.status !== 200) return sonuc("alinamadi", { neden: y.status === 401 || y.status === 403 ? "yetki" : "kova_hata" });
        const g = await y.json().catch(() => null);
        // proved by what the bucket says it stored: the same size and the same MD5 as the zip that was sent
        const md5 = createHash("md5").update(zip).digest("base64");
        if (Number(g?.size) !== zip.length || g?.md5Hash !== md5) return sonuc("alinamadi", { neden: "karsilastirma" });
        return sonuc("tamam");
      } catch {
        return sonuc("alinamadi", { neden: "baglanti" });
      }
    },
  };
}
