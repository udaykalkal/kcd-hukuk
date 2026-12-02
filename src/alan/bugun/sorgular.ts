import type { Rehber } from "../kisi/rehber";
import { gorevBasligiGorunen } from "../kayit/sorguTemizle";
import { yeniMi } from "../temiz/baslangic";
import { gorunenEsas, gorunenMahkeme, gorunenTaraf, tarafKisa } from "../yazim";

/**
 * What the morning page reads: plain rows taken from the session's store, so these queries need no
 * plug and no clock but the one given. The session builds it (`oturum/bugunVeri.ts`); a slice that is not read yet
 * leaves its list empty and its kinds of inbox item simply do not appear.
 */
export interface BugunVeri {
  /** Short name of the person at the keyboard, and the first word of their full name. */
  kim: string;
  ad: string;
  dosyalar: { kayitNo: string; tur: string; sorumlu: string; durum: string; muvekkilNo: string; mahkeme: string; konu: string; esas?: string; karsi?: string; buro?: string; /** Opening date `YYYY-AA-GG`: the dosya's own date for the clean start. */ acilis?: string }[];
  durusmalar: { kayitNo: string; dosya: string; tarih: string; saat: string; mahkeme: string; sonuclu: boolean; esas?: string; katilan?: string }[];
  sureler: { kayitNo: string; baslik: string; dosya: string; sonGun: string; guvenli: string; durum: string; sorumlu: string; sureKaynagi: string; kim: string; neZaman: string }[];
  gorevler: { kayitNo: string; is: string; son: string; saat: string; dosya: string; durum: string; sorumlu: string; tur: string }[];
  muvekkiller: { kayitNo: string; ad: string; aktif: boolean; farkli: string[]; /** When the program created the record, if it says. */ olusturma?: string }[];
  /** ETKİNLİK lines per dosya (date `YYYY-AA-GG`), the müvekkil's last Giden yazışma, and BİLDİRİM GEREKMİYOR per dosya. */
  etkinlikler: { dosya: string; tarih: string }[];
  sonGiden: Record<string, string>;
  bildirimGerekmiyor: Record<string, string>;
  /** Waiting changes of this device: what is wrong with each. */
  bekleyenler: { id: string; kayitNo: string; alan: string; durum: "cakisma" | "takildi" | "bekliyor" }[];
  /** What the reads found in the sheets, by place; never a cell value. */
  sorunlar: { tur: "numara_yok" | "numara_iki_kez" | "baslik_sorunu" | "okunamadi"; yer: string; sekme: string; satir?: number; kayitNo?: string }[];
  /** Records whose row vanished from the sheet since this session read them. */
  pasifler: { kayitNo: string; tur: string }[];
}

export interface Parametre {
  simdi: Date;
  filtre: "benim" | "herkes";
  /** Items dismissed with "Tamam" in this session, and "Yoksay" on this device. */
  gorulen?: ReadonlySet<string>;
  yoksay?: ReadonlySet<string>;
  /** The person directory: "Benim" holds for every spelling of my name. */
  rehber?: Rehber;
  /** The office's clean start date: missing-information nags count only records dated on or after it. Unset = no cut. */
  baslangic?: string;
}

const gunEkle = (iso: string, n: number): string => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const gunFarki = (a: string, b: string): number => Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86_400_000);
const yerel = (simdi: Date): { gun: string; saat: string } => {
  const s = new Date(simdi.getTime() + 3 * 3_600_000).toISOString();
  return { gun: s.slice(0, 10), saat: s.slice(11, 16) };
};
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
/** The clean start rule for a nag: true when no start date is set, or the record's own date is on or after it. */
const yeniKayit = (p: Parametre, tarih: string | undefined): boolean => p.baslangic === undefined || yeniMi(tarih, p.baslangic);
const kapali = (durum: string): boolean => /^(tamamland|yapıld|iptal)/i.test(durum.trim().toLocaleLowerCase("tr"));

