import type { Kurus } from "../../../cekirdek/para";
import { hataMetni } from "../../../cekirdek/hata";
import { hesapMi, sureHesapla, adimMetni } from "../../../cekirdek/sure";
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

export function vergiGecikme(g: VergiGecikmeGirdi): Hesap {
  if (g.ana <= 0) return red("Vergi ya da amme alacağı sıfırdan büyük olmalıdır.");
  if (g.odeme <= g.vade) return red("Ödeme tarihi vadeden sonra olmalıdır.");
  const { ay, gun } = ayVeGun(g.vade, g.odeme);
  const oran = g.tur === "zam-yari" ? g.oran / 2 : g.oran;
  const faizGunu = g.tur === "faiz" ? 0 : gun;
  const tutar = (yarimUzak(BigInt(g.ana) * BigInt(Math.round(oran)) * BigInt(30 * ay + faizGunu), 3_000_000n) ?? 0) as Kurus;
  const toplam = (g.ana + tutar) as Kurus;
  const ad = g.tur === "faiz" ? "Gecikme faizi" : "Gecikme zammı";
  const kural = g.tur === "faiz" ? "VUK m.112/3" : "6183 sayılı Kanun m.51";
  const satirlar: Satir[] = [
    { ne: `Vade ${trTarih(g.vade)}, ödeme ${trTarih(g.odeme)}: ${ay} tam ay${gun ? ` ve ${gun} gün` : ""}`, kural },
    g.tur === "faiz" ? { ne: `Ay kesirleri nazara alınmaz: yalnız ${ay} ay hesaplanır; aylık oran ${yuzdeMetni(g.oran)}`, kural: "VUK m.112/3" } : { ne: `Ay kesirleri günlük hesaplanır: ${ay} ay + ${gun} gün ÷ 30; aylık oran ${yuzdeMetni(oran)}${g.tur === "zam-yari" ? " (ceza mahiyetinde amme alacağında oranın yarısı)" : ""}`, kural },
    { ne: `${tlMetni(g.ana)} × ${yuzdeMetni(oran)} × (${ay}${faizGunu ? ` + ${gun}/30` : ""}) = ${tlMetni(tutar)}` },
    { ne: `Alacak ve ${ad.toLowerCase()} toplamı ${tlMetni(toplam)}` },
  ];
  return cikti({
    sonuc: { baslik: ad, buyuk: tlMetni(tutar), alt: `Toplam ${tlMetni(toplam)}`, kalemler: [{ ad: "Asıl alacak", deger: tlMetni(g.ana) }, { ad, deger: tlMetni(tutar) }, { ad: "Toplam", deger: tlMetni(toplam) }] },
    satirlar,
    dayanak: [g.tur === "faiz" ? "213 sayılı VUK m.112/3 (6183 sayılı Kanuna göre gecikme zammı oranında gecikme faizi)" : "6183 sayılı Kanun m.51 (gecikme zammı)", "Gecikme zammı oranları tablosu"],
    uyarilar: [
      "Aylık oran dönem içinde değiştiyse her dönemi ayrı hesaplayıp toplayın; araç tek bir aylık oran uygular.",
      "Bileşik faiz usulü uygulanan dönemler ve asgari tutar bu hesaba katılmamıştır.",
    ],
    deger: { ay, gun, tutar, toplam },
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
      ["zam-yari", "Ceza mahiyetinde alacakta gecikme zammı (oranın yarısı)"],
      ["faiz", "Gecikme faizi (VUK m.112, ay kesri sayılmaz)"],
    ]),
    PARA("ana", "Vergi ya da amme alacağı"),
    TARIH("vade", "Vade tarihi"),
    TARIH("odeme", "Ödeme tarihi"),
    TABLO_ORAN("oran", "Aylık gecikme zammı oranı (%)", "gecikme-zammi", "Gecikme zammı", "6183 aylık oran"),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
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

/** VUK m.376: when the tax and the other half of the penalty are paid in time, half of the penalty is cancelled. */
export function vergiCezasiIndirimi(g: VergiCezasiGirdi): Hesap {
  if (g.vergi < 0 || g.ceza <= 0) return red("Ceza tutarı sıfırdan büyük olmalıdır.");
  const indirim = (Math.floor(g.ceza / 2)) as Kurus;
  const odenecekCeza = (g.ceza - indirim) as Kurus;
  const toplam = (g.vergi + odenecekCeza) as Kurus;
  const bildirimSon = gunEkle(g.tebligat, 30);
  const satirlar: Satir[] = [
    { ne: `İhbarname tebliği ${trTarih(g.tebligat)}; ödeme isteği tebliğden itibaren otuz gün içinde vergi dairesine bildirilir → son gün ${trTarih(bildirimSon)}`, kural: "VUK m.376/1" },
    { ne: `Kesilen ceza ${tlMetni(g.ceza)}; yarısı ${tlMetni(indirim)} indirilir → ödenecek ceza ${tlMetni(odenecekCeza)}`, kural: "VUK m.376/1" },
    { ne: `Ödenecek: vergi ${tlMetni(g.vergi)} + ceza ${tlMetni(odenecekCeza)} = ${tlMetni(toplam)} (gecikme faizi hariç)`, kural: "VUK m.376" },
  ];
  const kalemler = [{ ad: "Kesilen ceza", deger: tlMetni(g.ceza) }, { ad: "İndirim", deger: tlMetni(indirim) }, { ad: "Ödenecek ceza", deger: tlMetni(odenecekCeza) }, { ad: "Vergi ve ceza toplamı", deger: tlMetni(toplam) }];
  if (g.vade) {
    const teminatSon = ayEkle(g.vade, 3);
    satirlar.push({ ne: `Vade ${trTarih(g.vade)}; ödeme vadesinde ya da teminat gösterilmişse vade bitiminden üç ay içinde yapılır → ${trTarih(teminatSon)}`, kural: "VUK m.376/1" });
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
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return idariDavaSuresi({ tur: d.sec("tur") as IdariDavaTuru, tebligat: d.tarih("tebligat"), uets: d.evet("uets"), bugun: "1900-01-01" });
  },
};

