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
}

const YIL = 360;

const ev = (b: boolean): string => (b ? "Var" : "Yok");

/** TCK m.51 and CMK m.231: the conditions, one by one. */
export function ertelemeKosullari(g: ErtelemeGirdi): Hesap {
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
  const hagbSatir: Satir[] = [
    { ne: `Ceza ${cezaYaz}; iki yıl veya daha az olmalı → ${g.adliPara || hagbSureTamam ? "uygun" : "aşıyor"}`, kural: "CMK m.231/5" },
    { ne: `Daha önce kasıtlı suçtan mahkûmiyet: ${ev(g.oncekiKasitli)} → ${g.oncekiKasitli ? "engel" : "uygun"}`, kural: "CMK m.231/6-a" },
    { ne: `Yeniden suç işlemeyeceği kanaati: ${ev(g.kanaat)} → ${g.kanaat ? "uygun" : "eksik"}`, kural: "CMK m.231/6-b" },
    { ne: `Zararın aynen iade, eski hale getirme veya tazminle tamamen giderilmesi: ${ev(g.zararGiderildi)} → ${g.zararGiderildi ? "uygun" : "eksik"}`, kural: "CMK m.231/6-c, 231/9" },
    { ne: `İşkence, eziyet ve kötü muamele suçları: ${g.haricSuc ? "var → uygulanmaz" : "yok → uygun"}`, kural: "CMK m.231/14" },
  ];
  const hagb = (g.adliPara || hagbSureTamam) && !g.oncekiKasitli && g.kanaat && g.zararGiderildi && !g.haricSuc;
  return cikti({
    sonuc: {
      baslik: "Erteleme ve HAGB koşulları", // katman: baslik-degil
      buyuk: `Erteleme: ${ertelenir ? "koşullar var" : "koşullar eksik"} · HAGB: ${hagb ? "koşullar var" : "koşullar eksik"}`, // katman: baslik-degil
      kalemler: [
        { ad: "Hapis cezasının ertelenmesi", deger: ertelenir ? "Koşullar var" : "Koşullar eksik" },
        { ad: "Hükmün açıklanmasının geri bırakılması", deger: hagb ? "Koşullar var" : "Koşullar eksik" },
      ],
    },
    satirlar: [
      { ne: "Hapis cezasının ertelenmesi" },
      ...ertSatir,
      ...(ertelenir ? [{ ne: `Denetim süresi en az ${sureMetni(dm.yil, dm.ay, dm.gun)} (ceza süresinden ve bir yıldan az olamaz), en çok üç yıl`, kural: "TCK m.51/3" }] : []),
      { ne: "Hükmün açıklanmasının geri bırakılması" },
      ...hagbSatir,
      ...(hagb ? [{ ne: "Denetim süresi beş yıldır; bu sürede dava zamanaşımı durur", kural: "CMK m.231/8" }] : []),
      { ne: "İkisi birlikte uygulanmaz: hükmün açıklanması geri bırakılan hükümde hapis cezası ertelenemez ve seçenek yaptırıma çevrilemez", kural: "CMK m.231/7" },
    ],
    dayanak: ["TCK m.51 (hapis cezasının ertelenmesi)", "CMK m.231/5-14 (hükmün açıklanmasının geri bırakılması)"],
    uyarilar: [
      "Koşulların varlığı yetmez; erteleme ve geri bırakma mahkemenin takdirindedir.",
      "Karar (olgulara göre; avukat sonradan değiştirebilir): “65 yaşını bitirmiş” ifadesi 65 yaşını tamamlamış (65 ve üstü) olarak okundu; bu daha erken ve güvenli tarihtir. Daha dar okuma 66 ve üstüdür; 65. ile 66. doğum günü arasındaki kişide mahkemenin yorumunu kontrol edin.",
      "CMK m.231 metni 7589 sayılı Kanunla (16.07.2026) değiştirilmiş görünüyor; iki yıl sınırı ve zararın giderilmesi şartı yürürlük tarihine göre doğrulanmalıdır.",
    ],
    deger: { erteleme: ertelenir ? 1 : 0, hagb: hagb ? 1 : 0 },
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
    { ad: "yas", etiket: "Suç tarihindeki yaş", tur: "tam" },
    { ad: "oncekiMahkumiyet", etiket: "Daha önce kasıtlı suçtan üç aydan fazla hapis", tur: "evet" },
    { ad: "oncekiKasitli", etiket: "Daha önce kasıtlı suçtan mahkûmiyet", tur: "evet" },
    { ad: "kanaat", etiket: "Mahkemede tekrar suç işlemeyeceği kanaati oluştu", tur: "evet" },
    { ad: "zarar", etiket: "Zarar tamamen giderildi", tur: "evet" },
    { ad: "haric", etiket: "İşkence, eziyet ya da kötü muamele suçu", tur: "evet" },
  ],
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d;
    if (!d.var("ceza") && !d.evet("adliPara")) return red("Hükmedilen hapis cezası girilmedi.");
    // F22: a child's supervision period is shorter and compensation may be paid in instalments; neither is handled here
    if (d.tam("yas") < 18) return sonucYok("Çocuklarda denetim süresi farklıdır (Çocuk Koruma Kanunu m.23) ve zararın taksitle giderilmesi bu hesapta sorulmuyor.");
    return ertelemeKosullari({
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
