import { type Kurus } from "../../../cekirdek/para";
import { faizHesapla } from "../../hukuk/faiz";
import { artikYilUyarisi, oranSec, oranSecimiMi, type FaizTuru } from "../usul/oranSec";
import { ayEkle, bekle, hata, tlMetni, trGun, type CiktiSatiri, type HesapDonus, type TabloOkuma } from "../ortak";

export type TakipTuru = "nafaka" | "kira";

export interface TakipGirdisi {
  tur: TakipTuru;
  /** The amount of one month and the due day of the first unpaid month (ISO). */
  aylik: Kurus | null;
  ilkVade: string | null;
  /** Unpaid months; each falls due on the same day of the next months. */
  ay: number | null;
  faizTuru: FaizTuru;
  elleOran: number | null;
  takipGunu: string | null;
  hesapGunu: string | null;
}

/**
 * Nafaka or kira takibi: every unpaid month is a debt of its own, with interest from its due day. The interest to the
 * takip day is the işlemiş faiz asked for in the takip talebi; to the hesap day it is what is owed on that day.
 */
export function nafakaKiraTakibi(g: TakipGirdisi, okuma: TabloOkuma, yil: string): HesapDonus {
  if (g.aylik === null || g.ilkVade === null || g.ay === null || g.takipGunu === null) return bekle();
  if (g.ay < 1 || g.ay > 240) return hata("Ödenmeyen ay sayısı 1 ile 240 arasında olmalı.");
  const hesap = g.hesapGunu ?? g.takipGunu;
  if (hesap < g.takipGunu) return hata("Hesap günü, takip gününden önce olamaz.");
  if (ayEkle(g.ilkVade, g.ay - 1) > hesap) return hata("Hesap gününde henüz vadesi gelmeyen ayları ödenmeyen ay sayısından çıkarın.");
  const sec = oranSec(g.faizTuru, g.elleOran, g.ilkVade, okuma, yil, hesap);
  if (!oranSecimiMi(sec)) return sec;
  const ad = g.tur === "nafaka" ? "Nafaka" : "Kira";
  const satirlar: CiktiSatiri[] = [];
  let anaToplam = 0;
  let oncesi = 0;
  let sonrasi = 0;
  for (let i = 0; i < g.ay; i++) {
    const vade = ayEkle(g.ilkVade, i);
    anaToplam += g.aylik;
    let once = 0;
    let gun = 0;
    if (vade < g.takipGunu) {
      const a = faizHesapla(g.aylik, vade, g.takipGunu, sec.oranlar, sec.ad);
      if (!a.ok) return hata(a.kod === "oran_oncesi" ? `Oran tablosunda ${trGun(a.p?.tarih ?? vade)} öncesi için satır yok.` : "Faiz hesaplanamadı.");
      once = a.deger.faiz;
      gun = a.deger.gun;
    }
    let ek = 0;
    const ekBas = vade > g.takipGunu ? vade : g.takipGunu;
    if (hesap > ekBas) {
      const b = faizHesapla(g.aylik, ekBas, hesap, sec.oranlar, sec.ad);
      if (!b.ok) return hata("Faiz hesaplanamadı.");
      ek = b.deger.faiz;
    }
    oncesi += once;
    sonrasi += ek;
    satirlar.push({
      metin: `${i + 1}. ay, vade ${trGun(vade)}: ${tlMetni(g.aylik)}; takibe kadar ${gun} gün faiz ${tlMetni(once as Kurus)}${hesap > g.takipGunu ? `; takipten sonra ${tlMetni(ek as Kurus)}` : ""}`,
      kural: `${sec.kural} · ${ad} alacağı`,
    });
  }
  const toplam = anaToplam + oncesi + sonrasi;
  if (!Number.isSafeInteger(toplam)) return hata("Tutar okunamadı.");
  satirlar.push({ metin: `${g.ay} ay × ${tlMetni(g.aylik)} = ${tlMetni(anaToplam as Kurus)}`, kural: "Asıl alacak" });
  satirlar.push({ metin: `İşlemiş faiz (takip gününe kadar) ${tlMetni(oncesi as Kurus)}`, kural: "Takip talebindeki faiz" });
  if (hesap > g.takipGunu) satirlar.push({ metin: `Takipten ${trGun(hesap)} gününe işleyen faiz ${tlMetni(sonrasi as Kurus)}`, kural: "Takip sonrası faiz" });
  const uyarilar =
    g.tur === "kira"
      ? ["Kira bedelinin ödenmemesi nedeniyle tahliye isteniyorsa kiracıya en az otuz gün süre verilen yazılı ihtar gerekir (TBK 315)."]
      : ["Nafaka alacağında her ay ayrı bir borçtur; takibe sonradan eklenen aylar ayrıca hesaplanır."];
  if (ayEkle(g.ilkVade, g.ay - 1) > g.takipGunu) uyarilar.push("Takipten sonra muaccel olan taksitler hesap günündeki borca dahildir. Bu taksitlerin mevcut takipte tahsil edilebilmesini ayrıca değerlendirin.");
  const artik = artikYilUyarisi(g.ilkVade, hesap);
  if (artik) uyarilar.push(artik);
  if (g.faizTuru === "sozlesme") uyarilar.push("Sözleşme faizinin azami sınırı ayrıca kontrol edilmelidir.");
  return {
    ok: true,
    cikti: {
      buyuk: tlMetni(toplam as Kurus),
      alt: `${trGun(hesap)} günü itibarıyla asıl alacak ve faiz`,
      ikinci: tlMetni(anaToplam as Kurus),
      ikinciAlt: "Asıl alacak",
      satirlar,
      dayanak: [sec.dayanak],
      uyarilar,
    },
  };
}