/** The one rule of "Benim": I am in charge of the record or of its dosya, or nobody is. */
export function benimMi(sorumlu: string, dosyaSorumlu: string, kim: string, rehber?: Rehber): boolean {
  const duz = (s: string): string => s.trim().toLocaleLowerCase("tr");
  const k = rehber ? rehber.anahtar(kim) : duz(kim);
  const olc = (s: string): string => (rehber ? rehber.anahtar(s) : duz(s));
  const a = olc(sorumlu);
  const b = olc(dosyaSorumlu);
  return a === k || b === k || (a === "" && b === "");
}

/** A hearing is under "Benim" by its file as before, and also when I am named to attend it on a colleague's file. */
export function durusmaBenim(katilan: string, dosyaSorumlu: string, kim: string, rehber?: Rehber): boolean {
  return benimMi("", dosyaSorumlu, kim, rehber) || katilan.split(/[,;]/).some((k) => k.trim() !== "" && benimMi(k, k, kim, rehber));
}

const dosyaSorumlusu = (v: BugunVeri, no: string): string => v.dosyalar.find((d) => d.kayitNo === no)?.sorumlu ?? "";
const gorunur = (v: BugunVeri, p: Parametre, sorumlu: string, dosya: string): boolean => p.filtre === "herkes" || benimMi(sorumlu, dosyaSorumlusu(v, dosya), v.kim, p.rehber);

const sonKontrol = (s: BugunVeri["sureler"][number]): string => s.guvenli || s.sonGun;

export interface Satir {
  tur: "durusma" | "sure" | "toplanti" | "gorev" | "arabuluculuk";
  saat: string;
  baslik: string;
  alt: string;
  dosya?: string;
  /** Short name of the person in charge (the record's, else its dosya's). */
  sorumlu: string;
  acil: "kirmizi" | "sari" | "";
  kayitNo: string;
  /** A hearing of today or earlier with no result: the row offers "Sonucu gir". */
  sonucGirilmeli?: boolean;
  /** A süre's own last day (`YYYY-AA-GG`), which can differ from the safe day it sits on. */
  sonGun?: string;
  /** How many days an overdue süre or görev is late. */
  gecikmeGun?: number;
}

export interface IkiHafta {
  gunler: { gun: string; etiket: "Bugün" | "Yarın" | ""; satirlar: Satir[] }[];
  /** Overdue work that needs a decision: every süre, and the görevler whose hearing has not passed. */
  geciken: Satir[];
  /** Overdue görevler about a hearing that has already passed: one "Gözden geçir" line, not the red block. */
  gozdenGecir: Satir[];
  /** `geciken` counts every overdue item, the ones to review too. */
  sayilar: { bugun: number; buHafta: number; sure14: number; geciken: number };
  /** Hearings with no result entered, and findings in the data: counted from the one inbox. */
  eskiDurusma: number;
  veriBulgu: number;
}

const SIRA_TUR: Record<Satir["tur"], number> = { durusma: 0, arabuluculuk: 0, toplanti: 0, sure: 1, gorev: 2 };

