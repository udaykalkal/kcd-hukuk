// Security checks of the relay. Pure functions: no network, no disk, no clock of their own.
// aktarici.mjs calls them; each has its tests in koruma.test.mjs.
import { createHash } from "node:crypto";
import { isIP } from "node:net";

const buyukKatla = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i").toUpperCase().trim();
const bos = (x) => x === undefined || x === null || String(x).trim() === "";

/** Body of a request as text (string, Buffer or nothing). */
const metin = (govde) => (typeof govde === "string" ? govde : Buffer.isBuffer(govde) ? govde.toString("utf8") : govde instanceof Uint8Array ? Buffer.from(govde).toString("utf8") : "");
const jsonOku = (govde) => {
  try {
    const o = JSON.parse(metin(govde) || "{}");
    return o && typeof o === "object" ? o : null;
  } catch {
    return null;
  }
};

// ---------- the "never delete" rule, in one place (owner, 24.11.2026) ----------

/** A Sheets batchUpdate request that removes, cuts or trims something. */
const SILEN_ISTEK = /^(delete|remove|trim|cut)/i;

/**
 * True for any request that would delete, trash, clear or cut something: the DELETE method, the trash endpoints, a Drive
 * body that sets `trashed`, a Sheets `:clear` / `:batchClear`, a batchUpdate that holds a delete*, remove*, trim* or cut*
 * request. The relay refuses every one of these before it is sent.
 */
export function silmeIstegiMi(adres, init = {}) {
  const yontem = String(init.method ?? "GET").toUpperCase();
  if (yontem === "DELETE") return true;
  let yol = String(adres);
  try {
    yol = decodeURIComponent(yol);
  } catch {
    /* judged as it is */
  }
  if (/\/trash(\b|$)|emptyTrash/i.test(yol)) return true;
  if (/:(clear|batchClear\w*)(\?|$)/i.test(yol) || /values:batchClear/i.test(yol)) return true;
  const govde = typeof init.body === "string" ? init.body : Buffer.isBuffer(init.body) ? init.body.toString("utf8", 0, Math.min(init.body.length, 100_000)) : "";
  if (/"trashed"\s*:\s*true/i.test(govde)) return true;
  if (govde.includes("\\u")) {
    // an escaped key ("trashed") is read the way JSON reads it
    const o = jsonOku(govde);
    if (o && (o.trashed === true || o.trashed === "true")) return true;
  }
  if (yontem !== "GET" && /batchUpdate/i.test(yol)) {
    const o = jsonOku(govde);
    if (o && silenIstekVarMi(o)) return true;
  }
  return false;
}

function silenIstekVarMi(o) {
  const istekler = Array.isArray(o?.requests) ? o.requests : [];
  return istekler.some((r) => r && typeof r === "object" && Object.keys(r).some((k) => SILEN_ISTEK.test(k)));
}

// ---------- A1 ranges ----------

/** `'Sheet''s'!A1:B2` → { sekme: "Sheet's", hucre: "A1:B2" }; a range without a tab name has sekme null. */
export function aralikAyir(aralik) {
  let s = String(aralik ?? "");
  try {
    s = decodeURIComponent(s);
  } catch {
    /* as it is */
  }
  if (s.startsWith("'")) {
    let ad = "";
    let i = 1;
    for (; i < s.length; i++) {
      if (s[i] === "'") {
        if (s[i + 1] === "'") {
          ad += "'";
          i++;
          continue;
        }
        break;
      }
      ad += s[i];
    }
    if (s[i + 1] !== "!") return { sekme: ad, hucre: "" };
    return { sekme: ad, hucre: s.slice(i + 2) };
  }
  const k = s.lastIndexOf("!");
  return k < 0 ? { sekme: null, hucre: s } : { sekme: s.slice(0, k), hucre: s.slice(k + 1) };
}

const sutunNo = (h) => [...h.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** `A9:E9` or `C5` → { c1, r1, c2, r2 } (columns from 0, rows from 1), or null for anything else (whole columns, names, open ranges). */
export function hucreAyir(hucre) {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d{1,7})(?::\$?([A-Za-z]{1,3})\$?(\d{1,7}))?$/.exec(String(hucre).trim());
  if (!m) return null;
  const c1 = sutunNo(m[1]);
  const r1 = Number(m[2]);
  const c2 = m[3] ? sutunNo(m[3]) : c1;
  const r2 = m[4] ? Number(m[4]) : r1;
  return c2 < c1 || r2 < r1 ? null : { c1, r1, c2, r2 };
}

// ---------- R-01: the connection file's control tabs ----------

const SABLON_ROLU = "UYGULAMA SABLONLARI";
const KLASOR_KIMLIGI = /^[A-Za-z0-9_-]{10,}$/;

const BAGLANTI_RET = { ok: false, durum: 403, kod: "baglanti_yazma_yasak" };

/**
 * A write into the template-folder row of KLASÖRLER (the program's only write there, `sablonEsleme.ts`): one row, row 2 or
 * lower; either the row already holds the template role, or it is empty and the write brings that role itself. Only the
 * id, name and write-flag cells (or a whole row of this role) may be written, with values of the shapes the program writes.
 */
