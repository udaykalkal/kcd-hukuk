import { takvimBaglamasi, takvimRolu } from "../alan/takvim/sorguBaglama";
import type { Deger } from "../cekirdek/kayit";
import { baslikNorm, hucreBos } from "../cekirdek/metin";
import { fotoOkunabilir } from "../alan/kisi/foto";
import type { HataKodu } from "../cekirdek/hata";
import type { Red } from "../cekirdek/yanit";
import { BAGLANTI_SEKME, BAGLANTI_SEKME_AD as AD, TABLO_ROLLERI } from "../sema/baglanti";
import { baslikEsleGevsek, type AlanBaslik } from "../sema/baslik";
import type { Sutun } from "../sema/tip";

/** One tab as the reader gets it: cells by row, the heading row first. Keyed by the tab's title. */
export type Sekmeler = Record<string, readonly (readonly Deger[])[]>;

export interface Buro {
  kod: string;
  ad: string;
  renk: string;
  ana: boolean;
  /** Switched off: its records stay, it is not offered any more. */
  kapali: boolean;
  /** A büro other than the main one whose own folders the program may write. */
  klasorYazma: boolean;
}
export interface TabloBaglama {
  id: string;
  ad: string;
  yil: number | null;
}
export interface SekmeBaglama {
  sheetId: number;
  ad: string;
  /** The tab kind word, folded and with spaces as `_` (`ICRA`, `MASRAF_DEFTERI`). */
  tur: string;
  baslikSatiri: number;
  veriBaslangici: number;
  muvekkil: string[];
}
export interface Klasor {
  rol: string;
  buro: string;
  id: string;
  ad: string;
  yazma: boolean;
}
export interface EkipUyesi {
  kisa: string;
  gelir: string;
  ad: string;
  rol: string;
  buro: string;
  eposta: string;
  aktif: boolean;
  /** `<tuz>$<ozet>`, or null when none or malformed ("PIN yok"). */
  pin: string | null;
  /** The person's own photo (a small picture data URL), or an empty text. An older file has no such column. */
  foto: string;
}
export interface Etkin {
  kurulum: string;
  uygulama: string;
  oldu: string;
  kim: string;
  gorulme: string;
}

export interface Baglanti {
  sema: 1;
  anaBuro: string;
  burolar: Buro[];
  /** Keyed by the canonical role: dosya, durusma, muvekkil, gelir, uygulama, masraf:<yyyy>. */
  tablolar: Record<string, TabloBaglama>;
  sekmeler: Record<string, SekmeBaglama[]>;
  klasorler: Klasor[];
  takvimler: Record<string, { durusma?: string; gorev?: string }>;
  /** Folder and calendar ids the program must never write (another büro, or YAZMA YOK). */
  saltOkunur: string[];
  numaralar: Record<string, number>;
  ayarlar: Record<string, unknown>;
  ekip: EkipUyesi[];
  eposta: Record<string, string>;
  etkin: Etkin | null;
}

/** An inbox item. It names a place and never a cell value (the tabs hold people's names and addresses). */
export type BaglantiSorunu =
  | { tur: "baslik_yinelenen"; sekme: string; basliklar: string[] }
  | { tur: "yinelenen_kayit"; sekme: string; anahtar: string }
  | { tur: "sekme_no"; ad: string; rol: string }
  | { tur: "rol_taninmiyor_sekme"; rol: string }
  | { tur: "numara_gecersiz"; tur_: string }
  | { tur: "kisa_ad_yok"; satir: number }
  | { tur: "buro_bilinmiyor"; sekme: string }
  | { tur: "taninmayan_ayar"; anahtar: string }
  | { tur: "ayar_json_degil"; anahtar: string }
  | { tur: "etkin_baska_kopya" };

export type BaglantiSonuc = { ok: true; deger: Baglanti; sorunlar: BaglantiSorunu[] } | { ok: false; hatalar: Red[] };

const red = (kod: HataKodu, p?: Record<string, string>): Red => (p ? { kod, p } : { kod });

