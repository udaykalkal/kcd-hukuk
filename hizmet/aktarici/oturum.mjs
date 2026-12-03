// KCD aktarıcı: sign-in and sessions. The signed cookie, how long a session lives, who is on the team, the origin check of a
// write, the cookie reader, the one-line service log and the address check. Moved out of aktarici.mjs unchanged (17-S-01).
import { createHmac, timingSafeEqual } from "node:crypto";
import { join } from "node:path";
import { OFIS_ORTAMI } from "./veritabani.mjs";
import { jsonOku, jsonYaz } from "./kasa.mjs";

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

/** What ending a session needs from the relay: the data folder, the clock, the settings and the table store (audit R-07, 16-S-06). */
export function oturumDeposuKur({ veri, simdi, ayar, tabloDepo }) {
  // audit R-07: sessions can be ended on the server. `iptalAni`: person → sessions issued before this moment are dead;
  // `kapaliOturumlar`: ended sessions by their own id. Kept in memory and in veri/oturum-iptal.json (a host that wipes its disk at a
  // restart loses the list, but a cookie never lives longer than 12 hours and a removed team member is cut by the EKİP check at once).
  const iptalYolu = join(veri, "oturum-iptal.json");
  const iptalKayit = jsonOku(iptalYolu) ?? {};
  const iptalAni = new Map(Object.entries(iptalKayit.iptal ?? {}).filter(([, v]) => typeof v === "number"));
  const kapaliOturumlar = new Map(Object.entries(iptalKayit.kapali ?? {}).filter(([, v]) => typeof v === "number"));
  // 16-S-06: the same lists are also kept in the office database (one small record beside the tables), so a restart on a host
  // whose disk is wiped, or another running copy, still refuses every ended session. The database is merged in, never trusted
  // alone: if it cannot be reached the memory and the disk copy keep working and nobody is signed out because of it.
  const OTURUM_DURUMU = "oturumiptal";
  const iptalDbOrtami = () => ayar().dbOrtam ?? OFIS_ORTAMI;
  let iptalYuklendi = 0;
  let iptalYukleniyor = null;
  let iptalYazim = Promise.resolve();
  const iptalBirlestir = (veriDb) => {
    const t = simdi();
    for (const [k, v] of Object.entries(veriDb?.iptal ?? {})) if (typeof v === "number" && v > (iptalAni.get(k) ?? 0)) iptalAni.set(k, v);
    for (const [k, v] of Object.entries(veriDb?.kapali ?? {})) if (typeof v === "number" && v > t && v > (kapaliOturumlar.get(k) ?? 0)) kapaliOturumlar.set(k, v);
  };
  /** Reads the record at most every 30 seconds (and at once on the first signed-in request); an unreachable database is tried again in 10. */
  const iptalYukle = async () => {
    if (iptalYuklendi && simdi() - iptalYuklendi < 30_000) return;
    iptalYukleniyor ??= (async () => {
      let tamam = false;
      try {
        const r = await tabloDepo.durumOku(iptalDbOrtami(), OTURUM_DURUMU);
        if (r.ok) { iptalBirlestir(r.veri); tamam = true; }
      } catch { /* the memory and the disk copy keep working */ }
      iptalYuklendi = tamam ? simdi() : simdi() - 20_000;
    })().finally(() => { iptalYukleniyor = null; });
    await iptalYukleniyor;
  };
  /** Merges what other copies wrote, then writes the lists; the write is refused and read again if somebody wrote in between. */
  const iptalDbYaz = async () => {
    if (!ayar().baglanti) return false;
    for (let deneme = 0; deneme < 3; deneme++) {
      const r = await tabloDepo.durumOku(iptalDbOrtami(), OTURUM_DURUMU);
      if (!r.ok) return false;
      iptalBirlestir(r.veri);
      const t = simdi();
      for (const [k, b] of kapaliOturumlar) if (b < t) kapaliOturumlar.delete(k);
      while (kapaliOturumlar.size > 5000) kapaliOturumlar.delete(kapaliOturumlar.keys().next().value);
      const y = await tabloDepo.durumYaz(iptalDbOrtami(), OTURUM_DURUMU, { iptal: Object.fromEntries(iptalAni), kapali: Object.fromEntries(kapaliOturumlar) }, r.zaman);
      if (y.ok) return true;
      if (y.kod !== "cakisma") return false;
    }
    return false;
  };
  const iptalKaydet = async () => {
    const t = simdi();
    for (const [k, b] of kapaliOturumlar) if (b < t) kapaliOturumlar.delete(k);
    while (kapaliOturumlar.size > 5000) kapaliOturumlar.delete(kapaliOturumlar.keys().next().value);
    try {
      jsonYaz(iptalYolu, { iptal: Object.fromEntries(iptalAni), kapali: Object.fromEntries(kapaliOturumlar) });
    } catch {
      /* a read-only disk: the list lives as long as this process */
    }
    // the sign-out is answered only after it is in the database (writes are one at a time); a database that cannot be reached is not an error here
    iptalYazim = iptalYazim.then(iptalDbYaz).catch(() => false);
    // R-46: whether it reached the database (true) or lives in this process only (false) is told to the caller (with no database set up, the file is the record)
    return !ayar().baglanti || (await iptalYazim) === true;
  };
  /** Every session of this person issued before now is over. */
  const oturumlariIptalEt = async (eposta) => {
    iptalAni.set(kucuk(eposta), simdi());
    return iptalKaydet();
  };
  const oturumGecerliMi = (o) => {
    if (o.s && kapaliOturumlar.has(o.s)) return false;
    const sinir = Math.max(iptalAni.get(kucuk(o.e)) ?? 0, Number(process.env.KCD_OTURUM_ONCESI) || 0);
    // a session issued at or before the moment of the ban is over; one issued after it is new
    return sinir === 0 || (typeof o.i === "number" && o.i > sinir);
  };
  return { iptalYukle, iptalKaydet, oturumlariIptalEt, oturumGecerliMi, kapaliOturumlar };
}