async function sablonYazimiMi({ hucre, degerler, oku }) {
  const h = hucreAyir(hucre);
  if (!h || h.r1 !== h.r2 || h.r1 < 2 || !Array.isArray(degerler) || degerler.length !== 1 || !Array.isArray(degerler[0])) return false;
  const satir = degerler[0];
  if (satir.length === 0 || satir.length > h.c2 - h.c1 + 1) return false;
  let satirlar;
  try {
    satirlar = await oku(`KLASÖRLER!A1:Z${h.r1}`);
  } catch {
    return false;
  }
  if (!Array.isArray(satirlar) || !Array.isArray(satirlar[0])) return false;
  const bas = satirlar[0].map(buyukKatla);
  const ara = (...adlar) => bas.findIndex((x) => adlar.includes(x));
  const rol = ara("ROL"), buro = ara("BURO"), id = ara("KLASOR ID"), ad = ara("AD BAGLANDIGI ANDA"), yazma = ara("YAZMA");
  if (rol < 0 || id < 0) return false;
  const mevcut = Array.isArray(satirlar[h.r1 - 1]) ? satirlar[h.r1 - 1] : [];
  const bosSatir = mevcut.every(bos);
  if (!bosSatir && buyukKatla(mevcut[rol]) !== SABLON_ROLU) return false;
  let rolYazildi = false;
  for (let k = 0; k < satir.length; k++) {
    const sutun = h.c1 + k;
    const v = satir[k] === null || satir[k] === undefined ? "" : String(satir[k]);
    if (sutun === rol) {
      if (buyukKatla(v) !== SABLON_ROLU) return false;
      rolYazildi = true;
    } else if (sutun === id) {
      if (v !== "" && !KLASOR_KIMLIGI.test(v)) return false;
    } else if (sutun === ad) {
      if (v.length > 200 || /[\u0000-\u001f]/.test(v)) return false;
    } else if (sutun === yazma) {
      if (v !== "" && v.toUpperCase() !== "VAR") return false;
    } else if (sutun === buro) {
      if (v.length > 80 || /[\u0000-\u001f]/.test(v)) return false;
      if (!bosSatir && buyukKatla(v) !== buyukKatla(mevcut[buro])) return false;
    } else if (v !== "") return false;
  }
  return bosSatir ? rolYazildi : true;
}

export const FOTO_EN_COK = 45_000;
export const FOTO_ADRESI = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
/** The id of a team photo's own record (contract C-foto): what a team row holds instead of the picture is the text `foto:<id>`. */
export const FOTO_KIMLIGI = /^[A-Za-z0-9_-]{8,40}$/;
/** A stored picture (a small jpeg, png or webp data URL) → { tur, bayt } to answer with, or null when it is anything else. */
export function fotoCoz(adres) {
  if (typeof adres !== "string" || adres.length > FOTO_EN_COK || !FOTO_ADRESI.test(adres)) return null;
  const tur = /^data:(image\/[a-z]+);base64,/.exec(adres)[1];
  return { tur, bayt: Buffer.from(adres.slice(adres.indexOf(",") + 1), "base64") };
}
const EKIP_OKUMA_SATIRI = 1000;
/**
 * The size of one cell of the team table once no inline photo is left in it (19-S-05). Until then a row may carry its picture itself
 * (up to `FOTO_EN_COK`); afterwards a cell is a name, a mail address or the short reference `foto:<id>`, and anything longer is refused.
 * A picture that arrives (a data URL) is not refused here: the relay stores it as its own record and writes the reference instead.
 */
export const EKIP_HUCRE_EN_COK = 400;
async function ekipHucreSiniriAsildi({ yazimlar, oku }) {
  const uzun = (h) => typeof h === "string" && h.length > EKIP_HUCRE_EN_COK && !(h.length <= FOTO_EN_COK && FOTO_ADRESI.test(h));
  const budur = yazimlar.some((y) => buyukKatla(aralikAyir(y?.aralik).sekme) === "EKIP" && Array.isArray(y.degerler) && y.degerler.some((r) => Array.isArray(r) && r.some(uzun)));
  if (!budur) return false;
  let satirlar;
  try {
    satirlar = await oku(`'EKİP'!A1:Z${EKIP_OKUMA_SATIRI}`);
  } catch {
    return false; // what the table holds is not known: the old rule (no new limit) stands
  }
  const resimVar = Array.isArray(satirlar) && satirlar.some((r) => Array.isArray(r) && r.some((h) => typeof h === "string" && FOTO_ADRESI.test(h)));
  return !resimVar;
}

/**
 * A member's one allowed write into EKİP: the FOTOĞRAF cell of THEIR OWN row, nothing else. The row is the one whose E-POSTA
 * is the signed-in session's e-mail (read here from the database, never taken from the request); it must be the only such
 * row. One range, one row, one cell, one value: an empty value (clears the photo) or a small jpeg/png/webp data URL.
 */
async function ekipFotoYazimiMi({ yazimlar, kisi, oku }) {
  if (!Array.isArray(yazimlar) || yazimlar.length !== 1 || bos(kisi)) return false;
  const y = yazimlar[0];
  const { sekme, hucre } = aralikAyir(y?.aralik);
  if (sekme === null || buyukKatla(sekme) !== "EKIP") return false;
  const h = hucreAyir(hucre);
  if (!h || h.r1 !== h.r2 || h.r1 < 2 || h.c2 - h.c1 > 1) return false;
  const d = y.degerler;
  if (!Array.isArray(d) || d.length !== 1 || !Array.isArray(d[0]) || d[0].length !== 1 || typeof d[0][0] !== "string") return false;
  const v = d[0][0];
  if (v !== "" && !(v.length <= FOTO_EN_COK && FOTO_ADRESI.test(v)) && !/^foto:[A-Za-z0-9_-]{8,40}$/.test(v)) return false;
  let satirlar;
  try {
    satirlar = await oku(`'EKİP'!A1:Z${EKIP_OKUMA_SATIRI}`);
  } catch {
    return false;
  }
  if (!Array.isArray(satirlar) || !Array.isArray(satirlar[0]) || h.r1 > EKIP_OKUMA_SATIRI) return false;
  const bas = satirlar[0].map(buyukKatla);
  const eposta = bas.findIndex((x) => x === "E-POSTA" || x === "E POSTA");
  const foto = bas.findIndex((x) => x === "FOTOGRAF" || x === "FOTO");
  if (eposta < 0 || foto < 0 || h.c1 !== foto) return false;
  const ben = String(kisi).trim().toLowerCase();
  const benimkiler = [];
  for (let i = 1; i < satirlar.length; i++) {
    const r = satirlar[i];
    if (Array.isArray(r) && String(r[eposta] ?? "").trim().toLowerCase() === ben) benimkiler.push(i + 1);
  }
  return benimkiler.length === 1 && benimkiler[0] === h.r1;
}

