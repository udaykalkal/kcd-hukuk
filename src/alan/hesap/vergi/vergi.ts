import { gecikmeAyGun, gunlukZamKatsayisi } from "./gecikmeDonemi";
import type { Kurus } from "../../../cekirdek/para";
import { hataMetni } from "../../../cekirdek/hata";
import { adimMetni, hesapMi, kapali, sureHesapla, TATIL_VERISI } from "../../../cekirdek/sure";
import { ayEkle, cikti, gunEkle, gunFarki, oku, red, tlMetni, trTarih, yarimUzak, yuzdeMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { PARA, SECIM, TABLO_ORAN, TARIH } from "../ortakDiger";

// ---------------------------------------------------------------- gecikme zammı ve faizi

export type GecikmeTuru = "zam" | "zam-yari" | "faiz";

export interface VergiGecikmeGirdi {
  tur: GecikmeTuru;
  ana: Kurus;
  vade: string;
  odeme: string;
  /** Aylık oran, yüzde binde. */
  oran: number;
}

/** Full months from `bas` up to `bit`, and the days left over. */
export function ayVeGun(bas: string, bit: string): { ay: number; gun: number } {
  let ay = 0;
  while (ayEkle(bas, ay + 1) <= bit) ay++;
  return { ay, gun: gunFarki(ayEkle(bas, ay), bit) };
}

/**
 * 6183 m.51: whole months at the monthly rate; the part of a month is charged by the day. The daily rate is monthly ÷ 30 cut to six
 * decimals with the sixth digit rounded up when anything follows (Tahsilat Genel Tebliği Seri No: 430, RG 15.01.2004: 3,5 % → 0,001167).
 * A part of exactly thirty days counts as a whole month (same Tebliğ). VUK m.112/3 gecikme faizi: part months are not counted.
 * `zam-yari`: the rate is halved for penalty-type claims imposed by courts (6183 m.51/1); VUK 213 tax penalties take the full rate.
 */
export function vergiGecikme(g: VergiGecikmeGirdi): Hesap {
  if (!Number.isSafeInteger(g.oran) || g.oran < 0) return red("Aylık oran geçersiz.");
  if (g.ana <= 0) return red("Vergi ya da amme alacağı sıfırdan büyük olmalıdır.");
  if (g.odeme <= g.vade) return red("Ödeme tarihi vadeden sonra olmalıdır.");
  if (g.tur !== "faiz" && g.vade < "2004-01-02") return red("02.01.2004 öncesinde başlayan gecikmeler için dönem mevzuatını inceleyin.");
  const { ay: tamAy, gun: kesir } = g.tur === "faiz" ? ayVeGun(g.vade, g.odeme) : gecikmeAyGun(g.vade, g.odeme);
  const ay = g.tur !== "faiz" && kesir >= 30 ? tamAy + 1 : tamAy;
  const gun = kesir >= 30 && g.tur !== "faiz" ? 0 : kesir;
  const oran = g.tur === "zam-yari" ? g.oran / 2 : g.oran;
  const bolen = g.tur === "zam-yari" ? 2n : 1n;
  const gunluk = gunlukZamKatsayisi(g.oran, g.tur === "zam-yari");
  const aylikK = yarimUzak(BigInt(g.ana) * BigInt(g.oran) * BigInt(ay), 100_000n * bolen) as Kurus | null;
  const gunlukK = g.tur === "faiz" ? (0 as Kurus) : (yarimUzak(BigInt(g.ana) * gunluk * BigInt(gun), 1_000_000n) as Kurus | null);
  if (aylikK === null || gunlukK === null || !Number.isSafeInteger(g.ana + aylikK + gunlukK)) return red("Toplam tutar hesap sınırını aşıyor.");
  const hesaplanan = aylikK + gunlukK;
  const tutar = (g.tur === "faiz" ? hesaplanan : Math.max(100, hesaplanan)) as Kurus;
  const toplam = (g.ana + tutar) as Kurus;
  const ad = g.tur === "faiz" ? "Gecikme faizi" : "Gecikme zammı";
  const kural = g.tur === "faiz" ? "VUK m.112/3" : "6183 sayılı Kanun m.51";
  const gunlukMetin = `0,${String(gunluk).padStart(6, "0")}`;
  const satirlar: Satir[] = [
    { ne: `Vade ${trTarih(g.vade)}, ödeme ${trTarih(g.odeme)}: ${tamAy} tam ay${kesir ? ` ve ${kesir} gün` : ""} (ödeme günü dahil, vade günü hariç)`, kural },
    g.tur === "faiz" ? { ne: `Ay kesirleri nazara alınmaz: yalnız ${ay} ay hesaplanır; aylık oran ${yuzdeMetni(g.oran)}`, kural: "VUK m.112/3" } : { ne: `Tam aylar aylık oranla, ay kesri günlük oranla (aylık oran ÷ 30, altı basamak, yukarı yuvarlanmış = ${gunlukMetin}); otuz günlük kesir tam aydır; aylık oran ${yuzdeMetni(oran)}${g.tur === "zam-yari" ? " (mahkemece verilen ceza mahiyetindeki alacakta oranın yarısı)" : ""}`, kural: "6183 m.51; Tahsilat Genel Tebliği Seri No: 430" },
    g.tur === "faiz" ? { ne: `${tlMetni(g.ana)} × ${yuzdeMetni(oran)} × ${ay} = ${tlMetni(tutar)}` } : { ne: `${tlMetni(g.ana)} × ${yuzdeMetni(oran)} × ${ay} ay = ${tlMetni(aylikK)}${gun ? `; ${tlMetni(g.ana)} × ${gunlukMetin} × ${gun} gün = ${tlMetni(gunlukK)}` : ""}; hesaplanan ${tlMetni(hesaplanan as Kurus)}` },
    ...(hesaplanan !== tutar ? [{ ne: "Asgari gecikme zammı 1,00 TL uygulandı.", kural: "6183 m.51/2" }] : []),
    { ne: `Alacak ve ${ad.toLowerCase()} toplamı ${tlMetni(toplam)}` },
  ];
  return cikti({
    sonuc: { baslik: ad, buyuk: tlMetni(tutar), alt: `Toplam ${tlMetni(toplam)}`, kalemler: [{ ad: "Asıl alacak", deger: tlMetni(g.ana) }, { ad, deger: tlMetni(tutar) }, { ad: "Toplam", deger: tlMetni(toplam) }] },
    satirlar,
    dayanak: [g.tur === "faiz" ? "213 sayılı VUK m.112/3 (6183 sayılı Kanuna göre gecikme zammı oranında gecikme faizi)" : "6183 sayılı Kanun m.51 (gecikme zammı)", "Gecikme zammı oranları tablosu"],
    uyarilar: [
      "Vergi ziyaı cezası gibi VUK cezalarına tam oran uygulanır; yarı oran yalnız mahkemelerin verdiği ceza mahiyetindeki amme alacakları içindir (6183 m.51/1).",
      "Tek oranlı hesap. Dönem içinde oran değişiyorsa tam oranlı gecikme zammı için dönemli Kamu alacağında gecikme zammı hesabını kullanın. Yarı oranlı alacakta veya VUK gecikme faizinde birden fazla oran bu formda hesaplanmaz.",
      "Bileşik faiz usulü uygulanan dönemler kapsama girmez.",
    ],
    deger: { ay: tamAy, gun: kesir, tutar, toplam },
  });
}

export const gecikmeTanim: HesapTanim = {
  id: "vergigecikme",
  grup: "Vergi ve idare",
  ad: "Vergi gecikme zammı ve faizi",
  ne: "Vadeden ödemeye ay ve gün esaslı gecikme zammı, ay esaslı gecikme faizi.",
  alanlar: [
    SECIM("tur", "Hesap", [
      ["zam", "Gecikme zammı (6183 m.51)"],
      ["zam-yari", "Mahkemece verilen ceza mahiyetindeki alacakta gecikme zammı (oranın yarısı)"],
      ["faiz", "Gecikme faizi (VUK m.112, ay kesri sayılmaz)"],
    ]),
    PARA("ana", "Vergi ya da amme alacağı"),
    TARIH("vade", "Vade tarihi"),
    TARIH("odeme", "Ödeme tarihi"),
    { ad: "oranDegisti", etiket: "Vadeden ödemeye aylık oran değişti", tur: "evet" },
    TABLO_ORAN("oran", "Aylık gecikme zammı oranı (%)", "gecikme-zammi", "Gecikme zammı", "6183 aylık oran"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    if (d.evet("oranDegisti")) return red(d.sec("tur") === "zam" ? "Kamu alacağında gecikme zammı hesabını açın; oran değişiklikleri dönem tablosundan uygulanır." : "Bu form tek oranlıdır. Yarı oranlı zam ve VUK faizi için değişen dönem oranları ayrıca hesaplanmalıdır.");
    return vergiGecikme({ tur: d.sec("tur") as GecikmeTuru, ana: d.para("ana"), vade: d.tarih("vade"), odeme: d.tarih("odeme"), oran: d.sayi("oran") });
  },
};

// ---------------------------------------------------------------- vergi cezasında indirim (VUK m.376)

export interface VergiCezasiGirdi {
  vergi: Kurus;
  /** Vergi ziyaı cezası ya da özel usulsüzlük cezası, kuruş. */
  ceza: Kurus;
  tebligat: string;
  vade?: string | undefined;
}

/** VUK m.18: a period that ends on a day off (Saturday, Sunday, a holiday) ends on the next working day. */
function isGunuSon(iso: string): string {
  let g = iso;
  for (let i = 0; i < 10 && kapali(g, TATIL_VERISI); i++) g = gunEkle(g, 1);
  return g;
}

/** The last working day on or before `iso`: the cautious day when the nominal last day is a day off (2.15). */
function guvenliGun(iso: string): string {
  let g = iso;
  for (let i = 0; i < 10 && kapali(g, TATIL_VERISI); i++) g = gunEkle(g, -1);
  return g;
}

/**
 * VUK m.18 covers every period written in a tax law: a last day that is a day off moves to the next working day. The
 * nominal day and the cautious day (the last working day before it) are shown too, so the lawyer can act on the safe side.
 */
function sonGunSatirlari(ne: string, nominal: string, kural: string): { ne: string; kural: string }[] {
  const tasinan = isGunuSon(nominal);
  if (tasinan === nominal) return [{ ne: `${ne} → son gün ${trTarih(nominal)}`, kural }];
  return [
    { ne: `${ne} → son gün ${trTarih(tasinan)} (süre sonu ${trTarih(nominal)} tatile denk geldi; VUK m.18 ile ilk iş gününe kayar)`, kural: `${kural} · VUK m.18` },
    { ne: `Güvenli gün: ${trTarih(guvenliGun(nominal))}. Cumartesi resmî tatil sayılmayabilir; işlemi güvenli güne kadar yapın.`, kural: "VUK m.18" },
  ];
}

/** VUK m.376: when the tax and the other half of the penalty are paid in time, half of the penalty is cancelled. */
export function vergiCezasiIndirimi(g: VergiCezasiGirdi): Hesap {
  if (g.vergi < 0 || g.ceza <= 0) return red("Ceza tutarı sıfırdan büyük olmalıdır.");
  const indirim = (Math.floor(g.ceza / 2)) as Kurus;
  const odenecekCeza = (g.ceza - indirim) as Kurus;
  const toplam = (g.vergi + odenecekCeza) as Kurus;
  const satirlar: Satir[] = [
    ...sonGunSatirlari(`İhbarname tebliği ${trTarih(g.tebligat)}; ödeme isteği tebliğden itibaren otuz gün içinde vergi dairesine bildirilir`, gunEkle(g.tebligat, 30), "VUK m.376/1"),
    { ne: `Kesilen ceza ${tlMetni(g.ceza)}; yarısı ${tlMetni(indirim)} indirilir → ödenecek ceza ${tlMetni(odenecekCeza)}`, kural: "VUK m.376/1" },
    { ne: `Ödenecek: vergi ${tlMetni(g.vergi)} + ceza ${tlMetni(odenecekCeza)} = ${tlMetni(toplam)} (gecikme faizi hariç)`, kural: "VUK m.376" },
  ];
  const kalemler = [{ ad: "Kesilen ceza", deger: tlMetni(g.ceza) }, { ad: "İndirim", deger: tlMetni(indirim) }, { ad: "Ödenecek ceza", deger: tlMetni(odenecekCeza) }, { ad: "Vergi ve ceza toplamı", deger: tlMetni(toplam) }];
  if (g.vade) {
    const teminatSon = isGunuSon(ayEkle(g.vade, 3));
    satirlar.push(...sonGunSatirlari(`Vade ${trTarih(g.vade)}; ödeme vadesinde ya da teminat gösterilmişse vade bitiminden üç ay içinde yapılır`, ayEkle(g.vade, 3), "VUK m.376/1"));
    kalemler.push({ ad: "Teminatlı ödeme için son gün", deger: trTarih(teminatSon) });
  }
  return cikti({
    sonuc: { baslik: "Vergi cezasında indirim", buyuk: tlMetni(indirim), alt: `Ödenecek ceza ${tlMetni(odenecekCeza)} · vergi ve ceza ${tlMetni(toplam)}`, kalemler },
    satirlar,
    dayanak: ["213 sayılı VUK m.376 (cezalarda indirim)"],
    uyarilar: [
      "Ödeneceği bildirilen vergi ve ceza süresinde ödenmez ya da dava açılırsa indirimden yararlanılamaz.",
      "Yasa metni vergi ziyaı, usulsüzlük ve özel usulsüzlük cezalarını kapsar; kaçakçılık cezalarında ve uzlaşma ile pişmanlık hâllerinde farklı kurallar vardır.",
      "Gecikme faizi hesaba katılmamıştır; ayrıca hesaplanır.",
    ],
    deger: { indirim, odenecekCeza, toplam },
  });
}

export const vergiCezasiTanim: HesapTanim = {
  id: "vergicezasi",
  grup: "Vergi ve idare",
  ad: "Vergi cezasında indirim",
  ne: "VUK m.376 uyarınca kesilen cezanın yarısının indirimi ve ödeme tarihleri.",
  alanlar: [
    PARA("vergi", "Tarh edilen vergi"),
    PARA("ceza", "Kesilen vergi ziyaı ya da usulsüzlük cezası"),
    TARIH("tebligat", "İhbarnamenin tebliğ tarihi"),
    TARIH("vade", "Ödeme vadesi", { istege: true, not: "Girilirse teminatlı ödeme tarihi de gösterilir" }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return vergiCezasiIndirimi({ vergi: d.para("vergi"), ceza: d.para("ceza"), tebligat: d.tarih("tebligat"), vade: d.tarihO("vade") });
  },
};

// ---------------------------------------------------------------- idari dava açma süreleri (İYUK m.7)

export type IdariDavaTuru = "idare" | "vergi";

export interface IdariDavaGirdi {
  tur: IdariDavaTuru;
  tebligat: string;
  uets: boolean;
  bugun: string;
}

/** İYUK m.7: sixty days at the idare mahkemesi and Danıştay, thirty days at the vergi mahkemesi, from the day after the notice; the day is moved by holidays and the adli tatil. */
export function idariDavaSuresi(g: IdariDavaGirdi): Hesap {
  const s = sureHesapla({ kuralId: g.tur === "vergi" ? "iyuk_vergi" : "iyuk_dava", baslangic: g.tebligat, tebligat: g.uets ? "uets" : "fiziki", bugun: g.bugun });
  if (!hesapMi(s)) return red(hataMetni(s.kod, s.p));
  const sure = g.tur === "vergi" ? "30 gün" : "60 gün";
  return cikti({
    sonuc: {
      baslik: "Dava açma süresi",
      buyuk: trTarih(s.kanuni),
      alt: `${g.tur === "vergi" ? "Vergi mahkemesi" : "İdare mahkemesi"}: ${sure}${s.guvenli !== s.kanuni ? ` · güvenli gün ${trTarih(s.guvenli)}` : ""}`,
      kalemler: [{ ad: "Son gün", deger: trTarih(s.kanuni) }, ...(s.guvenli !== s.kanuni ? [{ ad: "Güvenli gün", deger: trTarih(s.guvenli) }] : [])],
    },
    satirlar: s.adimlar.map((a) => ({ ne: adimMetni(a), kural: "İYUK m.7" })),
    dayanak: [`2577 sayılı İYUK m.7 (dava açma süresi ${sure}), m.8`],
    uyarilar: s.uyarilar.map((u) => hataMetni(u.kod, u.p ?? {})),
    deger: {},
  });
}

export const idariDavaTanim: HesapTanim = {
  id: "idaridava",
  grup: "Vergi ve idare",
  ad: "İdari dava açma süreleri",
  ne: "İdare ve vergi mahkemesinde dava açma süresinin son günü.",
  alanlar: [
    SECIM("tur", "Mahkeme", [["idare", "İdare mahkemesi ya da Danıştay (60 gün)"], ["vergi", "Vergi mahkemesi (30 gün)"]]),
    TARIH("tebligat", "Tebliğ ya da bildirim tarihi"),
    { ad: "uets", etiket: "Elektronik tebligat (UETS)", tur: "evet", not: "Evet ise tebliğ, adrese ulaşmanın beşinci günü sayılır" },
  ],
  hesapla(g, _aylik, bugun) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    // today is the lawyer's own, given by the page; without it the day of service stands in, so no past-due warning is invented
    return idariDavaSuresi({ tur: d.sec("tur") as IdariDavaTuru, tebligat: d.tarih("tebligat"), uets: d.evet("uets"), bugun: bugun ?? d.tarih("tebligat") });
  },
};

