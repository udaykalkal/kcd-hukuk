// The office's backups (docs/VERITABANI.md §8.5): one ZIP of plain JSON files in the office's "yedekler" folder in Drive.
// Inside: `not.json` (date, program version, rows per tab, a checksum per tab) and one file per tab.
//
//  • A backup counts only after it was read back from Drive, opened and compared with the database.
//  • The first yönetici who signs in on an Istanbul day starts it; at most one runs, at most one automatic one per day.
//  • Restore: freeze writes, back up what is there now, write the chosen backup, compare, unfreeze. Who may sign in, the
//    bound folders and calendars stay as they are today, and record-number counters never go down.
//  • SAFETY: nothing here deletes, renames or overwrites a Drive file, and every Drive request leaves through the relay's
//    guarded door (`driveIste`). Old backups are only LISTED as surplus; removing them is a person's work in Drive.
//  • The model keys live in Secret Manager and are never read here; an old accounts tab, should one exist, is left out.

import { createHash, randomBytes } from "node:crypto";
import { zipAc, zipYaz } from "./zip.mjs";
import { FOTO_KIMLIGI, TASLAK_KIMLIGI, fotoCoz, taslakKusuru } from "./koruma.mjs";

const DRIVE = "https://www.googleapis.com/drive/v3/files";
const YUKLE = "https://www.googleapis.com/upload/drive/v3/files";
/**
 * A backup goes up as a resumable upload (the details first, then the bytes), so Drive's 5 MB limit of a file sent together with
 * its details no longer holds it. The zip is built in memory, so a backup above this is still refused aloud, never cut.
 */
export const ZIP_SINIRI = 50_000_000;
/** The size up to which a backup may go up in one piece (Drive's limit of a file sent together with its details): the fallback route. */
export const TEK_PARCA_SINIRI = 5_000_000;
/** `KCD Yedek 2026-11-26 10.00.00 (canli) geri yükleme öncesi.zip`: day, time (not on the day's first), environment (not on old names), pre-restore mark. */
export const YEDEK_DESENI = /^KCD Yedek (\d{4}-\d{2}-\d{2})(?: (\d{2}\.\d{2}\.\d{2}))?(?: \(([a-z0-9_-]+)\))?( geri yükleme öncesi)?\.zip$/;
/**
 * Until 28.11.2026 the office's records lived in the folder `deneme`: its backups are this office's own history. The
 * `canli` files dated before that day come from an unused trial copy and never come back over the records.
 */
const TASINMA_GUNU = "2026-11-28"; // yil-izinli: the day the office records moved to the database (a historical fact)
const buKlasorun = (ortam, yedegin, gun) => ortam === "canli" ? yedegin === "deneme" || (yedegin === "canli" && gun >= TASINMA_GUNU) : yedegin === ortam;
const GIZLI_SEKMELER = ["ANAHTARLAR", "HESAPLAR"];
/** These tabs of the settings workbook decide who may sign in and what the relay opens: a restore never turns them back. */
const KORUNAN = ["EKIP", "KLASORLER", "TAKVIMLER"];
const CALISMA_OMRU_MS = 15 * 60 * 1000;
const INDIRME_ARASI_GUN = 31;
const GECMIS_AZAMI = 400;

const at = (kod, ek = {}) => Object.assign(new Error(kod), { kod, ek });
const katla = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").toUpperCase().trim();
const ozetle = (veri) => createHash("sha256").update(veri).digest("hex");
/** A tab of the old accounts workbook (passwords, keys): never part of a backup, never counted on a screen. */
export const gizliSekmeMi = (ad) => GIZLI_SEKMELER.includes(katla(ad));

/** The rows without trailing empty cells and rows: what a backup holds and what is compared. */
function kes(satirlar) {
  const s = satirlar.map((r) => {
    const k = [...(r ?? [])];
    while (k.length && (k[k.length - 1] === "" || k[k.length - 1] === null || k[k.length - 1] === undefined)) k.pop();
    return k;
  });
  while (s.length && s[s.length - 1].length === 0) s.pop();
  return s;
}

/** The day and the time of day in Istanbul. */
export function istanbulAn(zaman) {
  const [gun, saat] = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(zaman).split(" ");
  return { gun, saat: saat.replace(/:/g, ".") };
}

/** `KCD Yedek 2026-11-26 (canli).zip`; a second one of the day carries the time, and so does the one taken before a restore. */
export function yedekAdi(zaman, { once = false, mevcut = [], ortam = "" } = {}) {
  const { gun, saat } = istanbulAn(zaman);
  const o = /^[a-z0-9_-]+$/.test(ortam) ? ` (${ortam})` : "";
  const gunluk = `KCD Yedek ${gun}${o}.zip`;
  if (once) return `KCD Yedek ${gun} ${saat}${o} geri yükleme öncesi.zip`;
  return mevcut.includes(gunluk) ? `KCD Yedek ${gun} ${saat}${o}.zip` : gunluk;
}

/** Only the workbooks the relay may open (`izinli`: a list of ids, or undefined for all) are part of a backup or a restore. */
const izinliOlanlar = (kitaplar, izinli) => (Array.isArray(izinli) ? new Map([...kitaplar].filter(([id]) => izinli.includes(id))) : new Map(kitaplar));