/** Today and the next 14 days, day by day, plus what is overdue; the one source of the morning page's agenda. */
export function ikiHafta(v: BugunVeri, p: Parametre): IkiHafta {
  const { gun: bugun } = yerel(p.simdi);
  const arabuluculuk = new Set(v.dosyalar.filter((d) => d.tur === "arabuluculuk").map((d) => d.kayitNo));
  /** "Kocabaş ve diğ. – Özer · Alacak · 2025/385 · D-0276": the parties as they are read, the subject, the esas, the dosya. */
  const dosyaAlt = (no: string, esas = ""): string => {
    const d = v.dosyalar.find((x) => x.kayitNo === no);
    const muvekkil = tarafKisa(v.muvekkiller.find((m) => m.kayitNo === d?.muvekkilNo)?.ad ?? "");
    const taraflar = [muvekkil, tarafKisa(d?.karsi ?? "")].filter((x) => x !== "").join(" – ");
    // the kayıt no stays in the record and in search, never on the row
    return [taraflar, d?.konu ?? "", gorunenEsas(esas || d?.esas || "")].filter((x) => x !== "").join(" · ");
  };
  const kimin = (sorumlu: string, dosya: string): string => sorumlu.trim() || dosyaSorumlusu(v, dosya).trim();
  /** `gecmis`: a görev about a hearing that has passed (its title says so, or its dosya had a hearing on its day). */
  const hepsi: { gun: string; satir: Satir; gecmis?: boolean }[] = [];
  /** A row is a title; an empty one, or a typed record of a file's notes (`hesap|…`, `borclu-odeme|…`), is no row. */
  const basliksiz = (b: string): boolean => b.trim() === "" || /^(hesap|borclu-odeme)\|/.test(b.trim());

  for (const d of v.durusmalar) {
    if (d.tarih === "" || !(p.filtre === "herkes" || durusmaBenim(d.katilan ?? "", dosyaSorumlusu(v, d.dosya), v.kim, p.rehber))) continue;
    hepsi.push({ gun: d.tarih, satir: { tur: arabuluculuk.has(d.dosya) ? "arabuluculuk" : "durusma", saat: d.saat, baslik: d.mahkeme ? gorunenMahkeme(d.mahkeme) : d.dosya, alt: dosyaAlt(d.dosya, d.esas), ...(d.dosya ? { dosya: d.dosya } : {}), sorumlu: kimin("", d.dosya), acil: "", kayitNo: d.kayitNo, sonucGirilmeli: d.tarih <= bugun && !d.sonuclu && yeniKayit(p, d.tarih) } });
  }
  for (const s of v.sureler) {
    const gun = sonKontrol(s);
    if (kapali(s.durum) || gun === "" || basliksiz(s.baslik) || !gorunur(v, p, s.sorumlu, s.dosya)) continue;
    const kalan = gunFarki(bugun, gun);
    const alt = [s.sonGun !== "" && s.sonGun !== gun ? `Son gün ${trGun(s.sonGun).slice(0, 5)}` : "", dosyaAlt(s.dosya)].filter((x) => x !== "").join(" · ");
    hepsi.push({ gun, satir: { tur: "sure", saat: "", baslik: s.baslik, alt, sonGun: s.sonGun || gun, ...(s.dosya ? { dosya: s.dosya } : {}), sorumlu: kimin(s.sorumlu, s.dosya), acil: kalan <= 3 ? "kirmizi" : kalan <= 7 ? "sari" : "", kayitNo: s.kayitNo } });
  }
  for (const g of v.gorevler) {
    if (kapali(g.durum) || g.son === "" || basliksiz(g.is) || !gorunur(v, p, g.sorumlu, g.dosya)) continue;
    const toplanti = g.tur === "Toplantı";
    const gecmis = !toplanti && g.son < bugun && (/duruşma/i.test(g.is) || (g.dosya !== "" && v.durusmalar.some((d) => d.dosya === g.dosya && d.tarih === g.son)));
    hepsi.push({ gun: g.son, gecmis, satir: { tur: toplanti ? (arabuluculuk.has(g.dosya) ? "arabuluculuk" : "toplanti") : "gorev", saat: g.saat, baslik: gorevBasligiGorunen(g.is), alt: dosyaAlt(g.dosya), ...(g.dosya ? { dosya: g.dosya } : {}), sorumlu: kimin(g.sorumlu, g.dosya), acil: "", kayitNo: g.kayitNo } });
  }

  const sirala = (a: Satir, b: Satir): number => (a.saat === "" ? 1 : 0) - (b.saat === "" ? 1 : 0) || a.saat.localeCompare(b.saat) || SIRA_TUR[a.tur] - SIRA_TUR[b.tur];
  const gunler = Array.from({ length: 15 }, (_, i) => {
    const gun = gunEkle(bugun, i);
    return { gun, etiket: (i === 0 ? "Bugün" : i === 1 ? "Yarın" : "") as "Bugün" | "Yarın" | "", satirlar: hepsi.filter((h) => h.gun === gun).map((h) => h.satir).sort(sirala) };
  });
  const gecikmis = hepsi
    .filter((h) => h.gun < bugun && (h.satir.tur === "sure" || h.satir.tur === "gorev"))
    .sort((a, b) => a.gun.localeCompare(b.gun))
    .map((h) => ({ gecmis: h.gecmis === true, satir: { ...h.satir, acil: "kirmizi" as const, gecikmeGun: gunFarki(h.gun, bugun), alt: [`${gunFarki(h.gun, bugun)} gün gecikti`, h.satir.alt].filter((x) => x !== "").join(" · ") } }));
  const geciken = gecikmis.filter((x) => !x.gecmis).map((x) => x.satir);
  const gozdenGecir = gecikmis.filter((x) => x.gecmis).map((x) => x.satir);

  const haftaSonuna = (7 - new Date(`${bugun}T12:00:00Z`).getUTCDay()) % 7;
  const say = (tur: Satir["tur"] | null, n: number): number => gunler.slice(0, n + 1).reduce((t, g) => t + g.satirlar.filter((s) => tur === null || s.tur === tur).length, 0);
  const kutu = gelenKutusu(v, p);
  return {
    gunler,
    geciken,
    gozdenGecir,
    sayilar: { bugun: say(null, 0), buHafta: say(null, haftaSonuna), sure14: say("sure", 14), geciken: gecikmis.length },
    eskiDurusma: kutu.filter((k) => k.tur === "sonuc").length,
    veriBulgu: kutu.filter((k) => k.sinif === "veri").length,
  };
}

