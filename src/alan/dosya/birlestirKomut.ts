import { kayitAnahtari } from "../../cekirdek/kayit";
import { BIRLESTIRILDI, birlestirildiMi, pasifMi } from "../../sema/durumlar";
import type { Adim, Hucre } from "../../veri/plan";
import { baglantilar, damgala, dosyaBul, DOSYA_TURLERI, kapaliMi, metin, refOf, sayilar, yazAdimi, type Baglam, type Tablo } from "./depo";
import { BIRLESTIRME_PARCASI, baglantiDegistir, referansBul } from "./referans";
import { reddet, trTarih, type KomutSonuc } from "../ortak";

export interface DosyaBirlestirGirdi {
  komutId: string;
  /** The dosya that stays. */
  kalan: string;
  /** The dosya that goes into it: kept in its sheet, marked "Birleştirildi". */
  giden: string;
}

const notEkle = (var_: string, satir: string): string => (var_ ? `${var_}\n${satir}` : satir);
const musteriler = (k: Parameters<typeof baglantilar>[0]): string => baglantilar(k, "muvekkilNo").map(kayitAnahtari).sort().join("+");

/**
 * "Dosyayı birleştir": two dosyalar of the same kind and the same client(s) become one. Every row that names `giden` (hearings, notes,
 * tahsilat, anlaşma, masraf, linked dosyalar…) now names `kalan`. `giden` is never removed: its DURUM becomes Birleştirildi and its NOT says
 * where it went; its Drive folder link is written into the NOT of `kalan` (folders are not moved). The client's counts are written again
 * without it. Fields of the two dosyalar are not mixed: `kalan` keeps its own.
 *
 * At most `BIRLESTIRME_PARCASI` rows move per command; the command that finds no more than that left marks `giden` too, so a run of
 * commands ends by itself and a stop half way leaves two working dosyalar, never a dangling link. The masraf ledger of the live file is
 * not written by the program: lines of `giden` there stop the merge until they are moved by hand.
 */