// ---------- TAKVİMLER: which calendar a büro's records go to ----------

/** The one written form a calendar write may have: the quoted tab name and one cell or one block, no open or absolute ranges. */
const TAKVIM_ARALIGI = /^'TAKVİMLER'!([A-Z])([1-9]\d?)(?::([A-Z])([1-9]\d?))?$/;
/** The same rows the relay reads its calendar list from (`takvimlerAl`). */
const TAKVIM_SON_SATIR = 50;
const TAKVIM_RET = { ...BAGLANTI_RET, takvim: true };

/**
 * A yönetici's switch of calendars (Ayarlar › Ofis): ONLY the TAKVİM ID and YAZMA cells of data rows that are already there.
 * A new id is empty or exactly one that stands in the TAKVİM ID column before this write, so the page can never point the
 * program at a calendar the office did not bind by hand; YAZMA is `VAR` or `YOK`. The whole request is judged: one range of
 * another tab, one cell outside, one odd value or shape, and nothing is written.
 */
async function takvimYazimiMi({ yazimlar, oku }) {
  if (!Array.isArray(yazimlar) || yazimlar.length === 0 || yazimlar.length > 100) return false;
  let satirlar;
  try {
    satirlar = await oku(`'TAKVİMLER'!A1:Z${TAKVIM_SON_SATIR}`);
  } catch {
    return false;
  }
  if (!Array.isArray(satirlar) || !Array.isArray(satirlar[0])) return false;
  const bas = satirlar[0].map(buyukKatla);
  // exactly one column of each heading, else the table is not the one this rule was written for
  const tek = (ad) => {
    const bulunan = bas.flatMap((x, i) => (x === ad ? [i] : []));
    return bulunan.length === 1 ? bulunan[0] : -1;
  };
  const buro = tek("BURO"), rol = tek("ROL"), id = tek("TAKVIM ID"), yazma = tek("YAZMA");
  if (buro < 0 || rol < 0 || id < 0 || yazma < 0) return false;
  const veriSatiriMi = (r) => Array.isArray(r) && !bos(r[buro]) && !bos(r[rol]);
  const bagli = new Set(satirlar.slice(1).filter(veriSatiriMi).map((r) => String(r[id] ?? "").trim()).filter((x) => x.length >= 5));
  const yazilan = new Set();
  for (const y of yazimlar) {
    const m = typeof y?.aralik === "string" ? TAKVIM_ARALIGI.exec(y.aralik) : null;
    if (!m) return false;
    const c1 = sutunNo(m[1]);
    const r1 = Number(m[2]);
    const c2 = m[3] ? sutunNo(m[3]) : c1;
    const r2 = m[4] ? Number(m[4]) : r1;
    if (c2 < c1 || r2 < r1 || r1 < 2 || r2 > TAKVIM_SON_SATIR) return false;
    const d = y.degerler;
    if (!Array.isArray(d) || d.length !== r2 - r1 + 1) return false;
    for (let r = r1; r <= r2; r++) {
      const satir = d[r - r1];
      if (!veriSatiriMi(satirlar[r - 1]) || !Array.isArray(satir) || satir.length !== c2 - c1 + 1) return false;
      for (let c = c1; c <= c2; c++) {
        const v = satir[c - c1];
        const hucre = `${c}:${r}`;
        if (typeof v !== "string" || yazilan.has(hucre)) return false;
        yazilan.add(hucre);
        if (c === id) {
          if (v !== "" && !bagli.has(v)) return false;
        } else if (c === yazma) {
          if (v !== "VAR" && v !== "YOK") return false;
        } else return false;
      }
    }
  }
  return true;
}

/** The only tabs of the connection file a layout update may change or add (src/sema/duzen.ts). */
const DUZENLENEBILIR_SEKMELER = new Set(["EKIP", "AYARLAR"]);

/**
 * Structure requests on the connection file (the program's layout updates): a yönetici only. More rows or columns for any tab
 * but TAKVİMLER; headings, formats and marks only on EKİP and AYARLAR, which may also be added when missing. Anything else
 * could put a value into TAKVİMLER or KLASÖRLER and go around the cell rules above, so one such part refuses the whole
 * request. `sekmeler` are the file's tabs as the database holds them.
 */
export function baglantiDuzenlemesiDenetle({ istekler, yonetici, sekmeler }) {
  if (!yonetici || !Array.isArray(istekler) || istekler.length === 0 || !Array.isArray(sekmeler)) return BAGLANTI_RET;
  const izinli = new Set(sekmeler.filter((x) => DUZENLENEBILIR_SEKMELER.has(buyukKatla(x.ad))).map((x) => x.sekmeId));
  for (const i of istekler) {
    if (!i || typeof i !== "object" || Object.keys(i).length !== 1) return BAGLANTI_RET;
    const [tur] = Object.keys(i);
    const g = i[tur] ?? {};
    let uygun = false;
    if (tur === "appendDimension") {
      const sekme = sekmeler.find((x) => x.sekmeId === g.sheetId);
      uygun = Boolean(sekme) && buyukKatla(sekme.ad) !== "TAKVIMLER";
    } else if (tur === "addSheet") {
      const o = g.properties ?? {};
      uygun = Number.isInteger(o.sheetId) && !sekmeler.some((x) => x.sekmeId === o.sheetId) && DUZENLENEBILIR_SEKMELER.has(buyukKatla(o.title));
      if (uygun) izinli.add(o.sheetId);
    } else if (tur === "repeatCell" || tur === "setDataValidation") uygun = izinli.has(g.range?.sheetId);
    else if (tur === "addProtectedRange") uygun = izinli.has(g.protectedRange?.range?.sheetId);
    else if (tur === "updateSheetProperties") uygun = izinli.has(g.properties?.sheetId) && g.properties.title === undefined;
    else if (tur === "createDeveloperMetadata") {
      const yer = g.developerMetadata?.location ?? {};
      uygun = yer.sheetId === undefined ? yer.spreadsheet === true : izinli.has(yer.sheetId);
    } else if (tur === "updateDeveloperMetadata") uygun = true; // changes the value of a mark that already exists, never a cell
    if (!uygun) return BAGLANTI_RET;
  }
  return { ok: true };
}