export type KutuTuru = "sonuc" | "sure-yaklasiyor" | "bildirilmedi" | "siradaki-yok" | "tablo-degisti" | "bekleyen-takildi" | "satir-silindi" | "numara-yok" | "numara-iki-kez" | "baslik-sorunu" | "okunamadi" | "muvekkil-yok" | "ayni-muvekkil";

export interface KutuOgesi {
  id: string;
  tur: KutuTuru;
  sinif: "isim" | "veri";
  baslik: string;
  alt: string;
  dosya?: string;
  yer?: { sekme: string; satir?: number };
  dugmeler: { etiket: string; komut?: string; git?: string }[];
}

const SIRA: KutuTuru[] = ["sonuc", "sure-yaklasiyor", "bildirilmedi", "siradaki-yok", "tablo-degisti", "bekleyen-takildi", "satir-silindi", "numara-yok", "numara-iki-kez", "baslik-sorunu", "okunamadi", "muvekkil-yok", "ayni-muvekkil"];

/** The one inbox: what needs a decision (işim) first, then what in the sheets needs a look (veri). An item is derived from the store, so it goes when its cause goes. */
export function gelenKutusu(v: BugunVeri, p: Parametre): KutuOgesi[] {
  const { gun, saat } = yerel(p.simdi);
  const cikti: KutuOgesi[] = [];
  /** `tarih`: the date of the record a missing-information nag is about; omit it for deadlines and sync problems, which never go by the start date. */
  const ekle = (o: KutuOgesi, sorumlu = "", tarih?: string) => {
    if (p.gorulen?.has(o.id) || p.yoksay?.has(o.id)) return;
    if (tarih !== undefined && !yeniKayit(p, tarih)) return;
    if (o.dosya !== undefined && !gorunur(v, p, sorumlu, o.dosya)) return;
    cikti.push(o);
  };

  for (const d of v.durusmalar) {
    if (d.sonuclu || d.tarih === "" || (d.tarih > gun) || (d.tarih === gun && (d.saat === "" || d.saat >= saat))) continue;
    ekle({ id: `sonuc:${d.kayitNo}`, tur: "sonuc", sinif: "isim", baslik: "Duruşma sonucu girilmedi", alt: `${trGun(d.tarih)}${d.saat ? ` ${d.saat}` : ""} · ${gorunenMahkeme(d.mahkeme)}`, dosya: d.dosya, dugmeler: [{ etiket: "Sonucu gir", komut: "durusmaSonucGir" }] }, "", d.tarih);
  }
  for (const s of v.sureler) {
    if (kapali(s.durum)) continue;
    const kalan = gunFarki(gun, sonKontrol(s));
    if (kalan > 3) continue;
    ekle({ id: `sure-yaklasiyor:${s.kayitNo}`, tur: "sure-yaklasiyor", sinif: "isim", baslik: `Süre yaklaşıyor: ${Math.max(0, kalan)} gün`, alt: `${s.baslik} · ${trGun(sonKontrol(s))}`, dosya: s.dosya, dugmeler: [{ etiket: "Aç", git: s.dosya }, { etiket: "Yapıldı", komut: "sureTamamla" }] }, s.sorumlu);
  }
  for (const d of v.dosyalar) {
    if (/^derdest$/i.test(d.durum.trim())) {
      const isi = v.sureler.some((s) => s.dosya === d.kayitNo && !kapali(s.durum)) || v.gorevler.some((g) => g.dosya === d.kayitNo && !kapali(g.durum)) || v.durusmalar.some((x) => x.dosya === d.kayitNo && x.tarih >= gun && !x.sonuclu);
      if (!isi) ekle({ id: `siradaki-yok:${d.kayitNo}`, tur: "siradaki-yok", sinif: "isim", baslik: "Sıradaki işi yok", alt: `${d.kayitNo} · ${d.mahkeme ? gorunenMahkeme(d.mahkeme) : d.konu}`, dosya: d.kayitNo, dugmeler: [{ etiket: "Görev ekle", komut: "gorevEkle" }, { etiket: "Dosyayı aç", git: d.kayitNo }] }, d.sorumlu, d.acilis ?? "");
    }
    const son = v.sonGiden[d.muvekkilNo] ?? "";
    const gerekmez = v.bildirimGerekmiyor[d.kayitNo] ?? "";
    const esik = [son, gerekmez].sort().at(-1) ?? "";
    const yeni = v.etkinlikler.filter((e) => e.dosya === d.kayitNo && e.tarih > esik).length;
    if (yeni > 0 && /^derdest$/i.test(d.durum.trim())) ekle({ id: `bildirilmedi:${d.kayitNo}`, tur: "bildirilmedi", sinif: "isim", baslik: `Müvekkile bildirilmedi: ${yeni} gelişme`, alt: `${d.kayitNo} · ${d.mahkeme ? gorunenMahkeme(d.mahkeme) : d.konu}`, dosya: d.kayitNo, dugmeler: [{ etiket: "Müvekkile yaz", komut: "yazismaKaydet" }, { etiket: "Gerek yok", komut: "bildirimGerekmiyor" }] }, d.sorumlu);
    if (d.muvekkilNo !== "" && !v.muvekkiller.some((m) => m.kayitNo === d.muvekkilNo)) ekle({ id: `muvekkil-yok:${d.kayitNo}`, tur: "muvekkil-yok", sinif: "veri", baslik: "Dosyanın müvekkili bulunamadı", alt: `${d.kayitNo} → ${d.muvekkilNo}`, dosya: d.kayitNo, dugmeler: [{ etiket: "Müvekkili değiştir", komut: "dosyaAlanDuzenle" }] }, d.sorumlu, d.acilis ?? "");
  }
  for (const b of v.bekleyenler) {
    if (b.durum === "cakisma") ekle({ id: `tablo-degisti:${b.id}`, tur: "tablo-degisti", sinif: "veri", baslik: `Kayıtta değişti: ${b.alan}`, alt: b.kayitNo, dugmeler: [{ etiket: "Benimkini yaz", komut: "benimkiniYaz" }, { etiket: "Kayıttakini koru", komut: "tablodakiniKoru" }] });
    else if (b.durum === "takildi") ekle({ id: `bekleyen-takildi:${b.id}`, tur: "bekleyen-takildi", sinif: "veri", baslik: "Yazılamayan değişiklik", alt: `${b.kayitNo} · ${b.alan}`, dugmeler: [{ etiket: "Listeyi aç", git: "ayarlar" }, { etiket: "Vazgeç", komut: "bekleyenVazgec" }] });
  }
  for (const x of v.pasifler) ekle({ id: `satir-silindi:${x.kayitNo}`, tur: "satir-silindi", sinif: "veri", baslik: "Bir kayıt büro kayıtlarından silinmiş · pasife alındı", alt: x.kayitNo, dugmeler: [{ etiket: "Pasif kalsın" }, { etiket: "Geri getir", komut: "kayitGeriGetir" }] });
  const sorunBaslik = { numara_yok: ["numara-yok", "Numarası olmayan kayıt"], numara_iki_kez: ["numara-iki-kez", "Aynı kayıt no iki kez var"], baslik_sorunu: ["baslik-sorunu", "Başlıklarda sorun"], okunamadi: ["okunamadi", "Okunamayan değer"] } as const;
  for (const s of v.sorunlar) {
    const [tur, baslik] = sorunBaslik[s.tur];
    ekle({ id: `${tur}:${s.sekme}:${s.kayitNo ?? s.satir ?? ""}`, tur, sinif: "veri", baslik, alt: `${s.yer} · ${s.sekme}${s.satir ? ` · ${s.satir}. kayıt` : ""}`, yer: { sekme: s.sekme, ...(s.satir ? { satir: s.satir } : {}) }, dugmeler: [{ etiket: "Ofis dosyasında aç", git: "tablo" }] }, "", s.kayitNo ? (v.dosyalar.find((d) => d.kayitNo === s.kayitNo)?.acilis ?? "") : "");
  }
  const ayni = new Map<string, typeof v.muvekkiller>();
  for (const m of v.muvekkiller.filter((x) => x.aktif)) ayni.set(m.ad.toLocaleLowerCase("tr"), [...(ayni.get(m.ad.toLocaleLowerCase("tr")) ?? []), m]);
  for (const [, grup] of ayni) {
    const a = grup[0];
    const b = grup[1];
    if (a && b && !a.farkli.includes(b.kayitNo) && !b.farkli.includes(a.kayitNo)) ekle({ id: `ayni-muvekkil:${a.kayitNo}:${b.kayitNo}`, tur: "ayni-muvekkil", sinif: "veri", baslik: "Olası aynı müvekkil", alt: `${a.kayitNo} · ${b.kayitNo} · ${gorunenTaraf(a.ad)}`, dugmeler: [{ etiket: "Farklı kişiler", komut: "farkliKisiler" }, { etiket: "Birleştir", komut: "muvekkilleriBirlestir" }] }, "", [a.olusturma ?? "", b.olusturma ?? ""].sort().at(-1));
  }
  return cikti.sort((x, y) => (x.sinif === y.sinif ? 0 : x.sinif === "isim" ? -1 : 1) || SIRA.indexOf(x.tur) - SIRA.indexOf(y.tur));
}

export { bugunuBol, sonucBekliyorMu } from "./bol";
export { ayAdi, bugunKartlari, gunAdi, gunNo, gunOzeti, haftaGunu, nounlar } from "./kartlar";
export type { Kart } from "./kartlar";

/**
 * What the clean start date took out of the counters: the missing-information items of records dated before it (or with
 * no date). They are still there, only not nagged about; this is the list "Eski kayıtlar" in Ayarlar › Veri ve bakım opens.
 */
export function eskiKayitlar(v: BugunVeri, p: Parametre): KutuOgesi[] {
  if (p.baslangic === undefined) return [];
  const { baslangic: _kesim, ...kesimsiz } = p;
  const kalan = new Set(gelenKutusu(v, p).map((k) => k.id));
  return gelenKutusu(v, kesimsiz).filter((k) => !kalan.has(k.id));
}
