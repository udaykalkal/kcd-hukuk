import { sonucYok } from "../gizli";
import type { Kurus } from "../../../cekirdek/para";
import { ayEkle, cikti, gunEkle, gunFarki, oku, red, tlMetni, trTarih, yilEkle, yuzdeAl, yuzdeMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";
import { ORAN, PARA, SECIM, TABLO_ORAN, TARIH } from "../ortakDiger";

// ---------------------------------------------------------------- kira artışı

export interface KiraArtisiGirdi {
  mevcut: Kurus;
  yenileme: string;
  /** TÜFE on iki aylık ortalamalara göre değişim, yüzde binde. */
  tufe: number;
  /** Sözleşmedeki artış oranı, yüzde binde. */
  sozlesme?: number | undefined;
}

/** TBK m.344: the new rent may not rise more than the twelve-month TÜFE average change. */
export function kiraArtisi(g: KiraArtisiGirdi): Hesap {
  if (g.mevcut <= 0) return red("Mevcut kira bedeli sıfırdan büyük olmalıdır.");
  const satirlar: Satir[] = [{ ne: `Yenileme tarihi ${trTarih(g.yenileme)}; önceki kira yılının TÜFE on iki aylık ortalamalara göre değişimi ${yuzdeMetni(g.tufe)}`, kural: "TBK m.344/1" }];
  let oran = g.tufe;
  const uyarilar = [
    "Üst sınır yalnız TÜFE oranıdır; hâkim hakkaniyete göre daha düşük bir artış belirleyebilir (TBK m.344/2).",
    "Yabancı para ile kararlaştırılan kira beş yıl geçmedikçe değiştirilemez (TBK m.344/4).",
  ];
  // TBK geçici m.1 (7409 sayılı Kanun, RG 08.06.2022; 7456 sayılı Kanunla uzatıldı): konut kiralarında yenileme tarihi 11.06.2022 ile 01.07.2024 arasındaysa artış %25'i de aşamaz.
  if (g.yenileme >= "2022-06-11" && g.yenileme <= "2024-07-01") {
    uyarilar.push("Bu yenileme tarihi için konut kiralarında geçici %25 sınırı vardı (TBK geçici madde 1, 7409 ve 7456 sayılı Kanunlar; 11.06.2022 – 01.07.2024): konut ise artış TÜFE oranını ve %25'i aşamaz. Bu hesap yalnız TÜFE sınırını uygular; konutsa sonucu %25 ile karşılaştırın. Sınırın son gününe rastlayan yenilemeyi ayrıca denetleyin.");
  }
  if (g.sozlesme !== undefined) {
    if (g.sozlesme > g.tufe) {
      satirlar.push({ ne: `Sözleşmedeki artış oranı ${yuzdeMetni(g.sozlesme)} TÜFE oranından yüksek: geçerli olan üst sınır ${yuzdeMetni(g.tufe)}`, kural: "TBK m.344/1" });
      uyarilar.push("Sözleşmedeki oran TÜFE sınırını aştığından aşan kısım geçersizdir.");
    } else {
      oran = g.sozlesme;
      satirlar.push({ ne: `Sözleşmedeki artış oranı ${yuzdeMetni(g.sozlesme)} TÜFE sınırının altında: sözleşme oranı uygulanır`, kural: "TBK m.344/1" });
    }
  }
  const artis = yuzdeAl(g.mevcut, oran) ?? (0 as Kurus);
  const yeni = (g.mevcut + artis) as Kurus;
  satirlar.push({ ne: `Artış ${tlMetni(g.mevcut)} × ${yuzdeMetni(oran)} = ${tlMetni(artis)}` });
  satirlar.push({ ne: `Yeni kira ${tlMetni(g.mevcut)} + ${tlMetni(artis)} = ${tlMetni(yeni)}` });
  return cikti({
    sonuc: {
      baslik: "Yeni kira bedeli",
      buyuk: tlMetni(yeni),
      alt: `Artış ${yuzdeMetni(oran)} · ${tlMetni(artis)}`,
      kalemler: [
        { ad: "Mevcut kira", deger: tlMetni(g.mevcut) },
        { ad: "Artış", deger: tlMetni(artis) },
        { ad: "Yeni kira", deger: tlMetni(yeni) },
      ],
    },
    satirlar,
    dayanak: ["6098 sayılı TBK m.344 (kira bedelinin belirlenmesi)", "TÜFE on iki aylık ortalama değişimi tablosu"],
    uyarilar,
    deger: { mevcut: g.mevcut, artis, yeni, oran },
  });
}

export const kiraArtisiTanim: HesapTanim = {
  id: "kiraartisi",
  grup: "Kira ve taşınmaz",
  ad: "Kira artışı",
  ne: "Yenilenen kira dönemi için TÜFE on iki aylık ortalama sınırıyla yeni kira.",
  alanlar: [
    PARA("mevcut", "Mevcut aylık kira"),
    TARIH("yenileme", "Yenileme tarihi (yeni kira yılının başı)"),
    TABLO_ORAN("tufe", "TÜFE on iki aylık ortalama değişimi (%)", "tufe-ortalama", "TÜFE on iki aylık ortalama değişimi", "Oran", { tablo: { ad: "tufe-ortalama", baslik: "TÜFE on iki aylık ortalama değişimi", deger: "Oran", donem: "yenileme" } }),
    ORAN("sozlesme", "Sözleşmedeki artış oranı (%)", { istege: true, not: "Sözleşmede oran varsa girin; TÜFE sınırını aşamaz" }),
    SECIM("kiraTuru", "Kiralananın türü (yalnız 11.06.2022 – 01.07.2024 yenilemelerinde)", [["sec", "Seçin"], ["konut", "Konut"], ["diger", "İşyeri ya da diğer"]], { varsayilan: "sec" }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    // F07: in this window a home's increase was capped at 25 %, which the calculation does not apply
    const yenileme = d.tarih("yenileme");
    const oran = Math.min(d.sayi("tufe"), d.sayiO("sozlesme") ?? d.sayi("tufe"));
    if (yenileme >= "2022-06-11" && yenileme <= "2024-07-01" && oran > 25_000 && d.sec("kiraTuru") !== "diger") {
      if (d.sec("kiraTuru") !== "konut") return red("Bu yenileme tarihi için kiralananın türünü seçin: konutlarda artış %25 ile sınırlıydı.");
      return sonucYok("Bu yenileme tarihinde konut kiralarında artış %25 ile sınırlıydı; bu hesap o sınırı uygulamıyor.");
    }
    return kiraArtisi({ mevcut: d.para("mevcut"), yenileme: d.tarih("yenileme"), tufe: d.sayi("tufe"), sozlesme: d.sayiO("sozlesme") });
  },
};

// ---------------------------------------------------------------- beş yıl sonrası kira tespiti

export interface KiraTespitiGirdi {
  baslangic: string;
  yenileme: string;
  mevcut: Kurus;
  emsal: Kurus;
  tufe: number;
}

/** TBK m.344/3: after five years the court decides on the emsal rent and fairness; the TÜFE rule is no longer a ceiling. */
export function kiraTespiti(g: KiraTespitiGirdi): Hesap {
  if (g.mevcut <= 0 || g.emsal <= 0) return red("Mevcut kira ve emsal kira sıfırdan büyük olmalıdır.");
  if (g.yenileme <= g.baslangic) return red("Yenileme tarihi kira başlangıcından sonra olmalıdır.");
  const besYil = yilEkle(g.baslangic, 5);
  const gecti = g.yenileme >= besYil;
  const tufeli = (g.mevcut + (yuzdeAl(g.mevcut, g.tufe) ?? 0)) as Kurus;
  const fark = (g.emsal - g.mevcut) as Kurus;
  const oran = g.mevcut > 0 ? Math.round((fark / g.mevcut) * 100000) : 0;
  const talep = (gecti ? g.emsal : (Math.min(g.emsal, tufeli) as Kurus)) as Kurus;
  const satirlar: Satir[] = [
    { ne: `Kira başlangıcı ${trTarih(g.baslangic)}; beş yıl ${trTarih(besYil)} tarihinde dolar. Yenileme ${trTarih(g.yenileme)}: ${gecti ? "beş yıl geçmiştir" : "beş yıl henüz dolmamıştır"}`, kural: "TBK m.344/3" },
    { ne: `TÜFE sınırıyla artırılmış kira ${tlMetni(g.mevcut)} × (1 + ${yuzdeMetni(g.tufe)}) = ${tlMetni(tufeli)}`, kural: "TBK m.344/1" },
    { ne: `Emsal kira ${tlMetni(g.emsal)}; mevcut kiradan fark ${fark >= 0 ? "" : "−"}${tlMetni(Math.abs(fark) as Kurus)} (${yuzdeMetni(Math.abs(oran))}${fark < 0 ? " düşük" : ""})`, kural: "TBK m.344/3" },
    gecti
      ? { ne: `Beş yıldan sonra TÜFE sınırı aranmaz; hâkim TÜFE değişimini, kiralananın durumunu ve emsal kirayı birlikte değerlendirir → talep edilebilecek bedel ${tlMetni(talep)}`, kural: "TBK m.344/3" }
      : { ne: `Beş yıl dolmadığından kira TÜFE sınırını aşamaz → en çok ${tlMetni(talep)}`, kural: "TBK m.344/1-2" },
  ];
  return cikti({
    sonuc: {
      baslik: "Kira tespiti",
      buyuk: tlMetni(talep),
      alt: gecti ? "Beş yıl geçmiş: emsal kira esas alınır" : "Beş yıl dolmadı: TÜFE sınırı uygulanır",
      kalemler: [
        { ad: "Mevcut kira", deger: tlMetni(g.mevcut) },
        { ad: "TÜFE sınırıyla artırılmış kira", deger: tlMetni(tufeli) },
        { ad: "Emsal kira", deger: tlMetni(g.emsal) },
        { ad: "Sonraki beş yıllık dönem", deger: trTarih(yilEkle(g.baslangic, 10)) },
      ],
    },
    satirlar,
    dayanak: ["6098 sayılı TBK m.344/3 (beş yıl sonrası kira bedelinin belirlenmesi)", "TÜFE on iki aylık ortalama değişimi tablosu"],
    uyarilar: [
      "Kira bedelini hâkim emsal kiralara, kiralananın durumuna ve hakkaniyete göre belirler; bilirkişi raporu bu sonuçtan farklı çıkabilir.",
      "Tespit davasında dava tarihi ve kira yılı başlangıcı ayrıca değerlendirilir; yenilenen dönemden sonraki her beş yılda yeniden tespit istenebilir.",
    ],
    deger: { tufeli, emsal: g.emsal, talep },
  });
}

export const kiraTespitiTanim: HesapTanim = {
  id: "kiratespiti",
  grup: "Kira ve taşınmaz",
  ad: "Beş yıl sonrası kira tespiti",
  ne: "Beş yıllık süre, TÜFE sınırı ve emsal kiraya göre talep edilebilecek kira.",
  alanlar: [
    TARIH("baslangic", "Kira sözleşmesinin başlangıcı"),
    TARIH("yenileme", "Yeni kira yılının başı"),
    PARA("mevcut", "Mevcut aylık kira"),
    PARA("emsal", "Emsal aylık kira (bilirkişi)"),
    TABLO_ORAN("tufe", "TÜFE on iki aylık ortalama değişimi (%)", "tufe-ortalama", "TÜFE on iki aylık ortalama değişimi", "Oran", { tablo: { ad: "tufe-ortalama", baslik: "TÜFE on iki aylık ortalama değişimi", deger: "Oran", donem: "yenileme" } }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return kiraTespiti({ baslangic: d.tarih("baslangic"), yenileme: d.tarih("yenileme"), mevcut: d.para("mevcut"), emsal: d.para("emsal"), tufe: d.sayi("tufe") });
  },
};

// ---------------------------------------------------------------- ecrimisil

export interface EcrimisilGirdi {
  baslangic: string;
  bitis: string;
  aylik: Kurus;
  /** Yıllık artış, yüzde binde. */
  artis?: number | undefined;
  /** Dava tarihi: five years back are claimed (TBK m.147). */
  dava?: string | undefined;
}

/** Ecrimisil for the whole months of an occupation (rent of the month, rising once a year) and the extra days at one thirtieth. */
export function ecrimisil(g: EcrimisilGirdi): Hesap {
  if (g.aylik <= 0) return red("Aylık ecrimisil bedeli sıfırdan büyük olmalıdır.");
  if (g.bitis < g.baslangic) return red("Bitiş tarihi başlangıç tarihinden önce olamaz.");
  let bas = g.baslangic;
  const satirlar: Satir[] = [];
  const uyarilar = ["Ecrimisil bedeli (rayiç kira) ve haksız işgalin sınırları bilirkişi ile belirlenir; bu araç girilen aylık bedeli dönemlere uygular.", "Zamanaşımı süresi ve başlangıcı konusunda yargı uygulaması ayrıca değerlendirilmelidir."];
  if (g.dava) {
    const sinir = yilEkle(g.dava, -5);
    if (sinir > bas) {
      satirlar.push({ ne: `Dava tarihi ${trTarih(g.dava)}: beş yıldan eski dönem (${trTarih(bas)} – ${trTarih(gunEkle(sinir, -1))}) zamanaşımına uğramıştır, hesaba alınmadı`, kural: "TBK m.147/1" });
      bas = sinir;
    }
    if (bas > g.bitis) return red("Tüm işgal dönemi dava tarihinden beş yıl öncesinde kaldığından zamanaşımına uğramıştır.");
  }
  let toplam = 0;
  let aylikSimdi = g.aylik as number;
  let ay = 0;
  let tamAy = 0;
  let sonGun = 0;
  const yillar: { yil: number; aylik: Kurus; ay: number; gun: number; tutar: Kurus }[] = [];
  const ekle = (aylikTutar: number, ayS: number, gunS: number, tutar: number, yilNo: number): void => {
    const son = yillar[yillar.length - 1];
    if (son && son.yil === yilNo) {
      son.ay += ayS;
      son.gun += gunS;
      son.tutar = (son.tutar + tutar) as Kurus;
    } else yillar.push({ yil: yilNo, aylik: aylikTutar as Kurus, ay: ayS, gun: gunS, tutar: tutar as Kurus });
  };
  for (;;) {
    const yilNo = Math.floor(ay / 12);
    if (ay > 0 && ay % 12 === 0 && g.artis !== undefined) aylikSimdi = aylikSimdi + (yuzdeAl(aylikSimdi as Kurus, g.artis) ?? 0);
    const sonraki = ayEkle(bas, ay + 1);
    const bitisDahil = gunEkle(g.bitis, 1);
    if (sonraki <= bitisDahil) {
      toplam += aylikSimdi;
      tamAy++;
      ekle(aylikSimdi, 1, 0, aylikSimdi, yilNo);
      ay++;
      continue;
    }
    const kalan = gunFarki(ayEkle(bas, ay), bitisDahil);
    if (kalan > 0) {
      const gunluk = Math.round((aylikSimdi * kalan) / 30);
      toplam += gunluk;
      sonGun = kalan;
      ekle(aylikSimdi, 0, kalan, gunluk, yilNo);
    }
    break;
  }
  for (const y of yillar) satirlar.push({ ne: `${y.yil + 1}. yıl: aylık ${tlMetni(y.aylik)} × ${y.ay} ay${y.gun ? ` + ${y.gun} gün (aylığın otuzda biri)` : ""} = ${tlMetni(y.tutar)}`, kural: "TBK m.49" });
  satirlar.push({ ne: `${trTarih(bas)} – ${trTarih(g.bitis)}: ${tamAy} tam ay${sonGun ? ` ve ${sonGun} gün` : ""}; toplam ${tlMetni(toplam as Kurus)}` });
  if (g.artis !== undefined) satirlar.splice(0, 0, { ne: `Her yıl aylık bedel ${yuzdeMetni(g.artis)} artırılır`, kural: "girilen oran" });
  return cikti({
    sonuc: { baslik: "Ecrimisil", buyuk: tlMetni(toplam as Kurus), alt: `${tamAy} ay${sonGun ? ` ${sonGun} gün` : ""}`, kalemler: yillar.map((y) => ({ ad: `${y.yil + 1}. yıl`, deger: tlMetni(y.tutar) })) },
    satirlar,
    dayanak: ["6098 sayılı TBK m.49 (haksız fiil), m.147/1 (beş yıllık zamanaşımı); ecrimisil ilkeleri Yargıtay uygulamasıdır"],
    uyarilar,
    deger: { toplam, tamAy, sonGun },
  });
}

export const ecrimisilTanim: HesapTanim = {
  id: "ecrimisil",
  grup: "Kira ve taşınmaz",
  ad: "Ecrimisil",
  ne: "İşgal süresi boyunca aylık bedellerin toplamı; yıllık artış ve beş yıllık zamanaşımı.",
  alanlar: [
    TARIH("baslangic", "İşgalin başlangıcı"),
    TARIH("bitis", "İşgalin sonu"),
    PARA("aylik", "Başlangıçtaki aylık ecrimisil bedeli"),
    ORAN("artis", "Yıllık artış oranı (%)", { istege: true, not: "Her işgal yılının başında bedele eklenir" }),
    TARIH("dava", "Dava tarihi", { istege: true, not: "Girilirse beş yıldan eski dönem hesaba alınmaz" }),
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return ecrimisil({ baslangic: d.tarih("baslangic"), bitis: d.tarih("bitis"), aylik: d.para("aylik"), artis: d.sayiO("artis"), dava: d.tarihO("dava") });
  },
};

// ---------------------------------------------------------------- tahliye süreleri

export type TahliyeTuru = "gereksinim" | "yeni-malik" | "iki-ihtar" | "taahhut" | "on-yil" | "temerrut";

export interface TahliyeGirdi {
  tur: TahliyeTuru;
  /** The day the rule starts from (end of term, acquisition, notice…), meaning depends on `tur`. */
  tarih: string;
  /** Kira başlangıcı, yalnız on yıllık uzama için. */
  kiraBaslangic?: string | undefined;
  /** Sözleşmenin ilk süresi, yıl (on yıllık uzama için). */
  ilkSure?: number | undefined;
  /** Bildirimin ya da ihtarın tarihi (yeni malik, on yıl, temerrüt). */
  bildirim?: string | undefined;
  /** Ödeme ihtarının süresi kira türüne bağlıdır (temerrüt, TBK m.315/2). Boşsa konut sayılır. */
  kiraTuru?: "konut" | "diger" | undefined;
}

/** Dates of the termination rules of TBK m.347–352 and m.315. */
export function tahliyeSureleri(g: TahliyeGirdi): Hesap {
  const satirlar: Satir[] = [];
  const kalemler: { ad: string; deger: string }[] = [];
  let buyuk = "";
  let alt = "";
  let dayanak = "";
  const uyarilar = ["Süreler hak düşürücüdür; tatile rastlayan son günün uzaması ve tebliğ günü ayrıca denetlenmelidir."];
  switch (g.tur) {
    case "gereksinim": {
      const son = ayEkle(g.tarih, 1);
      satirlar.push({ ne: `Belirli süreli sözleşmenin bitişi ${trTarih(g.tarih)}; dava bu tarihten başlayarak bir ay içinde açılır → son gün ${trTarih(son)}`, kural: "TBK m.350" });
      buyuk = trTarih(son);
      alt = "Gereksinim sebebiyle tahliye davasının son günü";
      kalemler.push({ ad: "Dava açılabilecek ilk gün", deger: trTarih(g.tarih) }, { ad: "Dava için son gün", deger: trTarih(son) });
      dayanak = "TBK m.350 (konut ve işyeri gereksinimi, yeniden inşa ve imar)";
      uyarilar.push("Belirsiz süreli sözleşmede başlangıç tarihi, fesih dönemine ve bildirim süresine uyularak bulunan tarihtir; o tarihi girin.");
      break;
    }
    case "yeni-malik": {
      if (!g.bildirim) return red("Kiracıya yapılan yazılı bildirimin tarihi girilmedi.");
      const bildirimSon = ayEkle(g.tarih, 1);
      // TBK m.351/1: the six months run from the acquisition (Yargıtay 3. HD, E.2017/3079 K.2017/7359; E.2019/1642), not from the notice.
      const davaIlk = ayEkle(g.tarih, 6);
      const gecikme = g.bildirim > bildirimSon;
      satirlar.push({ ne: `Edinme ${trTarih(g.tarih)}; kiracıya yazılı bildirim edinmeden başlayarak bir ay içinde yapılmalı → son gün ${trTarih(bildirimSon)}`, kural: "TBK m.351/1" });
      satirlar.push({ ne: `Bildirim ${trTarih(g.bildirim)}${gecikme ? " süresinden sonradır" : " süresindedir"}; dava edinme tarihinden altı ay sonra açılabilir → ${trTarih(davaIlk)}`, kural: "TBK m.351/1" });
      uyarilar.push("Karar (olgulara göre; avukat sonradan değiştirebilir): TBK m.351 metni altı ayın nereden başladığını açıkça söylemez. Bu hesap Yargıtay 3. HD uygulamasına göre edinme tarihinden sayar; büronuz altı ayı kiracıya bildirimden sayıyorsa dava günü farklı çıkar (altı aya kadar). Dava tarihini vermeden önce bu kuralı bir kez doğrulayın.");
      if (gecikme) uyarilar.push("Bildirim bir aylık süreyi aşmışsa bu yoldan dava açılamaz; sözleşme süresinin bitiminden başlayan bir aylık dava yolu kalır (TBK m.351/2).");
      buyuk = trTarih(davaIlk);
      alt = "Yeni malikin davayı açabileceği ilk gün";
      kalemler.push({ ad: "Bildirim için son gün", deger: trTarih(bildirimSon) }, { ad: "Dava için ilk gün", deger: trTarih(davaIlk) });
      dayanak = "TBK m.351 (yeni malikin gereksinimi)";
      break;
    }
    case "iki-ihtar": {
      const son = ayEkle(g.tarih, 1);
      satirlar.push({ ne: `İhtarların yapıldığı kira yılının bitişi ${trTarih(g.tarih)}; dava bu tarihten başlayarak bir ay içinde açılır → son gün ${trTarih(son)}`, kural: "TBK m.352/2" });
      buyuk = trTarih(son);
      alt = "İki haklı ihtar nedeniyle tahliye davasının son günü";
      kalemler.push({ ad: "Dava açılabilecek ilk gün", deger: trTarih(g.tarih) }, { ad: "Dava için son gün", deger: trTarih(son) });
      dayanak = "TBK m.352/2 (iki haklı ihtar)";
      break;
    }
    case "taahhut": {
      const son = ayEkle(g.tarih, 1);
      satirlar.push({ ne: `Yazılı tahliye taahhüdündeki tarih ${trTarih(g.tarih)}; icra veya dava bu tarihten başlayarak bir ay içinde → son gün ${trTarih(son)}`, kural: "TBK m.352/1" });
      buyuk = trTarih(son);
      alt = "Tahliye taahhüdü için icra ya da dava son günü";
      kalemler.push({ ad: "Başvuru için ilk gün", deger: trTarih(g.tarih) }, { ad: "Başvuru için son gün", deger: trTarih(son) });
      dayanak = "TBK m.352/1 (tahliye taahhüdü)";
      uyarilar.push("Taahhüt kiralananın tesliminden sonra verilmişse geçerlidir; kiracıya sözleşmeden önce imzalatılan taahhüt geçersizdir.");
      break;
    }
    case "on-yil": {
      if (!g.kiraBaslangic || g.ilkSure === undefined) return red("Kira başlangıcı ve sözleşmenin ilk süresi girilmedi.");
      if (!g.bildirim) return red("Fesih bildiriminin tarihi girilmedi.");
      const onYilSonu = yilEkle(g.kiraBaslangic, g.ilkSure + 10);
      const enErken = ayEkle(g.bildirim, 3);
      let fesih = yilEkle(onYilSonu, 1);
      while (fesih < enErken) fesih = yilEkle(fesih, 1);
      satirlar.push({ ne: `Kira başlangıcı ${trTarih(g.kiraBaslangic)}, ilk süre ${g.ilkSure} yıl; sözleşme ve on yıllık uzama ${trTarih(onYilSonu)} tarihinde biter; bundan sonra her uzama yılının bitiminde fesih mümkündür (ilki ${trTarih(yilEkle(onYilSonu, 1))})`, kural: "TBK m.347/1" });
      satirlar.push({ ne: `Bildirim ${trTarih(g.bildirim)}; her uzama yılının bitiminden en az üç ay önce yapılmalı → en erken ${trTarih(enErken)} sonrası biten uzama yılı: ${trTarih(fesih)}`, kural: "TBK m.347/1" });
      buyuk = trTarih(fesih);
      alt = "Kiraya verenin sözleşmeyi sona erdirebileceği en erken tarih";
      kalemler.push({ ad: "On yıllık uzamanın sonu", deger: trTarih(onYilSonu) }, { ad: "Fesih tarihi", deger: trTarih(fesih) });
      dayanak = "TBK m.347/1 (konut ve çatılı işyeri: uzama ve on yıl sonrası fesih)";
      break;
    }
    default: {
      const diger = g.kiraTuru === "diger";
      const sure = diger ? 10 : 30;
      const son = gunEkle(g.tarih, sure);
      satirlar.push({ ne: `Yazılı ödeme ihtarı ${trTarih(g.tarih)}; süre bildirimi izleyen günden başlar ve ${diger ? "konut ile çatılı işyeri dışındaki kiralarda" : "konut ile çatılı işyerinde"} en az ${sure} gündür → ${trTarih(son)}`, kural: "TBK m.315/2" });
      buyuk = trTarih(son);
      alt = "Kiracının borcu ödemesi için süre sonu";
      kalemler.push({ ad: "Ödeme süresinin sonu", deger: trTarih(son) });
      dayanak = "TBK m.315 (kiracının temerrüdü)";
      uyarilar.push("Sürenin sonunda ödeme yoksa fesih ve tahliye için icra takibi ya da dava yolu ayrıca işletilir.");
    }
  }
  return cikti({ sonuc: { baslik: "Tahliye süresi", buyuk, alt, kalemler }, satirlar, dayanak: [`6098 sayılı ${dayanak}`], uyarilar, deger: {} });
}

export const tahliyeTanim: HesapTanim = {
  id: "tahliye",
  grup: "Kira ve taşınmaz",
  ad: "Tahliye süreleri",
  ne: "Gereksinim, yeni malik, iki ihtar, taahhüt, on yıl ve temerrüt için tarihler.",
  alanlar: [
    SECIM("tur", "Tahliye sebebi", [
      ["gereksinim", "Gereksinim (TBK 350)"],
      ["yeni-malik", "Yeni malikin gereksinimi (TBK 351)"],
      ["iki-ihtar", "İki haklı ihtar (TBK 352/2)"],
      ["taahhut", "Yazılı tahliye taahhüdü (TBK 352/1)"],
      ["on-yil", "On yıllık uzama sonrası fesih (TBK 347)"],
      ["temerrut", "Kira ödememe, ödeme süresi (TBK 315)"],
    ]),
    SECIM("kiraTuru", "Kira türü (yalnız ödeme süresi için)", [
      ["konut", "Konut ya da çatılı işyeri (30 gün)"],
      ["diger", "Diğer kira (10 gün)"],
    ]),
    TARIH("tarih", "Esas tarih", { not: "Gereksinim: sözleşme bitişi · yeni malik: edinme · iki ihtar: ihtarların yapıldığı kira yılının sonu · taahhüt: boşaltma tarihi · temerrüt: ihtar tarihi" }),
    TARIH("bildirim", "Bildirim tarihi", { istege: true, not: "Yeni malik: kiracıya bildirim · on yıl: fesih bildirimi" }),
    TARIH("kiraBaslangic", "Kira başlangıcı", { istege: true, not: "Yalnız on yıllık uzama için" }),
    { ad: "ilkSure", etiket: "Sözleşmenin ilk süresi (yıl)", tur: "tam", istege: true, not: "Yalnız on yıllık uzama için" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    return tahliyeSureleri({ tur: d.sec("tur") as TahliyeTuru, tarih: d.tarih("tarih"), bildirim: d.tarihO("bildirim"), kiraBaslangic: d.tarihO("kiraBaslangic"), ilkSure: d.tamO("ilkSure"), kiraTuru: d.sec("kiraTuru") as "konut" | "diger" });
  },
};

