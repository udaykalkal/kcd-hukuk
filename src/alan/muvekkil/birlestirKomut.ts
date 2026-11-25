import { kayitAnahtari } from "../../cekirdek/kayit";
import { BIRLESTIRILDI, birlestirildiMi, pasifMi } from "../../sema/durumlar";
import type { Adim, Hucre } from "../../veri/plan";
import { TUR } from "../../sema/tur";
import { baglantilar, damgala, DOSYA_TURLERI, muvekkilBul, metin, refOf, sayilar, yazAdimi, type Baglam, type Tablo } from "../dosya/depo";
import { referansBul } from "../dosya/referans";
import { katla, reddet, trTarih, type KomutSonuc } from "../ortak";
import { BIRLESTIRME_ALANLARI } from "./sorgular";

/** Rows rewritten by one command. A merge of more rows is run as several commands (`servis/birlestirKos.ts`), one undo for the run. */
export const BIRLESTIRME_PARCASI = 20;

export interface MuvekkilBirlestirGirdi {
  komutId: string;
  /** The record that stays. */
  kalan: string;
  /** The record that goes into it: kept in the sheet, marked "Birleştirildi". */
  giden: string;
  /** Fields where both are filled and differ and the lawyer chose the value of `giden`. */
  alanlar?: readonly string[];
  /** The two belong to different büros and the lawyer said yes. */
  onay?: boolean;
}

/** The link cell with the going client replaced by the one that stays (or taken out of the staying client's own list). */
function yeniListe(ham: string, kalan: string, giden: string, kendisi: boolean): string {
  const gorulen = new Set<string>();
  const cikti: string[] = [];
  for (const t of ham.split(/[\s;,]+/).filter(Boolean)) {
    const a = kayitAnahtari(t) === kayitAnahtari(giden) ? (kendisi ? "" : kalan) : t;
    if (!a || gorulen.has(kayitAnahtari(a))) continue;
    gorulen.add(kayitAnahtari(a));
    cikti.push(a);
  }
  return cikti.join("; ");
}

const adlar = (s: string): string[] => s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean);
const burolar = (s: string): string[] => s.split("+").map((x) => katla(x)).filter(Boolean).sort();
const notEkle = (var_: string, satir: string): string => (var_ ? `${var_}\n${satir}` : satir);

/**
 * "Müvekkil birleştir": every row that names `giden` (dosyalar in all four tabs, tahsilat, anlaşma, masraf, yazışma, notes, the
 * "farklı kişiler" of other clients) now names `kalan`, with its name label. Empty fields of `kalan` are filled from `giden`; where both
 * are filled and differ `kalan` keeps its own unless the field is in `alanlar`, and the other value is written into the NOT cell, so
 * nothing typed is lost. `giden` is never removed: its DURUM becomes Birleştirildi and its NOT says where it went. Drive folders are
 * not moved: the link of the other one goes into the NOT line.
 *
 * At most `BIRLESTIRME_PARCASI` rows move per command. The command that finds no more than that left does the rest too (the two
 * records), so a run of commands ends by itself and a stop half way leaves two working clients, never a dangling link.
 */
