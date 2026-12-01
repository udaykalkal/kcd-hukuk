// KCD aktarıcı: sign-in and sessions. The signed cookie, how long a session lives, who is on the team, the origin check of a
// write, the cookie reader, the one-line service log and the address check. Moved out of aktarici.mjs unchanged (17-S-01).
import { createHmac, timingSafeEqual } from "node:crypto";
import { OFIS_ORTAMI } from "./veritabani.mjs";

/** The office approval also asks for the account's identity, so the relay can check WHICH Google account was approved (audit R-11). */
export const OFIS_KAPSAMLARI_EK = ["openid", "email"];

export const KAPSAMLAR = [
  "https://www.googleapis.com/auth/drive",
  "https://www.googleapis.com/auth/calendar.events",
];

/** A write must come from this page itself, never from another site open in the same browser. */
export function kaynakUygun(yontem, origin, kendi) {
  if (yontem === "GET" || yontem === "HEAD") return !origin || origin === kendi;
  return origin === kendi;
}

export const b64 = (s) => Buffer.from(s).toString("base64url");

/** Session lifetime (audit R-07): 12 hours from sign-in at the most, and 2 hours without a request; activity renews the idle part at most every 5 minutes. */
export const OTURUM_MUTLAK_MS = 12 * 3600 * 1000;
export const OTURUM_BOSTA_MS = 2 * 3600 * 1000;
export const OTURUM_YENILEME_ARASI_MS = 5 * 60 * 1000;
/** The sign-in flow (OAuth state) is good for ten minutes, and at most this many flows wait at once (audit R-06). */
export const DURUM_OMRU_MS = 10 * 60 * 1000;
export const DURUM_AZAMI = 1000;

/**
 * The sign-in cookie: who it is and until when, signed with the relay's own secret. Nobody can make one without it.
 * `ek` may carry `i` (issued at), `g` (idle limit) and `s` (the session's own id, so one session can be ended).
 */
export function oturumImzala(sir, eposta, bitis, ek = {}) {
  const govde = b64(JSON.stringify({ e: eposta, b: bitis, ...ek }));
  return `${govde}.${createHmac("sha256", sir).update(govde).digest("base64url")}`;
}

/** What a valid, unexpired cookie says ({ e, b, g?, i?, s? }), else null. A cookie with an idle limit (`g`) that has passed is expired. */
export function oturumAyrinti(sir, cerez, simdi) {
  const [govde, imza] = String(cerez ?? "").split(".");
  if (!govde || !imza || !sir) return null;
  const beklenen = createHmac("sha256", sir).update(govde).digest();
  let gelen;
  try {
    gelen = Buffer.from(imza, "base64url");
  } catch {
    return null;
  }
  if (gelen.length !== beklenen.length || !timingSafeEqual(gelen, beklenen)) return null;
  try {
    const o = JSON.parse(Buffer.from(govde, "base64url").toString("utf8"));
    if (typeof o.e !== "string" || typeof o.b !== "number" || o.b <= simdi) return null;
    if (o.g !== undefined && !(typeof o.g === "number" && o.g > simdi)) return null;
    return o;
  } catch {
    return null;
  }
}

/** The e-mail in a valid, unexpired cookie, else null. */
export function oturumOku(sir, cerez, simdi) {
  return oturumAyrinti(sir, cerez, simdi)?.e ?? null;
}

export const kucuk = (s) => String(s ?? "").trim().toLowerCase();

/** EKİP rows (first row = headings) → the e-mails of the active members. A row is active unless AKTİF starts with H. */
export function ekipEpostalari(satirlar) {
  const bas = (satirlar[0] ?? []).map((x) => String(x).trim().toLocaleUpperCase("tr-TR"));
  const e = bas.findIndex((x) => x === "E-POSTA" || x === "E POSTA");
  const a = bas.findIndex((x) => x === "AKTİF" || x === "AKTIF");
  if (e < 0) return [];
  return satirlar.slice(1).filter((r) => kucuk(r[e]) && !(a >= 0 && kucuk(r[a]).startsWith("h"))).map((r) => kucuk(r[e]));
}

/**
 * The e-mails of the active team members: the EKİP tab of the settings workbook in the office database. Null when the
 * database cannot answer (nothing imported yet, an error): then only a yönetici may sign in and nobody is signed out.
 */
export async function ekipListesi({ ortam = OFIS_ORTAMI, baglanti, depo }) {
  const r = await depo.okuCok(ortam, baglanti, ["'EKİP'!A1:Z300"]).catch(() => null);
  return r?.ok && Array.isArray(r.degerler?.[0]) ? ekipEpostalari(r.degerler[0]) : null;
}

export function cerezOku(baslik, ad) {
  for (const p of String(baslik ?? "").split(";")) {
    const [k, ...v] = p.trim().split("=");
    if (k === ad) return v.join("=");
  }
  return null;
}

/** One JSON line to the service log for what a person does that costs or changes something. Never a key, a code, a body or a text. */
export function olay(tur, kisi, ayrinti = {}) {
  console.log(JSON.stringify({ olay: tur, kisi: kisi ?? null, ...ayrinti }));
}

/** The public address of a hosted relay must be https (the session cookie is `Secure` only then); a local development address may be http. */
export function adresDenetle(adres) {
  if (!adres) return { ok: true };
  try {
    const u = new URL(adres);
    if (u.protocol === "https:") return { ok: true };
    if (u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) return { ok: true };
  } catch {
    /* refused below */
  }
  return { ok: false };
}
