import { hataMetni } from "../../../cekirdek/hata";
import { adimMetni, etkinTeblig, gunYaz, hesapMi, kuralBul, SURE_KURALLARI, sureHesapla, type Birim, type Kural, type TebligTuru } from "../../../cekirdek/sure";
import { tarihOku } from "../../../cekirdek/tarih";

/** The laws the rule picker is grouped by, in this order. The rule's id begins with the law's short code. */
const KANUNLAR: readonly { on: string; ad: string }[] = [
  { on: "hmk", ad: "HMK" },
  { on: "iik", ad: "İİK" },
  { on: "iyuk", ad: "İYUK" }, // katman: baslik-degil
  { on: "cmk", ad: "CMK" },
  { on: "ise", ad: "İş Kanunu" },
  { on: "tbk", ad: "TBK" },
  { on: "aym", ad: "AYM" },
];

export interface KuralGrubu {
  kanun: string;
  kurallar: Kural[];
}

const norm = (s: string): string => s.toLocaleLowerCase("tr");

const kanunuBul = (id: string) => KANUNLAR.find((l) => id.startsWith(`${l.on}_`) || (id.startsWith(l.on) && /^\d/.test(id.slice(l.on.length))));

/** The rules grouped by law, narrowed by what was typed (the rule's name or its legal basis). Empty groups are left out. */
export function kuralGruplari(ara = "", kurallar: readonly Kural[] = SURE_KURALLARI): KuralGrubu[] {
  const q = norm(ara.trim());
  return KANUNLAR.map((l) => ({
    kanun: l.ad,
    kurallar: kurallar.filter((k) => kanunuBul(k.id) === l && (q === "" || norm(`${k.ad} ${k.dayanak} ${l.ad}`).includes(q))),
  })).filter((g) => g.kurallar.length > 0);
}

export interface SureGorunumu {
  durum: "bos" | "hata" | "tamam";
  metin: string;
  /** The last day the lawyer should act by, written GG.AA.YYYY. */
  son: string;
  kanuni: string;
  tartismali: string;
  /** The arithmetic, one line each. */
  adimlar: string[];
  uyarilar: string[];
  /** What `sureBelirle` takes, once there is an answer. */
  girdi: { kuralId: string; baslik: string; baslangic: string; sonGun: string; guvenli: string; tebligat: TebligTuru; n?: number; birim?: Birim; ivedi: boolean; tutuklu: boolean } | null;
}

const BOS: SureGorunumu = { durum: "bos", metin: "", son: "", kanuni: "", tartismali: "", adimlar: [], uyarilar: [], girdi: null };

export interface SureIstegi {
  kuralId: string;
  tebligat: TebligTuru;
  gun: string;
  n: string;
  birim: Birim;
  ivedi: boolean;
  tutuklu: boolean;
}

/** The süre worked out for the screen, with the engine's own arithmetic. Nothing is written. A blank day stays quiet. */
export function sureHesabi(i: SureIstegi, bugunIso: string): SureGorunumu {
  const kural = kuralBul(i.kuralId);
  if (!kural || i.gun.trim() === "") return BOS;
  const okunan = tarihOku(i.gun);
  if (!okunan.ok) return { ...BOS, durum: "hata", metin: "Günü GG.AA.YYYY yazın, örnek 22.11.2026." };
  const sayi = Number(i.n);
  const elle = kural.n === null;
  if (elle && !(Number.isInteger(sayi) && sayi > 0)) return { ...BOS, durum: "hata", metin: "Belgede yazan süreyi girin." };
  const tebligat = etkinTeblig(kural, i.tebligat);
  const sonuc = sureHesapla({ kuralId: i.kuralId, baslangic: okunan.deger, tebligat, bugun: bugunIso, ivedi: i.ivedi, tutuklu: i.tutuklu, ...(elle ? { n: sayi, birim: i.birim } : {}) });
  if (!hesapMi(sonuc)) return { ...BOS, durum: "hata", metin: hataMetni(sonuc.kod, sonuc.p ?? {}) };
  return {
    durum: "tamam",
    metin: "",
    son: gunYaz(sonuc.guvenli),
    kanuni: gunYaz(sonuc.kanuni),
    tartismali: sonuc.tartismali ? gunYaz(sonuc.tartismali.tarih) : "",
    adimlar: sonuc.adimlar.map(adimMetni),
    uyarilar: sonuc.uyarilar.map((u) => hataMetni(u.kod, u.p ?? {})),
    girdi: { kuralId: i.kuralId, baslik: kural.ad, baslangic: okunan.deger, sonGun: sonuc.kanuni, guvenli: sonuc.guvenli, tebligat, ivedi: i.ivedi, tutuklu: i.tutuklu, ...(elle ? { n: sayi, birim: i.birim } : {}) },
  };
}