const DOSYA_ID = /^[A-Za-z0-9_-]{10,}$/;
const ZORUNLU = ["dosya", "durusma", "muvekkil", "gelir", "uygulama"] as const;
const BILINEN_AYAR = [/^vekalet\../, /^modelYildizlari\../, /^(driveYerleri|ofisTalimati|uslupOrnekleri|sabahOzeti|sureHatirlatma|masrafCanliYaz|denemeKayitlariGoster|eslesmeReddedilen|birlesmeyenCiftler|sablonGizli|ofisOnay|ofisOnayGecmis|hukukiSatirOnayi|tarifeGunuOnayi|temizBaslangic|asamaGorevleri)$/, /^(sureKuralOnayi|buroProfili|takvimBuro)\./];

function alanlar(s: readonly Sutun[]): AlanBaslik[] {
  return s.map((x) => ({ alan: x.alan, basliklar: [x.baslik], takma: x.takma }));
}

const temiz = (h: Deger | undefined): string => {
  const s = h === null || h === undefined ? "" : String(h).normalize("NFC").trim();
  return hucreBos(s) ? "" : s;
};

type Satir = Record<string, string>;

/** A tab's data rows by heading, first column of a repeated heading wins. Blank rows are skipped. */
function oku(sekmeler: Sekmeler, baslik: string, sutunlar: readonly Sutun[], sorunlar: BaglantiSorunu[]): Satir[] {
  const anahtar = baslikNorm(baslik);
  const ad = Object.keys(sekmeler).find((k) => baslikNorm(k) === anahtar);
  const grid = ad ? sekmeler[ad] : undefined;
  if (!grid || !grid[0]) return [];
  const es = baslikEsleGevsek(grid[0].map((h) => String(h ?? "")), alanlar(sutunlar));
  if (es.yinelenen.length) sorunlar.push({ tur: "baslik_yinelenen", sekme: baslik, basliklar: es.yinelenen });
  const cikti: Satir[] = [];
  for (const r of grid.slice(1)) {
    const s: Satir = {};
    let dolu = false;
    for (const e of es.eslesen) {
      const v = temiz(r[e.sutun]);
      s[e.alan] = v;
      if (v) dolu = true;
    }
    if (dolu) cikti.push(s);
  }
  return cikti;
}

function tamsayi(v: string): number | null {
  return /^\d+$/.test(v.trim()) ? Number(v.trim()) : null;
}

const evet = (v: string) => baslikNorm(v).startsWith("E");

/** `rolAnahtari("Duruşma")` → `durusma`; `masraf:<year>` stays; anything else is unknown (null). */
export function rolAnahtari(rol: string): string | null {
  const n = baslikNorm(rol);
  const m = /^MASRAF (\d{4})$/.exec(n);
  if (m) return `masraf:${m[1]}`;
  return TABLO_ROLLERI[n] ?? null;
}

/**
 * Pure: the connection file's tabs → everything the session binds. Any error
 * means no file is bound from this description; the answer carries every error, not the first. Integrity findings
 * that do not stop binding come back as `sorunlar`.
 */
