import { hataMetni, type HataKodu } from "../../cekirdek/hata";
import { baslikNorm } from "../../cekirdek/metin";
import { KANUNI_GECTI, KELIME } from "../../sema/yazi";
import { tarihOku } from "../../cekirdek/tarih";
import {
  gunFark,
  gunYaz,
  hesapMi,
  sureHesapla,
  SURE_KURALLARI,
  TATIL_VERISI,
  type Kural,
  type SureGirdisi,
  type TatilVerisi,
} from "../../cekirdek/sure";
import type { SureDeposu } from "./depo";
import { acikDurum } from "./is";
import { OFIS_ONAY_ANAHTARI, ofisOnayliMi, sureAilesi } from "../../cekirdek/sure/onayAilesi";

export interface AcikSure {
  kayitNo: string;
  dosya: string;
  baslik: string;
  sonGun: string;
  guvenli: string;
  karsi: boolean;
  kaynak: string;
  durum: "gecmis" | "bugun" | "yaklasan" | "ileride";
  kalanGun: number;
}

export interface Fark {
  kayitNo: string;
  kayitli: string;
  yeni: string;
}

export interface Kutu {
  kod: HataKodu;
  p: Record<string, string>;
  metin: string;
}


function kelimeler(metin: string): Set<string> {
  return new Set(baslikNorm(metin).split(" ").filter(Boolean));
}

function iso(s: string): string | null {
  const o = tarihOku(s);
  return o.ok ? o.deger : null;
}

export function sureKurallari(depo: SureDeposu): Kural[] {
  return SURE_KURALLARI.map((k) =>
    depo.ayarlar.some((a) => a.anahtar === `sureKuralOnayi.${k.id}` || (a.anahtar === OFIS_ONAY_ANAHTARI && ofisOnayliMi(a.deger, sureAilesi(k.id).id))) ? { ...k, avukatOnayi: "evet" as const } : { ...k },
  );
}

/** Pre-tick "Adli tatilde görülen iş" for a labour claim by the worker, nafaka, velayet, or çekişmesiz iş. */
export function ivediOnerisi(depo: SureDeposu, dosyaNo: string): boolean {
  const d = depo.dosyalar.find((x) => x.kayitNo === dosyaNo);
  if (!d) return false;
  const tur = kelimeler(`${d.davaTuru} ${d.konu}`);
  const sifat = kelimeler(d.sifat);
  if (tur.has("IS") && sifat.has(KELIME.isci) && sifat.has(KELIME.davaci)) return true;
  if (tur.has(KELIME.nafaka) || tur.has(KELIME.velayet) || tur.has(KELIME.cekismesiz)) return true;
  return false;
}

export function acikSureler(depo: SureDeposu, p: { dosya?: string; kim?: string }, bugunGun: string): AcikSure[] {
  const bugunIso = iso(bugunGun);
  if (!bugunIso) return [];
  const liste: AcikSure[] = [];
  for (const s of depo.sureler) {
    if (!acikDurum(s.durum)) continue;
    if (p.dosya && s.dosya !== p.dosya) continue;
    if (p.kim && s.sorumlu !== p.kim) continue;
    const son = iso(s.sonGun);
    const guvenli = iso(s.guvenli) ?? son;
    if (!son || !guvenli) continue;
    const karsi = s.karsi === "Evet";
    const kalanGun = gunFark(bugunIso, guvenli);
    let durum: AcikSure["durum"];
    if (!karsi && guvenli < bugunIso) durum = "gecmis";
    else if (guvenli <= bugunIso) durum = "bugun";
    else if (kalanGun <= 3) durum = "yaklasan";
    else durum = "ileride";
    liste.push({
      kayitNo: s.kayitNo,
      dosya: s.dosya,
      baslik: s.baslik,
      sonGun: son,
      guvenli,
      karsi,
      kaynak: s.sureKaynagi,
      durum,
      kalanGun,
    });
  }
  liste.sort((a, b) => (a.guvenli === b.guvenli ? a.kayitNo.localeCompare(b.kayitNo) : a.guvenli < b.guvenli ? -1 : 1));
  return liste;
}