export function muvekkilleriBirlestir(ctx: Baglam, g: MuvekkilBirlestirGirdi): KomutSonuc {
  const d = ctx.depo;
  const kalan = muvekkilBul(d, g.kalan);
  const giden = muvekkilBul(d, g.giden);
  if (!kalan || !giden) return reddet("kayit_yok");
  if (kayitAnahtari(kalan.kayitNo) === kayitAnahtari(giden.kayitNo)) return reddet("ayni_kayit");
  if (birlestirildiMi(metin(giden, "durum"))) return reddet("zaten_birlestirildi", undefined, { kayitNo: giden.kayitNo });
  if (birlestirildiMi(metin(kalan, "durum"))) return reddet("zaten_birlestirildi", undefined, { kayitNo: kalan.kayitNo });
  if (pasifMi(metin(kalan, "durum"))) return reddet("pasif_kayit", ["kalan"], { kayitNo: kalan.kayitNo });
  if (burolar(metin(kalan, "buro")).join("+") !== burolar(metin(giden, "buro")).join("+") && !g.onay) return reddet("buro_farkli", ["onay"], { kalan: kalan.kayitNo, giden: giden.kayitNo });
  if (d.eskiMasraf.has(kayitAnahtari(giden.kayitNo))) return reddet("eski_masraf_sekmesi");
  for (const a of g.alanlar ?? []) {
    const t = BIRLESTIRME_ALANLARI.find((x) => x.alan === a);
    if (!t || !t.alinabilir) return reddet("birlestirme_alani_yok", ["alanlar"], { alan: a });
  }

  // the NOT cell carries the trace of the merge and what would otherwise be lost: without its column the merge does not start
  if (d.muvekkil.eksik.has("not") || d.muvekkil.eksik.has("durum")) return reddet("sutun_yok", undefined, { sutun: d.muvekkil.eksik.has("not") ? "not" : "durum" });

  // every row that names the going client, one step per row, in a fixed order
  const kalanNo = kayitAnahtari(kalan.kayitNo);
  const gidenAdlari = [metin(giden, "ad"), ...adlar(metin(giden, "digerAdlar"))].map(katla);
  const satirlar = new Map<string, { dosya: string; sekmeId: number; kayitNo: string; sekme: string; hucreler: Hucre[] }>();
  const kalanHucreleri: Hucre[] = [];
  for (const r of referansBul(d.referanslar, giden.kayitNo)) {
    const kendisi = kayitAnahtari(r.kayitNo) === kalanNo;
    const sonra = yeniListe(r.ham, kalan.kayitNo, giden.kayitNo, kendisi);
    const hucreler: Hucre[] = [];
    if (sonra !== r.ham) hucreler.push({ alan: r.alan, once: r.ham, sonra });
    // the row's own name label follows: a row of this client alone always, a row of several only when it carries the going name
    if (r.etiket !== null && !kendisi && (r.numaralar.length === 1 || gidenAdlari.includes(katla(r.etiket))) && r.etiket !== metin(kalan, "ad")) hucreler.push({ alan: "muvekkil", once: r.etiket, sonra: metin(kalan, "ad") });
    if (kendisi) {
      kalanHucreleri.push(...hucreler);
      continue;
    }
    const anahtar = `${r.dosya}|${r.sekmeId}|${kayitAnahtari(r.kayitNo)}`;
    const s = satirlar.get(anahtar) ?? { dosya: r.dosya, sekmeId: r.sekmeId, kayitNo: r.kayitNo, sekme: r.sekme, hucreler: [] };
    for (const h of hucreler) if (!s.hucreler.some((x) => x.alan === h.alan)) s.hucreler.push(h);
    satirlar.set(anahtar, s);
  }
  // the going name written as a party on the open and future hearings of its dosyalar follows to the staying name (the archive tabs stay as typed)
  const durusmaTablosu = d.durusma;
  const hucre = (a: string, ad: string): Hucre | null => (gidenAdlari.includes(katla(ad)) && ad !== metin(kalan, "ad") ? { alan: a, once: ad, sonra: metin(kalan, "ad") } : null);
  const durusmaNolari = new Set<string>();
  if (durusmaTablosu) {
    const gidenDosyalari = new Set(DOSYA_TURLERI.flatMap((t) => d.dosyalar[t].kayitlar).filter((k) => baglantilar(k, "muvekkilNo").some((x) => kayitAnahtari(x) === kayitAnahtari(giden.kayitNo))).map((k) => kayitAnahtari(k.kayitNo)));
    for (const h of durusmaTablosu.kayitlar) {
      const tarih = String(h.alanlar.tarih?.deger ?? "");
      if (!gidenDosyalari.has(kayitAnahtari(metin(h, "dosya"))) || (/^\d{4}-\d{2}-\d{2}$/.test(tarih) && tarih < ctx.bugun)) continue;
      const hucreler = [hucre("davaci", metin(h, "davaci")), hucre("davali", metin(h, "davali"))].filter((x): x is Hucre => x !== null);
      if (hucreler.length === 0) continue;
      satirlar.set(`${durusmaTablosu.dosya}|${durusmaTablosu.sekmeId}|${kayitAnahtari(h.kayitNo)}`, { dosya: durusmaTablosu.dosya, sekmeId: durusmaTablosu.sekmeId, kayitNo: h.kayitNo, sekme: TUR.durusma, hucreler });
      durusmaNolari.add(kayitAnahtari(h.kayitNo));
    }
  }
  const tumu = [...satirlar.values()].filter((s) => s.hucreler.length > 0).sort((a, b) => `${a.sekme}/${a.kayitNo}`.localeCompare(`${b.sekme}/${b.kayitNo}`));
  // the live masraf ledger is not written by the program (Y-30): its rows stay as they are and are read under the surviving record
  // (`alan/muvekkil/gecerli.ts`), so the merge does not stop for them; the summary says how many stay
  const defterde = (s: { dosya: string; sekmeId: number }): boolean => d.masraf !== undefined && !d.masraf.yazilabilir && s.dosya === d.masraf.defter.dosya && s.sekmeId === d.masraf.defter.sekmeId;
  const sirali = tumu.filter((s) => !defterde(s));
  const yerindeKalan = tumu.length - sirali.length;

  const bu = sirali.slice(0, BIRLESTIRME_PARCASI);
  const son = sirali.length <= BIRLESTIRME_PARCASI;
  const adimlar: Adim[] = bu.map((s) => ({ tur: "yaz", ref: { dosya: s.dosya, sekmeId: s.sekmeId, kayitNo: s.kayitNo as never }, hucreler: s.hucreler }));

  if (son) {
    const tarih = trTarih(ctx.bugun);
    const secilen = new Set(g.alanlar ?? []);
    const kalanYeni: Record<string, string> = {};
    const notParcalari: string[] = [];
    for (const f of BIRLESTIRME_ALANLARI) {
      const o = metin(giden, f.alan);
      const k = metin(kalan, f.alan);
      if (o === "") continue;
      if (k === "") kalanYeni[f.alan] = o;
      else if (katla(o) === katla(k)) continue;
      else if (secilen.has(f.alan)) {
        kalanYeni[f.alan] = o;
        notParcalari.push(`önceki ${f.ad.toLocaleLowerCase("tr")}: ${k}`);
      } else notParcalari.push(`${f.ad}: ${o}`);
    }
    // the going names stay findable under the staying one (in the NOT line when the tab has no column for other names)
    const diger = adlar(metin(kalan, "digerAdlar"));
    const eklenecek = [metin(giden, "ad"), ...adlar(metin(giden, "digerAdlar"))].filter((x) => x !== "" && ![metin(kalan, "ad"), ...diger].some((y) => katla(y) === katla(x)));
    if (eklenecek.length > 0 && d.muvekkil.eksik.has("digerAdlar")) notParcalari.push(`diğer adlar: ${eklenecek.join("; ")}`);
    else if (eklenecek.length > 0) kalanYeni.digerAdlar = [...diger, ...eklenecek].join("; ");
    if (metin(giden, "not") !== "") notParcalari.push(`not: ${metin(giden, "not").replace(/\s*\n\s*/g, " / ")}`);
    if (notParcalari.length > 0) kalanYeni.not = notEkle(metin(kalan, "not"), `Birleştirilen kayıttan: ${notParcalari.join("; ")} (${giden.kayitNo}, ${tarih})`);
    const say = sayilar(d, [kalan.kayitNo, giden.kayitNo]);
    kalanYeni.derdest = String(say.derdest);
    kalanYeni.toplam = String(say.toplam);
    for (const h of kalanHucreleri) kalanYeni[h.alan] = h.sonra as string;
    const kalanYaz = yazAdimi(d.muvekkil, kalan, kalanYeni);
    if (kalanYaz) adimlar.push(kalanYaz);
    const gidenYaz = yazAdimi(d.muvekkil, giden, { durum: BIRLESTIRILDI, not: notEkle(metin(giden, "not"), `→ ${kalan.kayitNo} ile birleştirildi (${tarih}, ${ctx.kim})`), derdest: "0", toplam: "0" });
    if (gidenYaz) adimlar.push(gidenYaz);
  }

  const yerinde = son && yerindeKalan > 0 ? `Masraf defterindeki ${yerindeKalan} satır yerinde kalır; program onları ${kalan.kayitNo} altında sayar.` : "";
  // hearings rewritten in this part: the calendar mirror of each is brought in step
  const kirli = durusmaTablosu ? bu.filter((x) => x.dosya === durusmaTablosu.dosya && x.sekmeId === durusmaTablosu.sekmeId && durusmaNolari.has(kayitAnahtari(x.kayitNo))).map((x) => refOf(durusmaTablosu, x.kayitNo)) : [];
  const tablolar: Tablo[] = [d.muvekkil, ...Object.values(d.dosyalar), ...(durusmaTablosu ? [durusmaTablosu] : []), ...d.digerTablolar, ...Object.values(d.gelirTablolari), ...(d.masraf ? [d.masraf.defter] : [])].filter((t): t is Tablo => t !== undefined);
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Müvekkiller birleştirildi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli },
    uyarilar: yerinde ? [{ kod: "masraf_yerinde_kalir", p: { n: String(yerindeKalan), kayitNo: kalan.kayitNo } }] : [],
    etkinlik: son ? `Müvekkiller birleştirildi · ${giden.kayitNo} → ${kalan.kayitNo}${yerinde ? ` — ${yerinde}` : ""}` : `Müvekkil birleştirme sürüyor · ${giden.kayitNo} → ${kalan.kayitNo} (${bu.length} satır)`,
  };
}