const dosyaAdi = (s) => String(s ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 60) || "adsiz";
const sekmeIcerigi = (s) => JSON.stringify({ sekmeId: s.sekmeId, ad: s.ad, sira: s.sira, satirSayisi: s.satir, sutunSayisi: s.sutun, yapi: s.yapi, satirlar: kes(s.hucre) });
const yedeklenen = (d) => d.sekmeler.filter((s) => !gizliSekmeMi(s.ad));

/**
 * The whole database of one environment (Map dosya → workbook) → { zip, not }. `fotolar` (Map id → data URL) are the team photo
 * records (17-S-05): they get an entry each and a list in the note ONLY when there are any, so an office without them has
 * exactly the file it always had, and a reader that does not know them (today's) simply does not look at them.
 */
export function paketKur(anlik, { zaman, surum, ortam, fotolar = new Map(), taslaklar = new Map() }) {
  const dosyalar = [];
  const icerik = [];
  [...anlik].filter(([, d]) => yedeklenen(d).length > 0).sort(([a], [b]) => (a < b ? -1 : 1)).forEach(([id, d], i) => {
    const sekmeler = yedeklenen(d).map((s) => {
      const yol = `tablolar/${i + 1} ${dosyaAdi(d.ad)}/${s.sekmeId} ${dosyaAdi(s.ad)}.json`;
      const veri = Buffer.from(sekmeIcerigi(s), "utf8");
      icerik.push([yol, veri]);
      return { ad: s.ad, sekmeId: s.sekmeId, satir: kes(s.hucre).length, yol, ozet: ozetle(veri) };
    });
    dosyalar.push({ id, ad: d.ad, locale: d.locale, saatDilimi: d.saatDilimi, meta: d.meta, sekmeler });
  });
  const fotoNotu = [...fotolar].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, foto]) => {
    const yol = `fotolar/${id}.json`;
    const veri = Buffer.from(JSON.stringify({ id, foto }), "utf8");
    icerik.push([yol, veri]);
    return { id, yol, ozet: ozetle(veri) };
  });
  // the drafts of the cases (2.29), the same way as the photos: entries and a list only when there are any
  const taslakNotu = [...taslaklar].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, kayit]) => {
    const yol = `taslaklar/${id}.json`;
    const veri = Buffer.from(JSON.stringify({ id, ...kayit }), "utf8");
    icerik.push([yol, veri]);
    return { id, yol, ozet: ozetle(veri) };
  });
  const not = { tur: "kcd-yedek", bicim: 1, tarih: zaman.toISOString(), gun: istanbulAn(zaman).gun, ortam, surum, dosyalar, ...(fotoNotu.length ? { fotolar: fotoNotu } : {}), ...(taslakNotu.length ? { taslaklar: taslakNotu } : {}) };
  return { not, zip: zipYaz([["not.json", Buffer.from(JSON.stringify(not, null, 1), "utf8")], ...icerik], zaman) };
}

/** A backup file → { not, dosyalar, fotolar }. Any missing, damaged or inconsistent part refuses the whole file. `fotolar` is empty for a file made before photo records existed. */
export function paketAc(zip) {
  try {
    const icerik = zipAc(zip);
    const not = JSON.parse(icerik.get("not.json").toString("utf8"));
    if (not.tur !== "kcd-yedek" || not.bicim !== 1 || !Array.isArray(not.dosyalar) || not.dosyalar.length === 0) throw at("yedek_bozuk");
    const dosyalar = new Map();
    for (const d of not.dosyalar) {
      const sekmeler = d.sekmeler.map((n) => {
        const veri = icerik.get(n.yol);
        if (!veri || ozetle(veri) !== n.ozet) throw at("yedek_bozuk");
        const s = JSON.parse(veri.toString("utf8"));
        if (s.sekmeId !== n.sekmeId || s.ad !== n.ad || !Array.isArray(s.satirlar) || s.satirlar.length !== n.satir) throw at("yedek_bozuk");
        return { sekmeId: s.sekmeId, ad: s.ad, sira: s.sira, satir: s.satirSayisi, sutun: s.sutunSayisi, hucre: s.satirlar, yapi: s.yapi };
      });
      dosyalar.set(d.id, { ad: d.ad, locale: d.locale, saatDilimi: d.saatDilimi, meta: d.meta ?? {}, sekmeler });
    }
    const fotolar = new Map();
    if (not.fotolar !== undefined) {
      if (!Array.isArray(not.fotolar)) throw at("yedek_bozuk");
      for (const n of not.fotolar) {
        const veri = icerik.get(n.yol);
        if (!veri || ozetle(veri) !== n.ozet || n.yol !== `fotolar/${n.id}.json` || !FOTO_KIMLIGI.test(n.id)) throw at("yedek_bozuk");
        const k = JSON.parse(veri.toString("utf8"));
        if (k.id !== n.id || !fotoCoz(k.foto)) throw at("yedek_bozuk");
        fotolar.set(n.id, k.foto);
      }
    }
    const taslaklar = new Map();
    if (not.taslaklar !== undefined) {
      if (!Array.isArray(not.taslaklar)) throw at("yedek_bozuk");
      for (const n of not.taslaklar) {
        const veri = icerik.get(n.yol);
        if (!veri || ozetle(veri) !== n.ozet || n.yol !== `taslaklar/${n.id}.json` || !TASLAK_KIMLIGI.test(n.id)) throw at("yedek_bozuk");
        const { id, ...k } = JSON.parse(veri.toString("utf8"));
        if (id !== n.id || taslakKusuru(k)) throw at("yedek_bozuk");
        taslaklar.set(n.id, k);
      }
    }
    return { not, dosyalar, fotolar, taslaklar };
  } catch {
    throw at("yedek_bozuk");
  }
}

