import { sonucYok } from "../gizli";
import { cezaBol, cezaGun, cikti, oku, red, sureMetni, type Hesap, type HesapTanim, type Satir } from "../isCezaKit";

export interface ErtelemeGirdi {
  /** Pronounced sentence, in days (year 360, month 30). */
  ceza: number;
  /** Adli para cezası instead of hapis. */
  adliPara: boolean;
  /** Age on the day of the offence. */
  yas: number;
  /** An earlier intentional offence with more than three months of hapis. */
  oncekiMahkumiyet: boolean;
  /** An earlier intentional conviction of any kind (for HAGB). */
  oncekiKasitli: boolean;
  /** The court is convinced the defendant will not offend again. */
  kanaat: boolean;
  /** The victim's or the public's loss has been made good completely. */
  zararGiderildi: boolean;
  /** Offences HAGB cannot cover (işkence, eziyet, kötü muamele by an official). */
  haricSuc: boolean;
  taksit?: boolean;
  denetimEngeli?: boolean;
  sorumluluk?: boolean;
  tarih?: string;
}

const YIL = 360;

const ev = (b: boolean): string => (b ? "Var" : "Yok");

/** TCK m.51 and CMK m.231: the conditions, one by one. */
export function ertelemeKosullari(g: ErtelemeGirdi): Hesap {
  if (g.tarih && g.tarih < "2026-07-31") return sonucYok("Karar tarihi 31.07.2026'dan önce. Bu hesap yalnız 31.07.2026'da yürürlüğe giren CMK m.231 metnine göre çalışır; önceki kararlarda o günkü metin ve geçiş hükümleri uygulanır.");
  if (g.yas < 12) return cikti({
    sonuc: { baslik: "Erteleme ve HAGB koşulları", buyuk: "Ceza sorumluluğu yoktur (TCK m.31/1)", alt: "Erteleme ve HAGB değerlendirilmez" }, // katman: baslik-degil
    satirlar: [{ ne: `Suç tarihinde yaş ${g.yas}: on iki yaşını doldurmamış çocuğun ceza sorumluluğu yoktur; hakkında ceza verilmez, bu yüzden hapis cezasının ertelenmesi ve hükmün açıklanmasının geri bırakılması söz konusu olmaz`, kural: "TCK m.31/1" }],
    dayanak: ["TCK m.31/1"],
    uyarilar: ["Çocuk hakkında ceza yerine koruma tedbirleri uygulanabilir (5395 sayılı Çocuk Koruma Kanunu)."],
    deger: { sorumluluk: 0, erteleme: 0, hagb: 0 },
  });
  if (g.yas < 15 && !g.sorumluluk) return sonucYok("Suç tarihinde yaş 12 ile 14 arasında. Bu yaşta ceza sorumluluğu, kişinin fiilin anlam ve sonuçlarını algılama yeteneğine göre mahkemece belirlenir (TCK m.31/2); belirlenmeden erteleme ve HAGB değerlendirilemez. Mahkeme sorumluluk bulduysa “12–14 yaş için ceza sorumluluğu belirlendi” kutusunu işaretleyin.");
  const s = cezaBol(g.ceza);
  const cezaYaz = g.adliPara ? "adli para cezası" : sureMetni(s.yil, s.ay, s.gun);
  const sinirYil = g.yas < 18 || g.yas >= 65 ? 3 : 2;
  const sureTamam = !g.adliPara && g.ceza <= sinirYil * YIL;
  const ertSatir: Satir[] = [
    { ne: `Ceza ${cezaYaz}; üst sınır ${sinirYil} yıl${sinirYil === 3 ? " (suç tarihinde 18 yaşından küçük ya da 65 yaşını bitirmiş)" : ""} → ${g.adliPara ? "adli para cezası ertelenmez" : sureTamam ? "uygun" : "aşıyor"}`, kural: "TCK m.51/1" },
    { ne: `Daha önce kasıtlı suçtan üç aydan fazla hapis mahkûmiyeti: ${ev(g.oncekiMahkumiyet)} → ${g.oncekiMahkumiyet ? "engel" : "uygun"}`, kural: "TCK m.51/1-a" },
    { ne: `Mahkemenin tekrar suç işlemeyeceği yönünde kanaati: ${ev(g.kanaat)} → ${g.kanaat ? "uygun" : "eksik"}`, kural: "TCK m.51/1-b" },
  ];
  const ertelenir = sureTamam && !g.oncekiMahkumiyet && g.kanaat;
  const dm = cezaBol(Math.max(YIL, g.ceza));
  const hagbSureTamam = g.ceza <= 2 * YIL;
  const oncekiKasitli = g.oncekiKasitli || g.oncekiMahkumiyet;
  const hagbSatir: Satir[] = [
    { ne: `Ceza ${cezaYaz}; iki yıl veya daha az olmalı → ${g.adliPara || hagbSureTamam ? "uygun" : "aşıyor"}`, kural: "CMK m.231/5" },
    { ne: `Daha önce kasıtlı suçtan mahkûmiyet: ${ev(oncekiKasitli)} → ${oncekiKasitli ? "engel" : "uygun"}`, kural: "CMK m.231/6-a" },
    { ne: `Yeniden suç işlemeyeceği kanaati: ${ev(g.kanaat)} → ${g.kanaat ? "uygun" : "eksik"}`, kural: "CMK m.231/6-b" },
    { ne: g.zararGiderildi ? "Giderilecek zarar yok veya zarar tamamen karşılandı." : g.taksit ? "Zarar derhal giderilemiyor. Denetim süresinde aylık ödemelerle tamamının giderilmesi koşulunu mahkeme değerlendirebilir." : "Zararın giderilmesi veya aylık taksit koşulu sağlanmadı.", kural: "CMK m.231/6-c, 231/9" },
    { ne: `Önceki HAGB denetim süresinde kasıtlı suç nedeniyle yeniden HAGB engeli: ${ev(Boolean(g.denetimEngeli))}`, kural: "CMK m.231/8" },
    { ne: `İşkence, eziyet veya kamu görevlisinin görevi sebebiyle işlediği Anayasa m.17 kapsamında kötü muamele: ${g.haricSuc ? "var → uygulanmaz" : "yok"}`, kural: "CMK m.231/14" },
  ];
  const digerKosullar = (g.adliPara || hagbSureTamam) && !oncekiKasitli && g.kanaat && !g.haricSuc && !g.denetimEngeli;
  const hagb = digerKosullar && g.zararGiderildi;
  const kosullu = digerKosullar && !g.zararGiderildi && Boolean(g.taksit);
  const denetim = g.yas < 18 ? 3 : 5;
  const hagbMetni = hagb ? "Koşullar var" : kosullu ? "Taksitle tam giderim koşuluna bağlı" : "Koşullar eksik";
  return cikti({
    sonuc: {
      baslik: "Erteleme ve HAGB koşulları", // katman: baslik-degil
      buyuk: `Erteleme: ${ertelenir ? "koşullar var" : "koşullar eksik"} · HAGB: ${hagbMetni.toLocaleLowerCase("tr")}`, // katman: baslik-degil
      kalemler: [
        { ad: "Hapis cezasının ertelenmesi", deger: ertelenir ? "Koşullar var" : "Koşullar eksik" },
        { ad: "Hükmün açıklanmasının geri bırakılması", deger: hagbMetni },
      ],
    },
    satirlar: [
      { ne: "Hapis cezasının ertelenmesi" },
      ...ertSatir,
      ...(ertelenir ? [{ ne: `Denetim süresi en az ${sureMetni(dm.yil, dm.ay, dm.gun)} (ceza süresinden ve bir yıldan az olamaz), en çok üç yıl`, kural: "TCK m.51/3" }] : []),
      { ne: "Hükmün açıklanmasının geri bırakılması" },
      ...hagbSatir,
      ...(hagb || kosullu ? [{ ne: `HAGB kararı verilirse denetim süresi ${denetim === 3 ? "üç" : "beş"} yıldır; bu sürede dava zamanaşımı durur`, kural: denetim === 3 ? "ÇKK m.23, CMK m.231/8" : "CMK m.231/8" }] : []),
      { ne: "İkisi birlikte uygulanmaz: hükmün açıklanması geri bırakılan hükümde hapis cezası ertelenemez ve seçenek yaptırıma çevrilemez", kural: "CMK m.231/7" },
    ],
    dayanak: ["TCK m.51 (hapis cezasının ertelenmesi)", "CMK m.231/5-14 (hükmün açıklanmasının geri bırakılması)"],
    uyarilar: [
      "Koşulların varlığı yetmez; erteleme ve geri bırakma mahkemenin takdirindedir.",
      "Karar (olgulara göre; avukat sonradan değiştirebilir): “65 yaşını bitirmiş” ifadesi 65 yaşını tamamlamış (65 ve üstü) olarak okundu; bu daha erken ve güvenli tarihtir. Daha dar okuma 66 ve üstüdür; 65. ile 66. doğum günü arasındaki kişide mahkemenin yorumunu kontrol edin.",
      "31.07.2026 tarihinde yürürlüğe giren 7589 sayılı Kanun m.15 esas alınmıştır. Özel kanun engelleri, uzlaşma ve zaman bakımından uygulama dosyada ayrıca incelenmelidir.",
    ],
    deger: { erteleme: ertelenir ? 1 : 0, hagb: hagb ? 1 : 0, hagbKosullu: kosullu ? 1 : 0, hagbDenetimYili: hagb || kosullu ? denetim : 0 },
  });
}