/** Recompute open uygulama süreler. Differing kanuni days are reported; nothing is written (K-177). */
export function sureYenidenKontrol(depo: SureDeposu, veri: TatilVerisi, bugunGun: string): Fark[] {
  const liste = sureKurallari(depo);
  const gun = iso(bugunGun) ?? bugunGun;
  const farklar: Fark[] = [];
  for (const s of depo.sureler) {
    if (!acikDurum(s.durum) || s.sureKaynagi !== "uygulama" || !s.kural || !s.baslangic) continue;
    const bas = iso(s.baslangic);
    const kayitli = iso(s.sonGun);
    if (!bas || !kayitli) continue;
    const istek: SureGirdisi = {
      kuralId: s.kural,
      baslangic: bas,
      tebligat: s.tebligat,
      bugun: gun,
      ivedi: s.ivedi,
      tutuklu: s.tutuklu,
    };
    if (s.n && s.birim) {
      istek.n = s.n;
      istek.birim = s.birim;
    }
    const hesap = sureHesapla(istek, liste, veri);
    if (!hesapMi(hesap) || hesap.kanuni === kayitli) continue;
    farklar.push({ kayitNo: s.kayitNo, kayitli, yeni: hesap.kanuni });
  }
  return farklar;
}

/** From 1 October of the last complete holiday year, the next year is still missing. */
export function tatilYiliInbox(gun: string): string | null {
  const son = Math.max(...TATIL_VERISI.tamYillar);
  const g = iso(gun) ?? gun;
  if (g >= `${son}-10-01`) return String(son + 1);
  return null;
}

export function sureKutusu(depo: SureDeposu, bugunGun: string, veri: TatilVerisi = TATIL_VERISI): Kutu[] {
  const kutu: Kutu[] = [];
  const bugunIso = iso(bugunGun) ?? bugunGun;
  for (const s of acikSureler(depo, {}, bugunGun)) {
    if (s.durum === "gecmis") {
      const p = { tarih: gunYaz(s.sonGun), baslik: s.baslik, dosya: s.dosya };
      kutu.push({ kod: "sure_gecti", p, metin: s.sonGun < bugunIso ? KANUNI_GECTI : hataMetni("sure_gecti", p) });
    } else if (s.durum === "bugun" || s.durum === "yaklasan") {
      const p = { baslik: s.baslik, dosya: s.dosya, tarih: gunYaz(s.guvenli), gun: String(s.kalanGun) };
      kutu.push({ kod: "sure_yaklasiyor", p, metin: hataMetni("sure_yaklasiyor", p) });
    }
  }
  for (const t of depo.tebligatlar) {
    if (t.durum === "Bekliyor" && !t.sureKayit) {
      const p = { konu: t.konu };
      kutu.push({ kod: "tebligat_suresiz", p, metin: hataMetni("tebligat_suresiz", p) });
    }
  }
  for (const f of sureYenidenKontrol(depo, veri, bugunGun)) {
    const baslik = depo.sureler.find((s) => s.kayitNo === f.kayitNo)?.baslik ?? "";
    const p = { baslik, once: gunYaz(f.kayitli), yeni: gunYaz(f.yeni) };
    kutu.push({ kod: "sure_hesabi_degisti", p, metin: hataMetni("sure_hesabi_degisti", p) });
  }
  const yil = tatilYiliInbox(bugunGun);
  if (yil) {
    const metin = `${yil} resmî tatilleri uygulamada yok: süre hesabı o yıl için doğrulanmalı`;
    kutu.push({ kod: "tatil_yili_eksik", p: { yil }, metin });
  }
  const n = sureKurallari(depo).filter((k) => k.avukatOnayi === "hayir").length;
  if (n) {
    const p = { n: String(n) };
    kutu.push({ kod: "kural_onay_bekliyor", p, metin: hataMetni("kural_onay_bekliyor", p) });
  }
  return kutu;
}