export function dosyalariBirlestir(ctx: Baglam, g: DosyaBirlestirGirdi): KomutSonuc {
  const d = ctx.depo;
  const kalan = dosyaBul(d, g.kalan);
  const giden = dosyaBul(d, g.giden);
  if (!kalan || !giden) return reddet("kayit_yok");
  if (kayitAnahtari(kalan.kayit.kayitNo) === kayitAnahtari(giden.kayit.kayitNo)) return reddet("ayni_kayit");
  for (const x of [giden, kalan]) if (birlestirildiMi(metin(x.kayit, "durum"))) return reddet("zaten_birlestirildi", undefined, { kayitNo: x.kayit.kayitNo });
  if (pasifMi(metin(kalan.kayit, "durum"))) return reddet("pasif_kayit", ["kalan"], { kayitNo: kalan.kayit.kayitNo });
  if (kalan.tur !== giden.tur) return reddet("dosya_turu_farkli", undefined, { kalan: kalan.kayit.kayitNo, giden: giden.kayit.kayitNo });
  if (musteriler(kalan.kayit) !== musteriler(giden.kayit)) return reddet("dosya_muvekkili_farkli", undefined, { kalan: kalan.kayit.kayitNo, giden: giden.kayit.kayitNo });
  if (kapaliMi(kalan.kayit) && !kapaliMi(giden.kayit)) return reddet("dosya_kapali_kalan", undefined, { kalan: kalan.kayit.kayitNo, giden: giden.kayit.kayitNo });
  if (giden.tablo.eksik.has("not") || giden.tablo.eksik.has("durum")) return reddet("sutun_yok", undefined, { sutun: giden.tablo.eksik.has("not") ? "not" : "durum" });

  const kalanNo = kayitAnahtari(kalan.kayit.kayitNo);
  const defterde = (s: { dosya: string; sekmeId: number }): boolean => d.masraf !== undefined && !d.masraf.yazilabilir && s.dosya === d.masraf.defter.dosya && s.sekmeId === d.masraf.defter.sekmeId;
  const satirlar = new Map<string, { dosya: string; sekmeId: number; kayitNo: string; sekme: string; hucreler: Hucre[] }>();
  const kalanHucreleri: Hucre[] = [];
  let defterSatiri = 0;
  for (const r of referansBul(d.referanslar, giden.kayit.kayitNo)) {
    const kendisi = kayitAnahtari(r.kayitNo) === kalanNo;
    const sonra = baglantiDegistir(r.ham, kalan.kayit.kayitNo, giden.kayit.kayitNo, kendisi);
    if (sonra === r.ham) continue;
    const h: Hucre = { alan: r.alan, once: r.ham, sonra };
    if (kendisi) {
      kalanHucreleri.push(h);
      continue;
    }
    if (defterde(r)) {
      defterSatiri++;
      continue;
    }
    const anahtar = `${r.dosya}|${r.sekmeId}|${kayitAnahtari(r.kayitNo)}`;
    const s = satirlar.get(anahtar) ?? { dosya: r.dosya, sekmeId: r.sekmeId, kayitNo: r.kayitNo, sekme: r.sekme, hucreler: [] };
    if (!s.hucreler.some((x) => x.alan === h.alan)) s.hucreler.push(h);
    satirlar.set(anahtar, s);
  }
  if (defterSatiri > 0) return reddet("dosya_masraf_defterinde", undefined, { n: String(defterSatiri), giden: giden.kayit.kayitNo, kalan: kalan.kayit.kayitNo });

  const sirali = [...satirlar.values()].sort((a, b) => `${a.sekme}/${a.kayitNo}`.localeCompare(`${b.sekme}/${b.kayitNo}`));
  const bu = sirali.slice(0, BIRLESTIRME_PARCASI);
  const son = sirali.length <= BIRLESTIRME_PARCASI;
  const adimlar: Adim[] = bu.map((s) => ({ tur: "yaz", ref: { dosya: s.dosya, sekmeId: s.sekmeId, kayitNo: s.kayitNo as never }, hucreler: s.hucreler }));

  if (son) {
    const tarih = trTarih(ctx.bugun);
    const klasor = metin(giden.kayit, "drive");
    const kalanYeni: Record<string, string> = {};
    for (const h of kalanHucreleri) kalanYeni[h.alan] = h.sonra as string;
    if (klasor !== "" && !giden.tablo.eksik.has("drive") && !kalan.tablo.eksik.has("not")) {
      kalanYeni.not = notEkle(metin(kalan.kayit, "not"), `Birleştirilen dosyanın klasörü: ${klasor} (${giden.kayit.kayitNo}, ${tarih})`);
    }
    const kalanYaz = yazAdimi(kalan.tablo, kalan.kayit, kalanYeni);
    if (kalanYaz) adimlar.push(kalanYaz);
    const gidenYaz = yazAdimi(giden.tablo, giden.kayit, { durum: BIRLESTIRILDI, not: notEkle(metin(giden.kayit, "not"), `→ ${kalan.kayit.kayitNo} ile birleştirildi (${tarih}, ${ctx.kim})`) });
    if (gidenYaz) adimlar.push(gidenYaz);
    // the clients' counts, written again without the going dosya
    const haric = new Set([kayitAnahtari(giden.kayit.kayitNo)]);
    for (const m of d.muvekkil.kayitlar.filter((k) => baglantilar(kalan.kayit, "muvekkilNo").some((x) => kayitAnahtari(x) === kayitAnahtari(k.kayitNo)))) {
      const say = sayilar(d, m.kayitNo, haric);
      const y = yazAdimi(d.muvekkil, m, { derdest: String(say.derdest), toplam: String(say.toplam) });
      if (y) adimlar.push(y);
    }
  }

  const durusma = d.durusma;
  const kirli = durusma ? bu.filter((x) => x.dosya === durusma.dosya && x.sekmeId === durusma.sekmeId).map((x) => refOf(durusma, x.kayitNo)) : [];
  const tablolar: Tablo[] = [d.muvekkil, ...DOSYA_TURLERI.map((t) => d.dosyalar[t]), ...(durusma ? [durusma] : []), ...d.digerTablolar, ...Object.values(d.gelirTablolari), ...(d.masraf ? [d.masraf.defter] : [])].filter((t): t is Tablo => t !== undefined);
  return {
    durum: "plan",
    plan: { komutId: g.komutId, ad: "Dosyalar birleştirildi", kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, tablolar, ctx), kirli },
    uyarilar: [],
    etkinlik: son ? `Dosyalar birleştirildi · ${giden.kayit.kayitNo} → ${kalan.kayit.kayitNo}` : `Dosya birleştirme sürüyor · ${giden.kayit.kayitNo} → ${kalan.kayit.kayitNo} (${bu.length} satır)`,
  };
}