/** The first difference between what the database held and what a backup holds, or null: tab by tab, row counts and cells. */
export function paketKarsilastir(anlik, acilan) {
  for (const [id, d] of anlik) {
    const y = acilan.get(id);
    for (const s of yedeklenen(d)) {
      const t = y?.sekmeler.find((x) => x.sekmeId === s.sekmeId);
      const beklenen = kes(s.hucre);
      const bulunan = t ? kes(t.hucre) : null;
      if (!bulunan || bulunan.length !== beklenen.length || JSON.stringify(bulunan) !== JSON.stringify(beklenen)) return { dosya: d.ad, sekme: s.ad, beklenen: beklenen.length, bulunan: bulunan?.length ?? 0 };
    }
  }
  return null;
}

// ---------- restore: what is written ----------

const sekmeBul = (sekmeler, katli) => sekmeler.find((s) => katla(s.ad) === katli);
const kopya = (s) => ({ ...s, hucre: s.hucre.map((r) => [...r]), yapi: structuredClone(s.yapi) });

/** Has this tab of today something that must stay? The team counts only with at least one active address. */
function korunacak(s, katli) {
  const satirlar = kes(s.hucre);
  if (satirlar.length < 2) return false;
  if (katli !== "EKIP") return true;
  const bas = satirlar[0].map(katla);
  const e = bas.findIndex((x) => x === "E-POSTA" || x === "E POSTA");
  const a = bas.indexOf("AKTIF");
  return e >= 0 && satirlar.slice(1).some((r) => String(r[e] ?? "").includes("@") && !(a >= 0 && katla(r[a]).startsWith("H")));
}

/** The counters of the backup, each lifted to today's where today's is higher; series born after the backup are kept. */
function sayaclar(eski, simdi) {
  const kolonlar = (s) => ({ tur: (s.hucre[0] ?? []).findIndex((h) => katla(h) === "TUR"), tavan: (s.hucre[0] ?? []).findIndex((h) => katla(h) === "TAVAN") });
  const e = kolonlar(eski);
  const b = kolonlar(simdi);
  if (e.tur < 0 || e.tavan < 0 || b.tur < 0 || b.tavan < 0) return kopya(simdi);
  const sonuc = kopya(eski);
  sonuc.hucre = kes(sonuc.hucre);
  const sayi = (x) => Number(String(x ?? "").replace(/\D/g, "")) || 0;
  for (const r of simdi.hucre.slice(1)) {
    const tur = katla(r?.[b.tur]);
    if (!tur) continue;
    let hedef = sonuc.hucre.find((x, i) => i > 0 && katla(x?.[e.tur]) === tur);
    if (!hedef) {
      hedef = [];
      hedef[e.tur] = r[b.tur];
      sonuc.hucre.push(hedef);
    }
    for (let i = 0; i < Math.max(e.tur, e.tavan) + 1; i++) hedef[i] ??= "";
    hedef[e.tavan] = Math.max(sayi(hedef[e.tavan]), sayi(r[b.tavan]));
  }
  sonuc.satir = Math.max(sonuc.satir, simdi.satir, sonuc.hucre.length);
  return sonuc;
}

/**
 * The workbooks a restore writes, from today's (`simdi`) and the backup's (`yedek`). A workbook or tab born after the
 * backup stays. In the settings workbook (`baglanti`) the access tabs stay as today and the counters never go down.
 */
export function geriYukBirlestir(simdi, yedek, baglanti) {
  const cikti = new Map();
  for (const [id, y] of yedek) {
    const s = simdi.get(id);
    const sekmeler = y.sekmeler.map(kopya);
    const koy = (yeni) => {
      const i = sekmeler.findIndex((x) => katla(x.ad) === katla(yeni.ad));
      if (i < 0) sekmeler.push(yeni);
      else sekmeler[i] = yeni;
    };
    if (s) {
      if (id === baglanti) {
        for (const k of KORUNAN) {
          const bugunku = sekmeBul(s.sekmeler, k);
          if (bugunku && korunacak(bugunku, k)) koy(kopya(bugunku));
        }
        const bugunku = sekmeBul(s.sekmeler, "NUMARALAR");
        const eski = sekmeBul(sekmeler, "NUMARALAR");
        if (bugunku) koy(eski ? sayaclar(eski, bugunku) : kopya(bugunku));
      }
      for (const t of s.sekmeler) if (!sekmeBul(sekmeler, katla(t.ad))) sekmeler.push(kopya(t));
    }
    // two tabs never share a number
    const kullanilan = new Set();
    for (const t of sekmeler) {
      if (kullanilan.has(t.sekmeId)) t.sekmeId = Math.max(...sekmeler.map((x) => x.sekmeId)) + 1;
      kullanilan.add(t.sekmeId);
    }
    cikti.set(id, { ad: y.ad, locale: y.locale, saatDilimi: y.saatDilimi, meta: { ...y.meta }, sekmeler });
  }
  return cikti;
}

// ---------- keeping: what is surplus (listed only) ----------