export const ertelemeTanim: HesapTanim = {
  id: "erteleme",
  grup: "Ceza",
  ad: "Erteleme ve HAGB",
  ne: "Hapis cezasının ertelenmesi ve hükmün açıklanmasının geri bırakılması koşulları.",
  alanlar: [
    { ad: "ceza", etiket: "Hükmedilen hapis cezası", tur: "sure", istege: true, not: "Adli para cezasında boş bırakın. Örnek 1 yıl 8 ay" },
    { ad: "adliPara", etiket: "Ceza adli para cezası", tur: "evet" },
    { ad: "tarih", etiket: "Karar tarihi (önceki kararı inceliyorsanız)", tur: "tarih", istege: true, not: "Boş bırakılırsa 31.07.2026 sürümü esas alınır." },
    { ad: "yas", etiket: "Suç tarihindeki yaş", tur: "tam" },
    { ad: "sorumluluk", etiket: "12–14 yaş için ceza sorumluluğu belirlendi", tur: "evet" },
    { ad: "oncekiMahkumiyet", etiket: "Daha önce kasıtlı suçtan üç aydan fazla hapis", tur: "evet" },
    { ad: "oncekiKasitli", etiket: "Daha önce kasıtlı suçtan mahkûmiyet", tur: "evet" },
    { ad: "kanaat", etiket: "Mahkemede tekrar suç işlemeyeceği kanaati oluştu", tur: "evet" },
    { ad: "zarar", etiket: "Giderilecek zarar yok veya tamamen giderildi", tur: "evet" },
    { ad: "taksit", etiket: "Derhal giderilemeyen zararın denetim süresinde aylık taksitlerle tamamen ödenmesi değerlendiriliyor", tur: "evet" },
    { ad: "denetimEngeli", etiket: "Önceki HAGB denetiminde kasıtlı suç nedeniyle yeniden HAGB engeli var", tur: "evet" },
    { ad: "haric", etiket: "İşkence, eziyet veya kamu görevlisinin görevi nedeniyle kötü muamelesi (CMK m.231/14)", tur: "evet" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    if (!d.var("ceza") && !d.evet("adliPara")) return red("Hükmedilen hapis cezası girilmedi.");
    return ertelemeKosullari({
      ...(d.var("tarih") ? { tarih: d.tarih("tarih") } : {}),
      sorumluluk: d.evet("sorumluluk"),
      taksit: d.evet("taksit"),
      denetimEngeli: d.evet("denetimEngeli"),
      ceza: d.var("ceza") ? cezaGun(d.sure("ceza")) : 0,
      adliPara: d.evet("adliPara"),
      yas: d.tam("yas"),
      oncekiMahkumiyet: d.evet("oncekiMahkumiyet"),
      oncekiKasitli: d.evet("oncekiKasitli"),
      kanaat: d.evet("kanaat"),
      zararGiderildi: d.evet("zarar"),
      haricSuc: d.evet("haric"),
    });
  },
};