// ---------- M3: settings that decide who is trusted are the administrator's ----------

/** AYARLAR keys only an administrator writes: the office approvals, the assistant's models, the Drive places, the clean start, the official tables, the stage-task list, the office instruction and the style examples (R-37; the lawyers' own approvals of rules stay member-writable). */
const YONETICI_AYAR_ANAHTARLARI = new Set(["ofisonay", "ofisonaygecmis", "asistanmodelleri", "driveyerleri", "temizbaslangic", "asamagorevleri", "ofistalimati", "uslupornekleri"]);
const YONETICI_AYAR_ONEKI = "resmitablo.";
const AYAR_OKUMA_EN_COK_SATIR = 5000;

/** A settings key as compared: trimmed, lower case (a key typed another way is the same key). */
const ayarAnahtari = (v) => String(v ?? "").trim().toLowerCase();
const yoneticiAnahtariMi = (v) => {
  const k = ayarAnahtari(v);
  return YONETICI_AYAR_ANAHTARLARI.has(k) || k.startsWith(YONETICI_AYAR_ONEKI);
};

/**
 * A member's write into AYARLAR: allowed unless a row of the range already holds an administrator-only key (writing any cell of
 * that row changes it) or the range writes such a key into the key column. The key column is read from the tab's own heading
 * (ANAHTAR), else it is the first column. A tab that cannot be read, or a range that is not plain cells, is refused.
 */
async function ayarYazimiMi({ yazimlar, oku }) {
  const araliklar = [];
  for (const y of yazimlar) {
    const { sekme, hucre } = aralikAyir(y?.aralik);
    if (sekme === null || buyukKatla(sekme) !== "AYARLAR") continue;
    const h = hucreAyir(hucre);
    if (!h || h.r2 > AYAR_OKUMA_EN_COK_SATIR || !Array.isArray(y.degerler)) return false;
    araliklar.push({ h, degerler: y.degerler });
  }
  if (araliklar.length === 0) return true;
  let satirlar;
  try {
    satirlar = await oku(`'AYARLAR'!A1:B${Math.max(...araliklar.map((x) => x.h.r2))}`);
  } catch {
    return false;
  }
  if (!Array.isArray(satirlar)) return false;
  const baslik = Array.isArray(satirlar[0]) ? satirlar[0].map(buyukKatla) : [];
  const anahtarSutunu = Math.max(0, baslik.findIndex((x) => x === "ANAHTAR" || x === "KEY"));
  for (const { h, degerler } of araliklar) {
    for (let r = h.r1; r <= h.r2; r++) {
      const var_ = Array.isArray(satirlar[r - 1]) ? satirlar[r - 1][anahtarSutunu] : "";
      if (yoneticiAnahtariMi(var_)) return false;
      if (anahtarSutunu >= h.c1 && anahtarSutunu <= h.c2) {
        const yeni = Array.isArray(degerler[r - h.r1]) ? degerler[r - h.r1][anahtarSutunu - h.c1] : "";
        if (yoneticiAnahtariMi(yeni)) return false;
      }
    }
  }
  return true;
}

/**
 * Who may write which tab of the connection file. The program itself writes AYARLAR (everybody, the office settings) and, as
 * yönetici, EKİP (team management), the template-folder row of KLASÖRLER and, in the shape above, the calendar cells of
 * TAKVİMLER. Every other tab and cell is nobody's through the relay: they hold what decides which folders, calendars and
 * people the relay opens, so they stay hand work. `takvim: true` marks an answer about a calendar write.
 */
export async function baglantiYazimlariDenetle({ yazimlar, yonetici, oku, kisi = "" }) {
  // a request that names TAKVİMLER at all is a calendar switch and nothing else
  if (yazimlar.some((y) => buyukKatla(aralikAyir(y?.aralik).sekme) === "TAKVIMLER")) {
    return yonetici && (await takvimYazimiMi({ yazimlar, oku })) ? { ok: true, takvim: true } : TAKVIM_RET;
  }
  for (const y of yazimlar) {
    const { sekme, hucre } = aralikAyir(y?.aralik);
    if (sekme === null) return BAGLANTI_RET;
    const ad = buyukKatla(sekme);
    if (ad === "AYARLAR") {
      // the office settings are written by everybody, except the keys that decide who is trusted (those are the yönetici's)
      if (yonetici || (await ayarYazimiMi({ yazimlar: [y], oku }))) continue;
      return BAGLANTI_RET;
    }
    // 19-S-05: once no inline picture is left in the team table, a cell is small (the relay turns a new picture into its own record)
    if (ad === "EKIP" && (await ekipHucreSiniriAsildi({ yazimlar: [y], oku }))) return BAGLANTI_RET;
    if (ad === "EKIP" && yonetici) continue;
    // a member saves their own photo: the one cell of their own EKİP row, in a request of its own
    if (ad === "EKIP" && (await ekipFotoYazimiMi({ yazimlar, kisi, oku }))) continue;
    if (ad === "KLASORLER" && yonetici && (await sablonYazimiMi({ hucre, degerler: y.degerler, oku }))) continue;
    return BAGLANTI_RET;
  }
  return { ok: true };
}

// ---------- R-04: Drive, by allow-list ----------

const DRIVE_RET = { ok: false, kod: "drive_yasak" };
// a parent may also be the word `root` (the drive's top folder)
const DRIVE_KIMLIK = /^[A-Za-z0-9_-]{1,120}$/;
const YENI_DOSYA_ANAHTARLARI = ["name", "mimeType", "parents"];