const gunFarki = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * The ids of the surplus backups: everything of the last 30 days stays; before that one a month for a year (the latest
 * good one, an ordinary one before a pre-restore one). Files that are not ours are never listed. `durum` is what is
 * known about a file; the newest good backup is never surplus.
 */
export function fazlaYedekler(dosyalar, bugun) {
  const bizim = dosyalar.flatMap((d) => {
    const m = YEDEK_DESENI.exec(d.ad);
    // the day's first file carries no time; every later one does
    return m ? [{ ...d, gun: m[1], an: `${m[1]} ${m[2] ?? "00.00.00"}`, once: Boolean(m[4]) }] : [];
  });
  const sirali = [...bizim].sort((a, b) => a.an.localeCompare(b.an));
  const iyi = (d) => d.durum !== "dogrulanamadi" && d.durum !== "basarisiz";
  const kalan = new Set();
  const aylik = new Map();
  for (const d of sirali) {
    const yas = gunFarki(d.gun, bugun);
    if (yas < 30) kalan.add(d.id);
    else if (yas <= 365 && iyi(d)) {
      const ay = d.gun.slice(0, 7);
      const eldeki = aylik.get(ay);
      if (!eldeki || !d.once || eldeki.once) aylik.set(ay, d);
    }
  }
  for (const d of aylik.values()) kalan.add(d.id);
  const sonIyi = sirali.filter(iyi).at(-1);
  if (sonIyi) kalan.add(sonIyi.id);
  return new Set(bizim.filter((d) => !kalan.has(d.id)).map((d) => d.id));
}

// ---------- Drive, through the relay's guarded door ----------

const uyku = (ms) => new Promise((coz) => setTimeout(coz, ms));
/** The only non-GET/POST method of this file: bytes into the session of a NEW file that this same call just opened (the guarded door allows nothing else). */
const OTURUMA_BAYT = "PUT";

