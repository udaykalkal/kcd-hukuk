import { uzunTarih } from "../../cekirdek/tarih";

/**
 * What the morning page reads (docs/spec/bugun.md): plain rows taken from the session's store, so these queries need no
 * plug and no clock but the one given. The session builds it (`oturum/bugunVeri.ts`); a slice that is not read yet
 * leaves its list empty and its kinds of inbox item simply do not appear.
 */
export interface BugunVeri {
  /** Short name of the person at the keyboard, and the first word of their full name. */
  kim: string;
  ad: string;
  dosyalar: { kayitNo: string; tur: string; sorumlu: string; durum: string; muvekkilNo: string; mahkeme: string; konu: string }[];
  durusmalar: { kayitNo: string; dosya: string; tarih: string; saat: string; mahkeme: string; sonuclu: boolean }[];
  sureler: { kayitNo: string; baslik: string; dosya: string; sonGun: string; guvenli: string; durum: string; sorumlu: string; sureKaynagi: string; kim: string; neZaman: string }[];
  gorevler: { kayitNo: string; is: string; son: string; saat: string; dosya: string; durum: string; sorumlu: string; tur: string }[];
  muvekkiller: { kayitNo: string; ad: string; aktif: boolean; farkli: string[] }[];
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
}

const gunEkle = (iso: string, n: number): string => new Date(new Date(`${iso}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);
const gunFarki = (a: string, b: string): number => Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86_400_000);
const yerel = (simdi: Date): { gun: string; saat: string } => {
  const s = new Date(simdi.getTime() + 3 * 3_600_000).toISOString();
  return { gun: s.slice(0, 10), saat: s.slice(11, 16) };
};
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
const kapali = (durum: string): boolean => /^(tamamland|yapıld|iptal)/i.test(durum.trim().toLocaleLowerCase("tr"));

/** The one rule of "Benim": I am in charge of the record or of its dosya, or nobody is. */
export function benimMi(sorumlu: string, dosyaSorumlu: string, kim: string): boolean {
  const k = kim.toLocaleLowerCase("tr");
  const a = sorumlu.trim().toLocaleLowerCase("tr");
  const b = dosyaSorumlu.trim().toLocaleLowerCase("tr");
  return a === k || b === k || (a === "" && b === "");
}

const dosyaSorumlusu = (v: BugunVeri, no: string): string => v.dosyalar.find((d) => d.kayitNo === no)?.sorumlu ?? "";
const gorunur = (v: BugunVeri, p: Parametre, sorumlu: string, dosya: string): boolean => p.filtre === "herkes" || benimMi(sorumlu, dosyaSorumlusu(v, dosya), v.kim);

const sonKontrol = (s: BugunVeri["sureler"][number]): string => s.guvenli || s.sonGun;

export function selamlama(v: BugunVeri, p: Parametre): { ad: string; tarihUzun: string; durusmaBugun: number; arabuluculukBugun: number; enYakinSure: { gun: number } | null } {
  const { gun } = yerel(p.simdi);
  const arabuluculuk = new Set(v.dosyalar.filter((d) => d.tur === "arabuluculuk").map((d) => d.kayitNo));
  const bugunToplanti = v.gorevler.filter((g) => g.tur === "Toplantı" && g.son === gun && !kapali(g.durum) && arabuluculuk.has(g.dosya));
  const acik = v.sureler.filter((s) => !kapali(s.durum) && sonKontrol(s) >= gun && gorunur(v, p, s.sorumlu, s.dosya)).map((s) => gunFarki(gun, sonKontrol(s))).sort((a, b) => a - b);
  return {
    ad: v.ad,
    tarihUzun: uzunTarih(p.simdi),
    durusmaBugun: v.durusmalar.filter((d) => d.tarih === gun && gorunur(v, p, "", d.dosya)).length,
    arabuluculukBugun: bugunToplanti.length,
    enYakinSure: acik[0] === undefined ? null : { gun: acik[0] },
  };
}

export interface AjandaSatir {
  saat: string;
  tur: "durusma" | "toplanti" | "arabuluculuk";
  baslik: string;
  dosya?: string;
  gecti: boolean;
  sonucGirilmeli: boolean;
}

/** Today's and tomorrow's hearings and meetings in time order, rows with no time first; `simdiKonum` is where the now-line goes. */
export function ajanda(v: BugunVeri, p: Parametre): { bugun: AjandaSatir[]; yarin: AjandaSatir[]; simdiKonum: number } {
  const { gun, saat: simdiSaat } = yerel(p.simdi);
  const yarin = gunEkle(gun, 1);
  const arabuluculuk = new Set(v.dosyalar.filter((d) => d.tur === "arabuluculuk").map((d) => d.kayitNo));
  const satirlar = (tarih: string): AjandaSatir[] => {
    const cikti: AjandaSatir[] = [];
    for (const d of v.durusmalar) {
      if (d.tarih !== tarih || !gorunur(v, p, "", d.dosya)) continue;
      const gecti = tarih === gun && d.saat !== "" && d.saat < simdiSaat;
      cikti.push({ saat: d.saat, tur: "durusma", baslik: `Duruşma · ${d.mahkeme || d.dosya}`, dosya: d.dosya, gecti, sonucGirilmeli: gecti && !d.sonuclu });
    }
    for (const g of v.gorevler) {
      if (g.tur !== "Toplantı" || g.son !== tarih || kapali(g.durum) || !gorunur(v, p, g.sorumlu, g.dosya)) continue;
      const gecti = tarih === gun && g.saat !== "" && g.saat < simdiSaat;
      cikti.push({ saat: g.saat, tur: arabuluculuk.has(g.dosya) ? "arabuluculuk" : "toplanti", baslik: g.is, ...(g.dosya ? { dosya: g.dosya } : {}), gecti, sonucGirilmeli: false });
    }
    return cikti.sort((a, b) => a.saat.localeCompare(b.saat));
  };
  const bugunSatirlari = satirlar(gun);
  const konum = bugunSatirlari.filter((s) => s.saat !== "" && s.saat < simdiSaat).length + bugunSatirlari.filter((s) => s.saat === "").length;
  return { bugun: bugunSatirlari, yarin: satirlar(yarin), simdiKonum: konum };
}

export interface SureSatir {
  kayitNo: string;
  baslik: string;
  dosya: string;
  sonGun: string;
  guvenliSonGun: string;
  kalanGun: number;
  ton: "hata" | "uyari" | "notr";
  isaret: string | null;
}

/** Open süreler by their safe last day; red when it is 3 days away or less, amber at 7. */
export function bugunSureleri(v: BugunVeri, p: Parametre): SureSatir[] {
  const { gun } = yerel(p.simdi);
  return v.sureler
    .filter((s) => !kapali(s.durum) && gorunur(v, p, s.sorumlu, s.dosya))
    .sort((a, b) => sonKontrol(a).localeCompare(sonKontrol(b)) || a.sonGun.localeCompare(b.sonGun))
    .map((s) => {
      const kalan = gunFarki(gun, sonKontrol(s));
      return {
        kayitNo: s.kayitNo,
        baslik: s.baslik,
        dosya: s.dosya,
        sonGun: s.sonGun,
        guvenliSonGun: s.guvenli,
        kalanGun: kalan,
        ton: kalan <= 3 ? "hata" : kalan <= 7 ? "uyari" : "notr",
        isaret: s.sureKaynagi === "elle" ? `Elle belirlendi · ${s.kim} · ${s.neZaman.slice(0, 10)}` : null,
      };
    });
}

export interface GorevSatir {
  kayitNo: string;
  is: string;
  son?: string;
  saat?: string;
  dosya?: string;
  gecikti: boolean;
}

/** Open görevler (meetings are in the agenda), by day then hour, empty days last; the first 6 and a count of the rest. */
export function bugunGorevleri(v: BugunVeri, p: Parametre): { satirlar: GorevSatir[]; fazlasi: number } {
  const { gun } = yerel(p.simdi);
  const hepsi = v.gorevler
    .filter((g) => !kapali(g.durum) && g.tur !== "Toplantı" && gorunur(v, p, g.sorumlu, g.dosya))
    .sort((a, b) => (a.son === "" ? 1 : 0) - (b.son === "" ? 1 : 0) || a.son.localeCompare(b.son) || a.saat.localeCompare(b.saat));
  const satirlar = hepsi.slice(0, 6).map((g) => ({ kayitNo: g.kayitNo, is: g.is, ...(g.son ? { son: g.son } : {}), ...(g.saat ? { saat: g.saat } : {}), ...(g.dosya ? { dosya: g.dosya } : {}), gecikti: g.son !== "" && g.son < gun }));
  return { satirlar, fazlasi: Math.max(0, hepsi.length - 6) };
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
  const ekle = (o: KutuOgesi, sorumlu = "") => {
    if (p.gorulen?.has(o.id) || p.yoksay?.has(o.id)) return;
    if (o.dosya !== undefined && !gorunur(v, p, sorumlu, o.dosya)) return;
    cikti.push(o);
  };

  for (const d of v.durusmalar) {
    if (d.sonuclu || d.tarih === "" || (d.tarih > gun) || (d.tarih === gun && (d.saat === "" || d.saat >= saat))) continue;
    ekle({ id: `sonuc:${d.kayitNo}`, tur: "sonuc", sinif: "isim", baslik: "Duruşma sonucu girilmedi", alt: `${trGun(d.tarih)}${d.saat ? ` ${d.saat}` : ""} · ${d.mahkeme}`, dosya: d.dosya, dugmeler: [{ etiket: "Sonucu gir", komut: "durusmaSonucGir" }] });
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
      if (!isi) ekle({ id: `siradaki-yok:${d.kayitNo}`, tur: "siradaki-yok", sinif: "isim", baslik: "Sıradaki işi yok", alt: `${d.kayitNo} · ${d.mahkeme || d.konu}`, dosya: d.kayitNo, dugmeler: [{ etiket: "Görev ekle", komut: "gorevEkle" }, { etiket: "Dosyayı aç", git: d.kayitNo }] }, d.sorumlu);
    }
    const son = v.sonGiden[d.muvekkilNo] ?? "";
    const gerekmez = v.bildirimGerekmiyor[d.kayitNo] ?? "";
    const esik = [son, gerekmez].sort().at(-1) ?? "";
    const yeni = v.etkinlikler.filter((e) => e.dosya === d.kayitNo && e.tarih > esik).length;
    if (yeni > 0 && /^derdest$/i.test(d.durum.trim())) ekle({ id: `bildirilmedi:${d.kayitNo}`, tur: "bildirilmedi", sinif: "isim", baslik: `Müvekkile bildirilmedi: ${yeni} gelişme`, alt: `${d.kayitNo} · ${d.mahkeme || d.konu}`, dosya: d.kayitNo, dugmeler: [{ etiket: "Müvekkile yaz", komut: "yazismaKaydet" }, { etiket: "Gerek yok", komut: "bildirimGerekmiyor" }] }, d.sorumlu);
    if (d.muvekkilNo !== "" && !v.muvekkiller.some((m) => m.kayitNo === d.muvekkilNo)) ekle({ id: `muvekkil-yok:${d.kayitNo}`, tur: "muvekkil-yok", sinif: "veri", baslik: "Dosyanın müvekkili bulunamadı", alt: `${d.kayitNo} → ${d.muvekkilNo}`, dosya: d.kayitNo, dugmeler: [{ etiket: "Müvekkili değiştir", komut: "dosyaAlanDuzenle" }] }, d.sorumlu);
  }
  for (const b of v.bekleyenler) {
    if (b.durum === "cakisma") ekle({ id: `tablo-degisti:${b.id}`, tur: "tablo-degisti", sinif: "veri", baslik: `Tabloda değişti: ${b.alan}`, alt: b.kayitNo, dugmeler: [{ etiket: "Benimkini yaz", komut: "benimkiniYaz" }, { etiket: "Tablodakini koru", komut: "tablodakiniKoru" }] });
    else if (b.durum === "takildi") ekle({ id: `bekleyen-takildi:${b.id}`, tur: "bekleyen-takildi", sinif: "veri", baslik: "Yazılamayan değişiklik", alt: `${b.kayitNo} · ${b.alan}`, dugmeler: [{ etiket: "Listeyi aç", git: "ayarlar" }, { etiket: "Vazgeç", komut: "bekleyenVazgec" }] });
  }
  for (const x of v.pasifler) ekle({ id: `satir-silindi:${x.kayitNo}`, tur: "satir-silindi", sinif: "veri", baslik: "Tabloda satır silindi · kayıt pasife alındı", alt: x.kayitNo, dugmeler: [{ etiket: "Pasif kalsın" }, { etiket: "Geri getir", komut: "kayitGeriGetir" }] });
  const sorunBaslik = { numara_yok: ["numara-yok", "Kayıt numarası olmayan satır"], numara_iki_kez: ["numara-iki-kez", "Aynı kayıt no iki kez var"], baslik_sorunu: ["baslik-sorunu", "Tablo başlıklarında sorun"], okunamadi: ["okunamadi", "Tabloda okunamayan değer"] } as const;
  for (const s of v.sorunlar) {
    const [tur, baslik] = sorunBaslik[s.tur];
    ekle({ id: `${tur}:${s.sekme}:${s.kayitNo ?? s.satir ?? ""}`, tur, sinif: "veri", baslik, alt: `${s.yer} · ${s.sekme}${s.satir ? ` · satır ${s.satir}` : ""}`, yer: { sekme: s.sekme, ...(s.satir ? { satir: s.satir } : {}) }, dugmeler: [{ etiket: "Tabloda aç", git: "tablo" }] });
  }
  const ayni = new Map<string, typeof v.muvekkiller>();
  for (const m of v.muvekkiller.filter((x) => x.aktif)) ayni.set(m.ad.toLocaleLowerCase("tr"), [...(ayni.get(m.ad.toLocaleLowerCase("tr")) ?? []), m]);
  for (const [, grup] of ayni) {
    const a = grup[0];
    const b = grup[1];
    if (a && b && !a.farkli.includes(b.kayitNo) && !b.farkli.includes(a.kayitNo)) ekle({ id: `ayni-muvekkil:${a.kayitNo}:${b.kayitNo}`, tur: "ayni-muvekkil", sinif: "veri", baslik: "Olası aynı müvekkil", alt: `${a.kayitNo} · ${b.kayitNo} · ${a.ad}`, dugmeler: [{ etiket: "Farklı kişiler", komut: "farkliKisiler" }, { etiket: "Birleştir", komut: "muvekkilBirlestir" }] });
  }
  return cikti.sort((x, y) => (x.sinif === y.sinif ? 0 : x.sinif === "isim" ? -1 : 1) || SIRA.indexOf(x.tur) - SIRA.indexOf(y.tur));
}

export interface Kutucuk {
  sayi: number;
  alt: string;
  ton: "notr" | "uyari" | "hata";
}

export function kutucuklar(v: BugunVeri, p: Parametre): { bugun: Kutucuk; sure14: Kutucuk; gorev: Kutucuk; kararBekleyen: Kutucuk } {
  const { gun, saat } = yerel(p.simdi);
  const a = ajanda(v, p);
  const siradaki = a.bugun.find((s) => s.saat !== "" && s.saat >= saat);
  const sureler = bugunSureleri(v, p).filter((s) => s.kalanGun <= 14);
  const gorevler = v.gorevler.filter((g) => !kapali(g.durum) && g.tur !== "Toplantı" && gorunur(v, p, g.sorumlu, g.dosya));
  const kutu = gelenKutusu(v, p);
  const isim = kutu.filter((k) => k.sinif === "isim").length;
  const yakin = sureler[0];
  return {
    bugun: { sayi: a.bugun.length, alt: siradaki ? `${siradaki.saat} ${siradaki.baslik}` : "Kalan kayıt yok", ton: "notr" },
    sure14: { sayi: sureler.length, alt: yakin ? `en yakın ${trGun(yakin.guvenliSonGun || yakin.sonGun)} · ${yakin.baslik}` : "Açık süre yok", ton: yakin && yakin.kalanGun <= 3 ? "hata" : "notr" },
    gorev: { sayi: gorevler.length, alt: gorevler.some((g) => g.son === gun) ? `${gorevler.filter((g) => g.son === gun).length} tanesi bugün` : "bugün yok", ton: "notr" },
    kararBekleyen: { sayi: kutu.length, alt: `${isim} iş · ${kutu.length - isim} veri`, ton: kutu.length > 0 ? "uyari" : "notr" },
  };
}