export function baglantiCoz(sekmeler: Sekmeler, kurulumNo = ""): BaglantiSonuc {
  const hatalar: Red[] = [];
  const sorunlar: BaglantiSorunu[] = [];

  const surum = oku(sekmeler, AD.surum, BAGLANTI_SEKME.surum, sorunlar)[0];
  if (!surum || tamsayi(surum.sema ?? "") !== 1) hatalar.push(red("baglanti_sema"));

  const burolar: Buro[] = [];
  for (const r of oku(sekmeler, AD.buro, BAGLANTI_SEKME.buro, sorunlar)) {
    const kod = r.kod ?? "";
    if (!kod) continue;
    if (burolar.some((b) => baslikNorm(b.kod) === baslikNorm(kod))) {
      hatalar.push(red("baglanti_cift_anahtar", { ad: kod }));
      continue;
    }
    burolar.push({ kod, ad: r.ad || kod, renk: r.renk ?? "", ana: evet(r.ana ?? ""), kapali: evet(r.kapali ?? ""), klasorYazma: baslikNorm(r.klasorYazma ?? "") === "VAR" });
  }
  if (burolar.length === 0) hatalar.push(red("baglanti_buro_yok"));
  const ana = burolar.find((b) => b.ana) ?? burolar[0];
  if (ana) for (const b of burolar) b.ana = b === ana;
  // the main büro is never switched off
  if (ana) ana.kapali = false;

  const tablolar: Record<string, TabloBaglama> = {};
  for (const r of oku(sekmeler, AD.tablo, BAGLANTI_SEKME.tablo, sorunlar)) {
    const rol = rolAnahtari(r.rol ?? "");
    if (!rol) {
      hatalar.push(red("baglanti_rol_taninmiyor", { rol: r.rol ?? "" }));
      continue;
    }
    if (!DOSYA_ID.test(r.dosya ?? "")) hatalar.push(red("baglanti_dosya_id", { rol: r.rol ?? "" }));
    if ((r.locale ?? "") !== "tr_TR") hatalar.push(red("baglanti_locale", { rol: r.rol ?? "" }));
    if (tablolar[rol]) {
      hatalar.push(red(rol === "dosya" ? "baglanti_cift_rol" : "baglanti_cift_anahtar", { rol: r.rol ?? "", ad: r.rol ?? "" }));
      continue;
    }
    const yilRol = /^masraf:(\d{4})$/.exec(rol);
    tablolar[rol] = { id: r.dosya ?? "", ad: r.ad ?? "", yil: yilRol ? Number(yilRol[1]) : (tamsayi(r.yil ?? "") ?? null) };
  }
  for (const rol of ZORUNLU) if (!tablolar[rol]) hatalar.push(red("baglanti_rol_yok", { rol }));
  if (!Object.keys(tablolar).some((k) => k.startsWith("masraf:"))) hatalar.push(red("baglanti_rol_yok", { rol: "masraf" }));

  const sekmeAyrinti: Record<string, SekmeBaglama[]> = {};
  for (const r of oku(sekmeler, AD.sekme, BAGLANTI_SEKME.sekme, sorunlar)) {
    const rol = rolAnahtari(r.rol ?? "");
    if (!rol || !tablolar[rol]) {
      sorunlar.push({ tur: "rol_taninmiyor_sekme", rol: r.rol ?? "" });
      continue;
    }
    const id = tamsayi(r.sheet ?? "");
    if (id === null) {
      sorunlar.push({ tur: "sekme_no", ad: r.ad ?? "", rol: r.rol ?? "" });
      continue;
    }
    const liste = (sekmeAyrinti[rol] ??= []);
    if (liste.some((x) => x.sheetId === id)) {
      sorunlar.push({ tur: "yinelenen_kayit", sekme: AD.sekme, anahtar: String(id) });
      continue;
    }
    liste.push({
      sheetId: id,
      ad: r.ad ?? "",
      tur: baslikNorm(r.tur ?? "").replace(/ /g, "_"),
      baslikSatiri: tamsayi(r.baslikSatiri ?? "") ?? 1,
      veriBaslangici: tamsayi(r.veri ?? "") ?? (tamsayi(r.baslikSatiri ?? "") ?? 1) + 1,
      muvekkil: (r.muvekkil ?? "").split(/[\s;,]+/).filter(Boolean),
    });
  }

  const anaKod = ana?.kod ?? "";
  const buroVar = (b: string) => burolar.some((x) => baslikNorm(x.kod) === baslikNorm(b));
  const anaMi = (b: string) => baslikNorm(b) === baslikNorm(anaKod);
  const klasorYazanBuro = (b: string) => anaMi(b) || burolar.some((x) => x.klasorYazma && baslikNorm(x.kod) === baslikNorm(b));
  const saltOkunur = new Set<string>();

  const klasorler: Klasor[] = [];
  for (const r of oku(sekmeler, AD.klasor, BAGLANTI_SEKME.klasor, sorunlar)) {
    if (!r.klasor) continue;
    if (!buroVar(r.buro ?? "")) sorunlar.push({ tur: "buro_bilinmiyor", sekme: AD.klasor });
    // the main büro's folders unless the row says no; another büro's only when its büro row allows it and the folder row says VAR
    const yazma = anaMi(r.buro ?? "") ? !baslikNorm(r.yazma ?? "").startsWith("Y") : klasorYazanBuro(r.buro ?? "") && baslikNorm(r.yazma ?? "") === "VAR";
    if (!yazma) saltOkunur.add(r.klasor);
    klasorler.push({ rol: r.rol ?? "", buro: r.buro ?? "", id: r.klasor, ad: r.ad ?? "", yazma });
  }

  const takvimSatirlari = oku(sekmeler, AD.takvim, BAGLANTI_SEKME.takvim, sorunlar).filter((r) => r.takvim);
  for (const r of takvimSatirlari) if (!buroVar(r.buro ?? "")) sorunlar.push({ tur: "buro_bilinmiyor", sekme: AD.takvim });
  // a calendar is written only when its row says VAR
  const baglanan = takvimBaglamasi(takvimSatirlari.map((r) => ({ buro: r.buro ?? "", rol: takvimRolu(r.rol ?? ""), takvim: r.takvim ?? "", yazma: baslikNorm(r.yazma ?? "") === "VAR" })));
  const takvimler: Baglanti["takvimler"] = baglanan.takvimler;
  for (const id of baglanan.saltOkunur) saltOkunur.add(id);

  const numaralar: Record<string, number> = {};
  for (const r of oku(sekmeler, AD.numara, BAGLANTI_SEKME.numara, sorunlar)) {
    const t = (r.tur ?? "").toUpperCase();
    const n = tamsayi(r.tavan ?? "");
    if (!t || n === null) sorunlar.push({ tur: "numara_gecersiz", tur_: t });
    else numaralar[t] = n;
  }

  const ayarlar: Record<string, unknown> = {};
  for (const r of oku(sekmeler, AD.ayar, BAGLANTI_SEKME.ayar, sorunlar)) {
    const k = r.anahtar ?? "";
    if (!k) continue;
    if (Object.keys(ayarlar).some((x) => baslikNorm(x) === baslikNorm(k))) {
      sorunlar.push({ tur: "yinelenen_kayit", sekme: AD.ayar, anahtar: k });
      continue;
    }
    if (!BILINEN_AYAR.some((p) => p.test(k))) sorunlar.push({ tur: "taninmayan_ayar", anahtar: k });
    const ham = r.deger ?? "";
    try {
      ayarlar[k] = ham === "" ? "" : (JSON.parse(ham) as unknown);
    } catch {
      ayarlar[k] = ham;
      if (/^[{[]/.test(ham)) sorunlar.push({ tur: "ayar_json_degil", anahtar: k });
    }
  }

  const ekip: EkipUyesi[] = [];
  oku(sekmeler, AD.ekip, BAGLANTI_SEKME.ekip, sorunlar).forEach((r, i) => {
    const kisa = r.kisa ?? "";
    if (!kisa) {
      sorunlar.push({ tur: "kisa_ad_yok", satir: i + 2 });
      return;
    }
    if (ekip.some((e) => baslikNorm(e.kisa) === baslikNorm(kisa))) {
      hatalar.push(red("baglanti_cift_anahtar", { ad: kisa }));
      return;
    }
    const pin = /^[^$]+\$[^$]+$/.test(r.pin ?? "") ? (r.pin ?? "") : null;
    ekip.push({ kisa, gelir: r.gelir ?? "", ad: r.ad || kisa, rol: r.rol ?? "", buro: r.buro ?? "", eposta: r.eposta ?? "", aktif: !baslikNorm(r.aktif ?? "").startsWith("H"), pin, foto: fotoOkunabilir(r.foto ?? "") ? (r.foto ?? "") : "" });
  });

  const eposta: Record<string, string> = {};
  for (const r of oku(sekmeler, AD.eposta, BAGLANTI_SEKME.eposta, sorunlar)) {
    const k = r.anahtar ?? "";
    if (!k) continue;
    eposta[k] = r.deger ?? "";
    if (baslikNorm(k) !== baslikNorm("ofis gmail adresi")) sorunlar.push({ tur: "taninmayan_ayar", anahtar: k });
  }

  const e = oku(sekmeler, AD.etkin, BAGLANTI_SEKME.etkin, sorunlar)[0];
  const etkin: Etkin | null = e ? { kurulum: e.kurulum ?? "", uygulama: e.uygulama ?? "", oldu: e.oldu ?? "", kim: e.kim ?? "", gorulme: e.gorulme ?? "" } : null;
  if (etkin?.kurulum && kurulumNo && etkin.kurulum !== kurulumNo) sorunlar.push({ tur: "etkin_baska_kopya" });

  if (hatalar.length) return { ok: false, hatalar };
  return {
    ok: true,
    sorunlar,
    deger: { sema: 1, anaBuro: anaKod, burolar, tablolar, sekmeler: sekmeAyrinti, klasorler, takvimler, saltOkunur: [...saltOkunur], numaralar, ayarlar, ekip, eposta, etkin },
  };
}