/** `iste(adres, init)` is the relay's guarded Drive call. Only reads are asked again; a file is never sent twice. */
export function yedekDrive({ iste, bekle = uyku, sinir = ZIP_SINIRI }) {
  const cagir = async (adres, init = {}, sure = 120_000) => {
    for (let deneme = 0; ; deneme++) {
      let y;
      try {
        y = await iste(adres, { ...init, signal: AbortSignal.timeout(sure) });
      } catch (e) {
        // `kapi`: refused by the relay's own door before anything was sent
        throw at(typeof e?.kod === "string" ? e.kod : "baglanti_yok", typeof e?.kod === "string" ? { kapi: true } : {});
      }
      if (y.status === 200 || (y.status === 201 && init.method === OTURUMA_BAYT)) return y;
      if ((init.method ?? "GET") === "GET" && (y.status === 429 || y.status >= 500) && deneme < 2) {
        await bekle(2000 * (deneme + 1));
        continue;
      }
      throw at(y.status === 401 ? "giris_yok" : y.status === 404 ? "yedek_klasoru_yok" : y.status === 403 ? "yedek_yazilamadi" : y.status === 429 ? "kota" : "baglanti_yok", { http: y.status });
    }
  };
  /** Marks an error with the step it happened in and whether it happened before any file could exist in Drive. */
  const adimli = (e, adim, dosyaYok, ek = {}) => at(e?.kod ?? "baglanti_yok", { ...(e?.ek ?? {}), adim, dosyaYok, ...ek });
  async function oturumluYukle(klasor, ad, zip) {
    let ac;
    try {
      ac = await cagir(`${YUKLE}?uploadType=resumable&fields=id&supportsAllDrives=true`, {
        method: "POST",
        headers: { "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "application/zip", "x-upload-content-length": String(zip.length) },
        body: JSON.stringify({ name: ad, mimeType: "application/zip", parents: [klasor] }),
      });
    } catch (e) {
      throw adimli(e, "oturum", true); // a session that was not opened has made no file
    }
    const oturum = ac.headers.get("location") ?? "";
    // the session address must be Google's own upload address
    if (!oturum.startsWith(`${YUKLE}?`)) throw at("oturum_adresi", { adim: "oturum", dosyaYok: true });
    try {
      const y = await cagir(oturum, { method: OTURUMA_BAYT, headers: { "content-type": "application/zip" }, body: zip }, 600_000);
      const g = await y.json();
      if (typeof g?.id !== "string") throw at("baglanti_yok", { adim: "bayt", dosyaYok: false });
      return g.id;
    } catch (e) {
      if (e?.ek?.adim) throw e;
      // refused by the door or answered with an error status: nothing was written. No answer at all: a file may exist.
      const yok = e?.ek?.kapi === true || e?.ek?.http !== undefined;
      let ek = {};
      if (e?.kod === "drive_yasak") {
        // what the door refused: the NAMES of the address's query keys and the length of its session id, never the values
        try { const u = new URL(oturum); ek = { oturumAnahtarlari: [...u.searchParams.keys()], kimlikUzunlugu: (u.searchParams.get("upload_id") ?? "").length }; } catch { /* nothing to say */ }
      }
      throw adimli(e, "bayt", yok, ek);
    }
  }
  async function tekParcaYukle(klasor, ad, zip) {
    const sinirMetni = `kcd-${randomBytes(12).toString("hex")}`;
    const govde = Buffer.concat([
      Buffer.from(`--${sinirMetni}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: ad, mimeType: "application/zip", parents: [klasor] })}\r\n--${sinirMetni}\r\nContent-Type: application/zip\r\n\r\n`, "utf8"),
      zip,
      Buffer.from(`\r\n--${sinirMetni}--`, "utf8"),
    ]);
    const g = await (await cagir(`${YUKLE}?uploadType=multipart&fields=id&supportsAllDrives=true`, { method: "POST", headers: { "content-type": `multipart/related; boundary=${sinirMetni}` }, body: govde })).json();
    if (typeof g?.id !== "string") throw at("baglanti_yok");
    return g.id;
  }
  return {
    /** Our backup files in the folder: { id, ad, bayt }. Anything else in the folder is not even returned. */
    async listele(klasor) {
      // a folder in the trash still takes new files, and loses them all when the trash is emptied
      const bilgi = await (await cagir(`${DRIVE}/${encodeURIComponent(klasor)}?fields=trashed&supportsAllDrives=true`)).json();
      if (bilgi.trashed) throw at("yedek_klasoru_copte");
      const cikti = [];
      let sayfa = "";
      do {
        const q = new URLSearchParams({ q: `'${klasor}' in parents and trashed = false`, fields: "nextPageToken,files(id,name,size)", pageSize: "200", supportsAllDrives: "true", includeItemsFromAllDrives: "true", ...(sayfa ? { pageToken: sayfa } : {}) });
        const g = await (await cagir(`${DRIVE}?${q}`)).json();
        for (const f of g.files ?? []) if (YEDEK_DESENI.test(f.name ?? "")) cikti.push({ id: f.id, ad: f.name, bayt: Number(f.size ?? 0) });
        sayfa = g.nextPageToken ?? "";
      } while (sayfa);
      return cikti;
    },
    /**
     * A NEW file in the folder; answers its id. Never sent twice. The resumable route first (session, then bytes). When it fails BEFORE a
     * file can exist (the session is refused or unusable, the bytes are refused by the door or answered with an error status) and the
     * zip is small enough, the same bytes go up in one piece (release 2.15's route, proven on Google). After a 2xx answer to the bytes
     * there is no second attempt. `not.yol` says which route wrote it.
     */
    async yukle(klasor, ad, zip, not = {}) {
      if (zip.length > sinir) throw at("yedek_cok_buyuk");
      let once;
      try {
        const id = await oturumluYukle(klasor, ad, zip);
        not.yol = "oturumlu";
        return id;
      } catch (e) {
        if (!e?.ek?.dosyaYok || zip.length > TEK_PARCA_SINIRI) throw e;
        once = e;
      }
      try {
        const id = await tekParcaYukle(klasor, ad, zip);
        not.yol = "tek-parca";
        // the resumable route failed and the single piece wrote the file: what failed stays on the record for support
        not.oturumHatasi = { adim: once.ek.adim, kod: once.kod, ...(once.ek.http !== undefined ? { http: once.ek.http } : {}), ...(once.ek.oturumAnahtarlari ? { oturumAnahtarlari: once.ek.oturumAnahtarlari, kimlikUzunlugu: once.ek.kimlikUzunlugu } : {}) };
        return id;
      } catch (e) {
        throw at(e?.kod ?? "baglanti_yok", { ...(e?.ek ?? {}), adim: "tek-parca", oncekiAdim: once.ek.adim, oncekiHata: once.kod, oturumAnahtarlari: once.ek.oturumAnahtarlari, kimlikUzunlugu: once.ek.kimlikUzunlugu });
      }
    },
    async indir(id) {
      return Buffer.from(await (await cagir(`${DRIVE}/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`)).arrayBuffer());
    },
  };
}

// ---------- the service ----------

/**
 * `depo` is the tab store, `drive` from `yedekDrive`, `klasor()` the bound, writable "yedekler" folder or null,
 * `baglanti()` the settings workbook, `surum` the running program's version, `saat` the clock.
 */
export function yedekHizmeti({ depo, drive, klasor, baglanti, izinli = () => undefined, surum = "yerel", saat = () => new Date(), ikinci = null }) {
  let sira = Promise.resolve();
  const kilitli = (is) => {
    const s = sira.then(is, is);
    sira = s.catch(() => undefined);
    return s;
  };
  const sonuc = async (is) => {
    try {
      return await kilitli(is);
    } catch (e) {
      const kod = e?.tablo?.kod ?? e?.kod;
      if (typeof kod !== "string") throw e;
      return { ok: false, kod, ...(e?.ek ?? {}) };
    }
  };

  async function durumOku(ortam) {
    const s = await depo.durumOku(ortam, "yedek");
    if (!s.ok) throw at(s.kod);
    return { veri: s.veri ?? {}, zaman: s.zaman };
  }
  /** Changes the status record; tried again when somebody else changed it meanwhile. False when it could not be written. */
  async function durumDegistir(ortam, degistir) {
    for (let i = 0; i < 3; i++) {
      const { veri, zaman } = await durumOku(ortam);
      const y = await depo.durumYaz(ortam, "yedek", degistir(veri), zaman);
      if (y.ok) return true;
      if (y.kod !== "cakisma") return false;
    }
    return false;
  }
  const gecmiseEkle = (veri, kayit) => [...(veri.gecmis ?? []), { ad: kayit.ad, dosyaId: kayit.dosyaId, durum: kayit.durum, zaman: kayit.zaman }].slice(-GECMIS_AZAMI);

  /** Writes one backup of what the database holds now and proves it by reading it back. Never throws for a failed backup. */
  async function uret(ortam, kim, { once = false } = {}) {
    const zaman = saat();
    const kayit = { gun: istanbulAn(zaman).gun, zaman: zaman.toISOString(), kim, durum: "basarisiz" };
    let adim = "klasor";
    try {
      const k = await klasor();
      if (!k) throw at("yedek_klasoru_yok");
      adim = "anlik";
      const anlik = izinliOlanlar(await depo.anlik(ortam), await izinli(ortam));
      if (anlik.size === 0) throw at("yedek_bos");
      adim = "foto";
      const fotolar = await depo.fotolariOku(ortam);
      adim = "taslak";
      const taslaklar = await depo.taslaklariOku(ortam);
      const paket = paketKur(anlik, { zaman, surum, ortam, fotolar, taslaklar });
      adim = "liste";
      const ad = yedekAdi(zaman, { once, ortam, mevcut: (await drive.listele(k)).map((f) => f.ad) });
      Object.assign(kayit, { ad, bayt: paket.zip.length, tablo: paket.not.dosyalar.reduce((n, d) => n + d.sekmeler.length, 0), satir: paket.not.dosyalar.reduce((n, d) => n + d.sekmeler.reduce((m, s) => m + s.satir, 0), 0) });
      adim = "oturum";
      const not = {};
      kayit.dosyaId = await drive.yukle(k, ad, paket.zip, not);
      if (not.yol) kayit.yol = not.yol;
      if (not.oturumHatasi) kayit.oturumHatasi = not.oturumHatasi;
      // written is not yet backed up: read it back, open it, compare it
      kayit.durum = "dogrulanamadi";
      adim = "geri-okuma";
      const okunan = paketAc(await drive.indir(kayit.dosyaId));
      adim = "karsilastirma";
      const fark = paketKarsilastir(anlik, okunan.dosyalar);
      if (fark) return { ...kayit, hata: "yedek_dogrulanamadi", adim, fark };
      // the photo records are proved the same way: what was read back is what the database held
      if (okunan.fotolar.size !== fotolar.size || [...fotolar].some(([id, foto]) => okunan.fotolar.get(id) !== foto)) return { ...kayit, hata: "yedek_dogrulanamadi", adim, fark: { fotolar: fotolar.size, bulunan: okunan.fotolar.size } };
      if (okunan.taslaklar.size !== taslaklar.size || [...taslaklar].some(([id, v]) => JSON.stringify(okunan.taslaklar.get(id)) !== JSON.stringify(v))) return { ...kayit, hata: "yedek_dogrulanamadi", adim, fark: { taslaklar: taslaklar.size, bulunan: okunan.taslaklar.size } };
      // 19-S-06: only a copy that has been proved in Drive is copied on, and what comes of it never changes the Drive copy's result
      const ik = ikinci ? await ikinci.yaz(ad, paket.zip).catch(() => ({ durum: "alinamadi", ad, zaman: saat().toISOString(), ileti: "ikinci kopya alınamadı", neden: "baglanti" })) : null;
      return { ...kayit, durum: "tamam", ...(ik ? { ikinciKopya: ik } : {}) };
    } catch (e) {
      const kod = e?.tablo?.kod ?? e?.kod;
      if (typeof kod !== "string") throw e;
      // where it stopped and why: the step, the HTTP status when Google answered, and for a refused session address the names of its keys
      const ek = e?.ek ?? {};
      return { ...kayit, hata: kod, adim: ek.adim ?? adim, ...(ek.http !== undefined ? { http: ek.http } : {}), ...(ek.oturumAnahtarlari ? { oturumAnahtarlari: ek.oturumAnahtarlari, kimlikUzunlugu: ek.kimlikUzunlugu } : {}), ...(ek.oncekiHata ? { oncekiAdim: ek.oncekiAdim, oncekiHata: ek.oncekiHata } : {}) };
    }
  }

  /** What each team photo is, as a short digest: the restore compares these to know whether a photo was touched (R-24). */
  const fotoOzetleri = async (ortam) => new Map([...(await depo.fotolariOku(ortam))].map(([id, foto]) => [id, createHash("sha256").update(String(foto)).digest("hex")]));

  /** Does the database still hold exactly this? False too when it cannot be read. */
  async function ayniMi(ortam, once) {
    try {
      const simdi = izinliOlanlar(await depo.anlik(ortam), await izinli(ortam));
      return !paketKarsilastir(once, simdi) && !paketKarsilastir(simdi, once);
    } catch {
      return false;
    }
  }

  /** Are the team photos exactly as the digests say? False too when they cannot be read. */
  async function fotolarAyniMi(ortam, once) {
    try {
      const simdi = await fotoOzetleri(ortam);
      return simdi.size === once.size && [...once].every(([id, ozet]) => simdi.get(id) === ozet);
    } catch {
      return false;
    }
  }

  return {
    al(ortam, { kim, otomatik = false }) {
      return sonuc(async () => {
        const { veri, zaman } = await durumOku(ortam);
        const simdi = saat();
        if (otomatik && veri.sonBasarili?.gun === istanbulAn(simdi).gun) return { ok: true, zaten: true, son: veri.sonBasarili };
        if (veri.calisiyor && simdi.getTime() - Date.parse(veri.calisiyor.basladi) < CALISMA_OMRU_MS) return { ok: true, calisiyor: true };
        // the claim: refused when another running copy of the service claimed meanwhile. A claim that cannot be written
        // for another reason (the day's write ceiling) does not stop the backup: the copy matters more than its note.
        const hak = await depo.durumYaz(ortam, "yedek", { ...veri, calisiyor: { basladi: simdi.toISOString(), kim } }, zaman);
        if (!hak.ok && hak.kod === "cakisma") return { ok: true, calisiyor: true };
        const kayit = await uret(ortam, kim);
        const yazildi = await durumDegistir(ortam, (v) => ({ ...v, calisiyor: null, son: kayit, ...(kayit.durum === "tamam" ? { sonBasarili: kayit } : {}), gecmis: kayit.dosyaId ? gecmiseEkle(v, kayit) : (v.gecmis ?? []) }));
        const ek = { son: kayit, ...(yazildi ? {} : { durumYazilamadi: true }) };
        return kayit.durum === "tamam" ? { ok: true, ...ek } : { ok: false, kod: kayit.hata, adim: kayit.adim, ...(kayit.http !== undefined ? { http: kayit.http } : {}), ...ek };
      });
    },

    async durum(ortam) {
      try {
        const { veri } = await durumOku(ortam);
        const ozet = await depo.ozet(ortam);
        const bugun = istanbulAn(saat()).gun;
        const indirmeGerekli = Boolean(veri.sonBasarili) && (!veri.sonIndirme || gunFarki(istanbulAn(new Date(veri.sonIndirme.zaman)).gun, bugun) >= INDIRME_ARASI_GUN);
        const { gecmis: _g, ...gorunen } = veri;
        return { ok: true, ...gorunen, bugunAlindi: veri.sonBasarili?.gun === bugun, indirmeGerekli, ...ozet };
      } catch (e) {
        const kod = e?.tablo?.kod ?? e?.kod;
        if (typeof kod !== "string") throw e;
        return { ok: false, kod };
      }
    },

    liste(ortam) {
      return sonuc(async () => {
        const k = await klasor();
        if (!k) throw at("yedek_klasoru_yok");
        const bilinen = new Map(((await durumOku(ortam)).veri.gecmis ?? []).map((g) => [g.dosyaId, g]));
        // another folder's backup is not shown (see buKlasorun); an old name (no environment in it) only when this environment's history knows it
        const dosyalar = (await drive.listele(k))
          .filter((f) => { const [, gun, , o] = YEDEK_DESENI.exec(f.ad); return o ? buKlasorun(ortam, o, gun) : bilinen.has(f.id); })
          .map((f) => ({ ...f, durum: bilinen.get(f.id)?.durum ?? null, zaman: bilinen.get(f.id)?.zaman ?? null }));
        const fazla = fazlaYedekler(dosyalar, istanbulAn(saat()).gun);
        return { ok: true, yedekler: dosyalar.map((d) => ({ ...d, fazla: fazla.has(d.id) })).sort((a, b) => b.ad.localeCompare(a.ad)) };
      });
    },

    indir(ortam, kim, dosyaId) {
      return sonuc(async () => {
        const k = await klasor();
        if (!k) throw at("yedek_klasoru_yok");
        const f = (await drive.listele(k)).find((x) => x.id === dosyaId);
        if (!f) throw at("yedek_yok");
        const icerik = await drive.indir(f.id);
        paketAc(icerik); // a damaged file is not handed out as a copy to keep
        await durumDegistir(ortam, (v) => ({ ...v, sonIndirme: { zaman: saat().toISOString(), kim, ad: f.ad } }));
        return { ok: true, ad: f.ad, icerik };
      });
    },

    /**
     * `onay` must be the exact name of the file: the person has seen which backup comes back. `onceYedeksiz`: the administrator
     * accepts that what is there now is NOT saved first, which is asked only when that copy is above the size limit (16-S-07).
     */
    geriYukle(ortam, kim, dosyaId, onay, { onceYedeksiz = false } = {}) {
      return sonuc(async () => {
        const k = await klasor();
        if (!k) throw at("yedek_klasoru_yok");
        const f = (await drive.listele(k)).find((x) => x.id === dosyaId);
        if (!f) throw at("yedek_yok");
        if (onay !== f.ad) throw at("onay_gerekli");
        const paket = paketAc(await drive.indir(f.id));
        if (!buKlasorun(ortam, paket.not.ortam, YEDEK_DESENI.exec(f.ad)[1])) throw at("yedek_ortam");
        // only the workbooks this relay may open come back; any other one in the file is skipped and counted, never a reason to refuse
        const izinliListe = await izinli(ortam);
        const geriDosyalar = izinliOlanlar(paket.dosyalar, izinliListe);
        const atlanan = [...paket.dosyalar].filter(([id]) => !geriDosyalar.has(id)).map(([, d]) => d.ad);
        if (geriDosyalar.size === 0) throw at("yedek_izinli_yok", { atlanan: atlanan.length });
        // all or nothing: every workbook to be written is checked BEFORE anything is written (and before maintenance is switched on)
        for (const [, d] of geriDosyalar) {
          const adlar = d.sekmeler.map((s) => s.ad);
          if (d.sekmeler.length === 0 || new Set(adlar).size !== adlar.length || new Set(d.sekmeler.map((s) => s.sekmeId)).size !== adlar.length) throw at("yedek_dosya_bozuk", { dosya: d.ad });
        }
        // as far as the day's ceiling goes too: asked before anything is written, the maintenance switch included
        await depo.yerVarMi(ortam, geriYukBirlestir(izinliOlanlar(await depo.anlik(ortam), izinliListe), geriDosyalar, baglanti()));
        const onceki = await depo.bakimOku(ortam);
        const ac = await depo.bakimAyarla(ortam, kim, true, "geri_yukleme");
        if (!ac.ok) throw at(ac.kod);
        let once = null;
        let simdi = null;
        let oncekiFotolar = null;
        let yazmaBasladi = false;
        let onceAtlandi = false;
        try {
          simdi = izinliOlanlar(await depo.anlik(ortam), izinliListe);
          oncekiFotolar = await fotoOzetleri(ortam);
          const yazilacak = geriYukBirlestir(simdi, geriDosyalar, baglanti());
          // what is there now is saved first; an empty database has nothing to lose
          if (simdi.size > 0) {
            once = await uret(ortam, kim, { once: true });
            if (once.dosyaId) await durumDegistir(ortam, (v) => ({ ...v, gecmis: gecmiseEkle(v, once) }));
            if (once.durum !== "tamam") {
              // only a copy that is too big may be skipped, and only on the administrator's word; any other failure still stops the restore
              if (onceYedeksiz && once.hata === "yedek_cok_buyuk") { once = null; onceAtlandi = true; }
              else throw at("yedek_once_alinamadi", { neden: once.hata });
            }
          }
          yazmaBasladi = true;
          const y = await depo.geriYaz(ortam, kim, yazilacak);
          if (!y.ok) throw at(y.kod);
          // the team photo records of the backup come back too (none in a file made before they existed)
          if (paket.fotolar.size > 0) {
            const fy = await depo.fotolariYaz(ortam, paket.fotolar);
            if (!fy.ok) throw at(fy.kod);
          }
          // the drafts of the cases: the missing ones come back; one written on since stays as it is
          if (paket.taslaklar.size > 0) {
            const ty = await depo.taslaklariEkle(ortam, paket.taslaklar);
            if (!ty.ok) throw at(ty.kod);
          }
          const fark = paketKarsilastir(yazilacak, await depo.anlik(ortam));
          if (fark) throw at("geri_yukleme_dogrulanamadi", { fark });
          if (paket.fotolar.size > 0) {
            const simdiFoto = await depo.fotolariOku(ortam);
            if ([...paket.fotolar].some(([id, foto]) => simdiFoto.get(id) !== foto)) throw at("geri_yukleme_dogrulanamadi", { fark: { fotolar: paket.fotolar.size } });
          }
          if (paket.taslaklar.size > 0) {
            const simdiTaslak = await depo.taslaklariOku(ortam);
            if ([...paket.taslaklar.keys()].some((id) => !simdiTaslak.has(id))) throw at("geri_yukleme_dogrulanamadi", { fark: { taslaklar: paket.taslaklar.size } });
          }
        } catch (e) {
          const kod = e?.tablo?.kod ?? e?.kod ?? "geri_yukleme_yarim";
          // nothing changed: back to how it was. Half written (or unknown): writes stay frozen until a restore succeeds.
          let yarimKaldi = false;
          // the workbooks AND the team photos must be as they were before the restore began; photos that changed make it partial (R-24)
          const yarim = yazmaBasladi && (!(await ayniMi(ortam, simdi)) || !(await fotolarAyniMi(ortam, oncekiFotolar)));
          // never an error that hides the real one: a switch that cannot be turned back is said as a half-finished restore
          if (!yarim) {
            const geri = await depo.bakimAyarla(ortam, kim, onceki.acik, onceki.neden).catch(() => ({ ok: false }));
            if (!geri.ok) yarimKaldi = true;
          } else await durumDegistir(ortam, (v) => ({ ...v, sonGeriYukleme: { zaman: saat().toISOString(), kim, ad: f.ad, once: once?.ad, durum: "yarim", hata: kod } })).catch(() => undefined);
          throw at(kod, { ...(e?.ek ?? {}), ...(yarim || yarimKaldi ? { yarim: true, once: once?.ad } : {}) });
        }
        const kayit = { zaman: saat().toISOString(), kim, ad: f.ad, once: once?.ad, durum: "tamam", ...(onceAtlandi ? { onceYedekAtlandi: true } : {}) };
        await durumDegistir(ortam, (v) => ({ ...v, sonGeriYukleme: kayit })).catch(() => undefined);
        // maintenance a person had switched on stays on; the restore's own is switched off
        const kalsin = onceki.acik && onceki.neden === "elle";
        const kapat = await depo.bakimAyarla(ortam, kim, kalsin, kalsin ? "elle" : "").catch(() => ({ ok: false }));
        return { ok: true, ...kayit, atlanan: atlanan.length, atlananAd: atlanan, ...(kapat.ok ? {} : { bakimAcikKaldi: true }) };
      });
    },

    bakim(ortam, kim, acik) {
      return sonuc(async () => {
        const y = await depo.bakimAyarla(ortam, kim, acik === true, acik === true ? "elle" : "");
        return y.ok ? { ok: true, bakim: acik === true } : { ok: false, kod: y.kod };
      });
    },
  };
}