function yeniDosyaGovdesiMi(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return false;
  if (Object.keys(o).some((k) => !YENI_DOSYA_ANAHTARLARI.includes(k))) return false;
  if (typeof o.name !== "string" || !o.name) return false;
  if (o.mimeType !== undefined && !(typeof o.mimeType === "string" && /^[\w.+-]+\/[\w.+-]+$/.test(o.mimeType))) return false;
  return Array.isArray(o.parents) && o.parents.length === 1 && typeof o.parents[0] === "string" && DRIVE_KIMLIK.test(o.parents[0]);
}

/** The JSON part of a multipart/related upload body (the file's metadata), or null. */
function cokluUstveri(govde) {
  if (!Buffer.isBuffer(govde)) return null;
  const bas = govde.toString("utf8", 0, Math.min(govde.length, 16_384));
  const m = /Content-Type: application\/json[^\r\n]*\r\n\r\n(\{[^\r\n]*\})\r\n--/i.exec(bas);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

/**
 * Every request the relay sends to Drive must be one of the shapes the program
 * really uses; anything else is refused (owner's rule: nothing deletes, moves, shares or overwrites). The allowed shapes:
 * read a file's details, list a folder, export or download a file, create a folder or a file (one parent), copy a file into
 * the reading cache, upload a NEW file (multipart, or a resumable session: opened with plain JSON details, then the bytes). Query keys are allow-listed too, so a
 * `trashed`, `addParents`, `removeParents` or `permissions` can ride in neither the address nor the body.
 */
export function driveIstegiDenetle(adres, init = {}, oturumlar = null) {
  const ham = String(adres);
  if (/\.\.|%2e|%2f|%5c|\\/i.test(ham.split("?")[0])) return DRIVE_RET;
  let u;
  try {
    u = new URL(ham);
  } catch {
    return DRIVE_RET;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port || u.hash) return DRIVE_RET;
  const y = String(init.method ?? "GET").toUpperCase();
  const sorguTamam = (izinli) => [...u.searchParams.keys()].every((k) => izinli.includes(k));
  const yol = u.pathname;
  if (u.hostname !== "www.googleapis.com") return DRIVE_RET;
  const guvenli = (ortak) => (ortak ? { ok: true } : DRIVE_RET);
  if (yol === "/drive/v3/files") {
    if (y === "GET") return guvenli(sorguTamam(["q", "fields", "pageSize", "pageToken", "orderBy", "supportsAllDrives", "includeItemsFromAllDrives"]));
    if (y === "POST") return guvenli(sorguTamam(["fields", "supportsAllDrives"]) && yeniDosyaGovdesiMi(jsonOku(init.body)) && jsonOku(init.body) !== null);
    return DRIVE_RET;
  }
  const dosya = /^\/drive\/v3\/files\/([A-Za-z0-9_-]+)(\/export|\/copy)?$/.exec(yol);
  if (dosya) {
    if (!dosya[2]) return guvenli(y === "GET" && sorguTamam(["fields", "supportsAllDrives", "alt"]) && (!u.searchParams.has("alt") || u.searchParams.get("alt") === "media"));
    if (dosya[2] === "/export") return guvenli(y === "GET" && sorguTamam(["mimeType"]));
    return guvenli(y === "POST" && sorguTamam(["ocrLanguage", "fields", "supportsAllDrives"]) && yeniDosyaGovdesiMi(jsonOku(init.body)));
  }
  if (yol === "/upload/drive/v3/files") {
    const tur = u.searchParams.get("uploadType");
    if (y === "POST" && tur === "resumable") {
      // opens an upload session for ONE NEW file (the details are plain JSON, one parent); no session id may be named here
      return guvenli(!u.searchParams.has("upload_id") && sorguTamam(["uploadType", "fields", "supportsAllDrives"]) && yeniDosyaGovdesiMi(jsonOku(init.body)));
    }
    if (y === "PUT") {
      // 2.19.2: sends the bytes into an upload session that Google ITSELF just gave this relay (the address of a session-open answer,
      // remembered once by `oturumDefteri`); no pattern guesses the shape of Google's address. Any other address, a second use
      // of the same one, or a call without the ledger is refused. The path is exactly the upload path: it names no file id.
      return guvenli(oturumAdresiMi(ham) && oturumlar?.var?.(ham) === true);
    }
    return guvenli(y === "POST" && tur === "multipart" && sorguTamam(["uploadType", "ocrLanguage", "fields", "supportsAllDrives"]) && yeniDosyaGovdesiMi(cokluUstveri(init.body)));
  }
  return DRIVE_RET;
}

/**
 * Is this the shape of an upload session address (https, Google's host, exactly the upload path, a session id, nothing hidden in
 * the address)? Used only to decide what the ledger may remember and what a PUT may carry; Google's own query keys are not listed.
 */
export function oturumAdresiMi(adres) {
  const ham = String(adres);
  if (ham.length > 2000 || /\.\.|%2e|%2f|%5c|\\/i.test(ham.split("?")[0])) return false;
  let u;
  try {
    u = new URL(ham);
  } catch {
    return false;
  }
  return u.protocol === "https:" && !u.username && !u.password && !u.port && !u.hash && u.hostname === "www.googleapis.com" && u.pathname === "/upload/drive/v3/files" && (u.searchParams.get("upload_id") ?? "") !== "";
}

/** A request that opens an upload session for a new file (its answer carries the session address in `location`). */
export function oturumAcmaMi(adres, init = {}) {
  try {
    const u = new URL(String(adres));
    return String(init.method ?? "GET").toUpperCase() === "POST" && u.pathname === "/upload/drive/v3/files" && u.searchParams.get("uploadType") === "resumable";
  } catch {
    return false;
  }
}

/**
 * The upload sessions Google just gave this relay (memory only, a few minutes, a handful of entries, each used once). A PUT of
 * the backup's bytes is allowed only into an address in here; everything else stays refused.
 */
export function oturumDefteri({ simdi = () => Date.now(), omur = 300_000, azami = 8 } = {}) {
  const kayit = new Map(); // exact address → expiry
  const temizle = () => { for (const [k, b] of kayit) if (b <= simdi()) kayit.delete(k); };
  return {
    /** Remembers an address Google answered a session-open with; anything of another shape is ignored. */
    ver(adres) {
      temizle();
      const a = String(adres ?? "");
      if (!oturumAdresiMi(a)) return false;
      while (kayit.size >= azami) kayit.delete(kayit.keys().next().value);
      kayit.set(a, simdi() + omur);
      return true;
    },
    var(adres) { temizle(); return kayit.has(String(adres)); },
    /** Forgets it: the address is spent when its PUT is sent. */
    kullan(adres) { temizle(); return kayit.delete(String(adres)); },
    boyut: () => { temizle(); return kayit.size; },
  };
}

/** The door's rule before a Drive request leaves: refuses, and spends a session address when its PUT is let through. */
export function driveOncesi(adres, init, oturumlar) {
  if (silmeIstegiMi(adres, init)) return { ok: false, kod: "silme_yasak" };
  const izin = driveIstegiDenetle(adres, init, oturumlar);
  if (izin.ok && String(init?.method ?? "").toUpperCase() === "PUT") oturumlar.kullan(adres);
  return izin;
}
/** After the answer: the address of a session Google opened is remembered (exactly as given, for one PUT). */
export function driveSonrasi(adres, init, yanit, oturumlar) {
  if (oturumAcmaMi(adres, init) && yanit?.status === 200) oturumlar.ver(yanit.headers?.get?.("location") ?? "");
}

// ---------- R-05: what one person may spend (model keys of the office, the case-law machine) ----------

/**
 * The limits. A model call spends the office's key (when the person has none of their own) and a lawyer's time, so a
 * stuck page, a stolen cookie or a bad loop must not be able to burn it without end. Limits are per person.
 */
export const KOTA = {
  /** model calls per person per minute and per day (UTC) */
  dakikaAzami: 8,
  gunAzami: 300,
  /** the largest question, in bytes (about 1 MB: 400.000 characters of documents with the rest of the request; the body cap alone is 30 MB) */
  istemAzami: 1_000_000,
  /** calls running at the same time: one person, and all together */
  kisiEszamanli: 2,
  genelEszamanli: 6,
  /** the highest effort a member may ask for; a yönetici may ask for `max` */
  uyeEforTavani: "xhigh",
  /** presses of "Aç" on the case-law machine per person */
  makineAcAzami: 3,
  makineAcPenceresiMs: 600_000,
};

const EFOR_SIRASI = ["low", "medium", "high", "xhigh", "max"];
/** Jobs of the assistant's engine that are short edits or questions: medium unless the person chose an effort. Everything else is high. */
const ORTA_ISLER = new Set(["duzenle", "emsal", "takvim", "cevap", "eposta", "arastir"]);
const isEforu = (is) => (typeof is === "string" && ORTA_ISLER.has(is) ? "medium" : "high");

export function kotaKur({ simdi = () => Date.now(), sinirlar = KOTA } = {}) {
  const dakika = new Map(); // person → times (ms) of the calls of the last minute
  const gun = new Map(); // person → { gun, n }
  const kisiAktif = new Map();
  let genel = 0;
  const makine = new Map(); // person → times of "Aç"
  // the day of the limit is the office's day: it turns over at Istanbul midnight (UTC+3 all year), not at UTC midnight
  const istanbulGunu = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" });
  const gunuYaz = (t) => istanbulGunu.format(t);
  return {
    /** Asks to start one model call. { ok: true, birak, geriVer } (call `birak` when it ends; `geriVer` gives the minute and day counts back when the provider failed before any text) or { ok: false, durum, kod, bekle? }. */
    modelIzni({ kisi, istemBayt = 0 }) {
      const t = simdi();
      const ret = (durum, kod, bekle) => ({ ok: false, durum, kod, ...(bekle ? { bekle } : {}) });
      if (istemBayt > sinirlar.istemAzami) return ret(413, "istem_buyuk");
      const bugun = gunuYaz(t);
      for (const [k, v] of gun) if (v.gun !== bugun) gun.delete(k);
      const g = gun.get(kisi) ?? { gun: bugun, n: 0 };
      if (g.n >= sinirlar.gunAzami) return ret(429, "kota_gun", Math.max(1, Math.ceil((Date.parse(`${bugun}T00:00:00+03:00`) + 86_400_000 - t) / 1000)));
      const son = (dakika.get(kisi) ?? []).filter((x) => t - x < 60_000);
      if (son.length >= sinirlar.dakikaAzami) return ret(429, "kota_dakika", Math.max(1, Math.ceil((son[0] + 60_000 - t) / 1000)));
      if ((kisiAktif.get(kisi) ?? 0) >= sinirlar.kisiEszamanli) return ret(429, "mesgul", 5);
      if (genel >= sinirlar.genelEszamanli) return ret(503, "mesgul_genel", 5);
      son.push(t);
      dakika.set(kisi, son);
      gun.set(kisi, { gun: bugun, n: g.n + 1 });
      kisiAktif.set(kisi, (kisiAktif.get(kisi) ?? 0) + 1);
      genel += 1;
      let birakildi = false;
      let verildi = false;
      return {
        ok: true,
        /** The provider failed before any text was sent: this call is not counted against the person. Safe to call twice. */
        geriVer() {
          if (verildi) return;
          verildi = true;
          const liste = dakika.get(kisi);
          const i = liste ? liste.indexOf(t) : -1;
          if (i >= 0) liste.splice(i, 1);
          const gg = gun.get(kisi);
          if (gg && gg.gun === bugun && gg.n > 0) gg.n -= 1;
        },
        birak() {
          if (birakildi) return;
          birakildi = true;
          genel -= 1;
          const n = (kisiAktif.get(kisi) ?? 1) - 1;
          if (n <= 0) kisiAktif.delete(kisi);
          else kisiAktif.set(kisi, n);
        },
      };
    },
    /** The effort a person's call may run at: a member never above the cap; nothing or an unknown name means the job's default. */
    eforSinirla(efor, yonetici, is) {
      const tavan = yonetici ? "max" : sinirlar.uyeEforTavani;
      // a chosen effort always wins; otherwise the job decides (never "max" by itself, 16-S-02)
      const istenen = EFOR_SIRASI.includes(efor) ? efor : isEforu(is);
      return EFOR_SIRASI.indexOf(istenen) > EFOR_SIRASI.indexOf(tavan) ? tavan : istenen;
    },
    /** A press on "Aç" of the case-law machine. */
    makineAcIzni(kisi) {
      const t = simdi();
      const son = (makine.get(kisi) ?? []).filter((x) => t - x < sinirlar.makineAcPenceresiMs);
      if (son.length >= sinirlar.makineAcAzami) return { ok: false, durum: 429, kod: "kota_makine", bekle: Math.max(1, Math.ceil((son[0] + sinirlar.makineAcPenceresiMs - t) / 1000)) };
      son.push(t);
      makine.set(kisi, son);
      return { ok: true };
    },
  };
}

// ---------- R-08 / C-03: security headers and the content security policy ----------

/**
 * Finds the scripts of a page. Only real <script> tags count: the text inside a script (a bundle that holds the words
 * "<script>" in a string) is skipped up to the closing tag, as the browser does. Returns the inline scripts with the hash
 * source a policy needs for each, and how many scripts point at a file (a policy without a file source cannot run those).
 */
export function satirIciBetikler(html) {
  const satirIci = [];
  let dis = 0;
  const bul = /<script\b([^>]*)>/gi;
  let konum = 0;
  for (;;) {
    bul.lastIndex = konum;
    const a = bul.exec(html);
    if (!a) break;
    const bas = a.index + a[0].length;
    const bitis = html.slice(bas).search(/<\/script/i);
    if (bitis < 0) break;
    const metin = html.slice(bas, bas + bitis);
    if (/\bsrc\s*=/i.test(a[1])) dis += 1;
    else satirIci.push({ metin, ozet: `'sha256-${createHash("sha256").update(metin, "utf8").digest("base64")}'` });
    konum = bas + bitis + 8;
  }
  return { satirIci, dis };
}

/**
 * The content security policy for the one inlined page. Scripts run only when their hash is
 * listed (the page's own inline script; nothing injected later, no eval). Styles allow 'unsafe-inline' because the page's React
 * code and the sign-in pages set `style` attributes and the build puts its CSS in <style> tags; a style cannot run code.
 * Everything else is shut: no other host to connect to, no frames, no plugins, no <base>, forms only to this site and Google's sign-in.
 */
export function icerikGuvenligi(betikOzetleri = []) {
  return [
    "default-src 'none'",
    `script-src ${betikOzetleri.length ? betikOzetleri.join(" ") : "'none'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join("; ");
}

/** Headers every response carries (set before anything else is written; a route may override `cache-control` for icons and the page). */
export const GUVENLIK_BASLIKLARI = Object.freeze({
  "content-security-policy": icerikGuvenligi(),
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "cache-control": "no-store",
});

// ---------- R-09: calendar writes ----------

const TAKVIM_OKUMA_SORGUSU = ["timeMin", "timeMax", "singleEvents", "orderBy", "maxResults", "pageToken", "fields", "showDeleted", "q", "timeZone"];
const TAKVIM_ALANLARI = ["summary", "description", "location", "start", "end", "reminders", "colorId", "status", "extendedProperties", "attendees"];

/**
 * What of a calendar request is passed on to Google (audit R-09). The office account sends the invitations, so no person
 * may make it mail outsiders: `sendUpdates` is always `none`; only the query keys the page uses pass; only the event fields the
 * page writes pass (no conference, organizer, source, attachments, recurrence); attendees are kept only when the address is on
 * the team, a bound calendar, or in an office domain. Returns { ok: true, sorgu: "?…", govde: Buffer | null, dusen } or { ok: false, kod }.
 */
export function takvimIstegiHazirla({ yontem, sorgu, govde, izinliEpostalar = new Set(), ofisAlanlari = [] }) {
  const yazar = String(yontem).toUpperCase() !== "GET";
  const kalan = new URLSearchParams();
  if (!yazar) for (const [k, v] of sorgu) if (TAKVIM_OKUMA_SORGUSU.includes(k)) kalan.append(k, v);
  if (yazar) kalan.set("sendUpdates", "none");
  const ek = kalan.toString() ? `?${kalan}` : "";
  if (!yazar || !govde || govde.length === 0) return { ok: true, sorgu: ek, govde: null, dusen: 0 };
  const o = jsonOku(govde);
  if (!o || Array.isArray(o)) return { ok: false, durum: 400, kod: "istek_bozuk" };
  const cikti = {};
  for (const k of TAKVIM_ALANLARI) if (o[k] !== undefined) cikti[k] = o[k];
  // R-27: a new event may name its own fixed id (Calendar's alphabet, a-v and 0-9), so a second maker is answered "already exists"
  if (String(yontem).toUpperCase() === "POST" && typeof o.id === "string" && /^[a-v0-9]{5,1024}$/.test(o.id)) cikti.id = o.id;
  if (cikti.status !== undefined && !["confirmed", "tentative", "cancelled"].includes(cikti.status)) delete cikti.status;
  let dusen = 0;
  if (cikti.attendees !== undefined) {
    const alanlar = ofisAlanlari.map((x) => String(x).trim().toLowerCase()).filter(Boolean);
    const liste = Array.isArray(cikti.attendees) ? cikti.attendees : [];
    cikti.attendees = liste.flatMap((x) => {
      const e = typeof x?.email === "string" ? x.email.trim() : "";
      const kucukE = e.toLowerCase();
      const ok = /^[^\s@]+@[^\s@]+$/.test(e) && (izinliEpostalar.has(kucukE) || alanlar.includes(kucukE.split("@")[1]));
      if (!ok) dusen += 1;
      return ok ? [{ email: e }] : [];
    });
  }
  return { ok: true, sorgu: ek, govde: Buffer.from(JSON.stringify(cikti)), dusen };
}

// ---------- R-12: the address of "another provider" (an owner types it; the relay then calls it with a key) ----------

const ipv4Ozel = (o) => {
  const [a, b, c] = o;
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113)
  );
};

/** The eight 16-bit groups of an IPv6 address (an embedded dotted IPv4 tail is read), or null. */
function ipv6Gruplari(ip) {
  let s = ip.toLowerCase().split("%")[0];
  const nokta = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(s);
  if (nokta) {
    const [x1, x2, x3, x4] = nokta.slice(1).map(Number);
    if ([x1, x2, x3, x4].some((n) => n > 255)) return null;
    s = s.slice(0, nokta.index) + ((x1 << 8) | x2).toString(16) + ":" + ((x3 << 8) | x4).toString(16);
  }
  const cift = s.split("::");
  if (cift.length > 2) return null;
  const bas = cift[0] ? cift[0].split(":") : [];
  const son = cift.length === 2 && cift[1] ? cift[1].split(":") : [];
  const eksik = 8 - bas.length - son.length;
  if ((cift.length === 1 && eksik !== 0) || eksik < 0) return null;
  const hepsi = [...bas, ...Array(cift.length === 2 ? eksik : 0).fill("0"), ...son];
  if (hepsi.length !== 8 || hepsi.some((x) => !/^[0-9a-f]{1,4}$/.test(x))) return null;
  return hepsi.map((x) => parseInt(x, 16));
}

/** True when the address is not a public internet address (private, loopback, link-local, metadata, multicast, reserved) or cannot be read. */
export function ozelAdresMi(ip) {
  const tur = isIP(String(ip));
  if (tur === 4) return ipv4Ozel(String(ip).split(".").map(Number));
  if (tur !== 6) return true;
  const g = ipv6Gruplari(String(ip));
  if (!g) return true;
  const gomulu = (i) => ipv4Ozel([g[i] >> 8, g[i] & 255, g[i + 1] >> 8, g[i + 1] & 255]);
  if (g.every((x) => x === 0) || (g.slice(0, 7).every((x) => x === 0) && g[7] === 1)) return true; // :: and ::1
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return gomulu(6); // ::ffff:a.b.c.d (IPv4-mapped)
  if (g.slice(0, 6).every((x) => x === 0)) return true; // ::a.b.c.d (IPv4-compatible, retired)
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return gomulu(6); // 64:ff9b::/96 NAT64
  if (g[0] === 0x2002) return gomulu(1); // 6to4
  if (g[0] === 0x2001 && (g[1] === 0 || g[1] === 0xdb8)) return true; // Teredo, documentation
  return (g[0] & 0xfe00) === 0xfc00 || (g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xff00) === 0xff00; // fc00::/7, fe80::/10, ff00::/8
}

/**
 * Checks the address of "another provider" the way the relay will use it: https, no login in the address, a real name, and
 * EVERY address the name resolves to is public. Asked when the address is saved and again before every call (a name can be moved
 * into the private network later). `cozucu(ad)` is `dns.promises.lookup(ad, { all: true })`. Fails closed: a name that does not resolve is refused.
 */
export async function tabanDogrula(adres, cozucu) {
  const RET = { ok: false, kod: "adres_gecersiz" };
  let u;
  try {
    u = new URL(String(adres));
  } catch {
    return RET;
  }
  const h = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || u.username || u.password) return RET;
  if (!h.includes(".") || isIP(h.replace(/^\[|\]$/g, "")) || /^[\d.]+$/.test(h) || h.startsWith("[") || /(^|\.)(localhost|internal|local|lan|home|corp)$/.test(h)) return RET;
  let adresler;
  try {
    adresler = await cozucu(h);
  } catch {
    return RET;
  }
  if (!Array.isArray(adresler) || adresler.length === 0) return RET;
  return adresler.every((x) => !ozelAdresMi(x?.address)) ? { ok: true } : RET;
}

// ---------- drafts of a case kept in the database (2.29) ----------

/** The record's name: made by the page, long and random, so two computers never make the same one. */
export const TASLAK_KIMLIGI = /^t[0-9a-f]{32}$/;
/** The paper with its last versions, as the page sends it. Far above a long petition; a record stays well inside a document. */
export const TASLAK_AZAMI = 400_000;
const DOSYA_NO_SEKLI = /^[\p{L}\p{N}-]{1,20}$/u;

/** null when the record is a draft of a case; else why not: `istek_bozuk` or `taslak_buyuk`. */
export function taslakKusuru(v) {
  if (!v || typeof v.sahip !== "string" || !v.sahip.includes("@") || typeof v.dosyaNo !== "string" || !DOSYA_NO_SEKLI.test(v.dosyaNo)) return "istek_bozuk";
  if (typeof v.ad !== "string" || v.ad.length > 200 || typeof v.guncel !== "string" || typeof v.arsiv !== "boolean" || typeof v.kayit !== "string") return "istek_bozuk";
  if (Buffer.byteLength(v.kayit, "utf8") > TASLAK_AZAMI) return "taslak_buyuk";
  try {
    const k = JSON.parse(v.kayit);
    return k && typeof k.taslak === "object" && k.taslak && Array.isArray(k.taslak.paragraflar) ? null : "istek_bozuk";
  } catch {
    return "istek_bozuk";
  }
}
