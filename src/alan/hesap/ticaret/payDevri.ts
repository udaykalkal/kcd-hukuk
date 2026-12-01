import { liraMetni, type Kurus } from "../../../cekirdek/para";
import {
  cikti,
  oku,
  red,
  tlMetni,
  yarimUzak,
  yilEkle,
  type Alan,
  type Ham,
  type HesapTanim,
  type Satir,
} from "../isCezaKit";
import { PARA, SECIM, TABLO_PARA, TARIH, YIUFE_NOTU } from "../ortakDiger";
import { gelirVergisiTanim } from "../vergi/vergiHesap";

const tl = (n: number) => tlMetni(n as Kurus);
const sec = { istege: true } as const;
export const payDevri: HesapTanim = {
  id: "paydevri",
  ad: "Pay devrinde vergi ve harç",
  grup: "Ticaret",
  ne: "Gerçek kişinin yurt içi pay satışında endeksli kazanç, artan oranlı vergi ve işlem giderleri.",
  alanlar: (
    [
      SECIM("tur", "İşlem ve satıcı", [
        ["sec", "İşlem türünü seçin"],
        ["limited", "Şahsi malvarlığı · limited / senede bağlanmamış pay"],
        ["senet", "Şahsi malvarlığı · tam mükellef AŞ, borsa dışı hisse senedi"],
        ["ozel", "Diğer rejim · belgeli vergi ve gider hesabı"],
      ]),
      TARIH("alisGun", "İktisap tarihi", sec),
      TARIH("satisGun", "Devir tarihi"),
      PARA("alis", "İktisap bedeli", sec),
      PARA("satis", "Satış bedeli", sec),
      { ad: "onceEndeks", etiket: "Edinmeden önceki ayın Yİ-ÜFE endeksi", tur: "sayi", ...sec, not: YIUFE_NOTU },
      { ad: "sonEndeks", etiket: "Satıştan önceki ayın Yİ-ÜFE endeksi", tur: "sayi", ...sec },
      PARA("gider", "GVK mük.81 kapsamında indirilebilir satıcı gideri", sec),
      TABLO_PARA(
        "istisna",
        "Yılın kullanılabilir istisnası · senetsiz pay",
        "deger-artis-istisna",
        "Değer artışı kazancı istisnası",
        "Yıllık istisna tutarı",
        sec,
      ),
      PARA("onceMatrah", "Devir dışındaki yıllık ücret dışı matrah", {
        not: "Yoksa 0 girin. Karma ücret matrahı veya özel rejim için belgeli hesap yolunu seçin.",
        ...sec,
      }),
      ...gelirVergisiTanim.alanlar.filter((a) => a.tablo?.ad === "gelir-vergisi-ucret-disi"),
      { ad: "yilTeyit", etiket: "Tarife, kullanılabilir istisna ve endeks dönemleri teyit edildi", tur: "evet" },
      PARA("belgeVergi", "Diğer rejim · belgeli vergi", sec),
      PARA("belgeHarc", "Diğer rejim · belgeli harç ve damga", sec),
      PARA("islem", "Satıcının ödeyeceği diğer işlem giderleri", {
        ...sec,
        not: "Noter hizmet bedeli ve tescil/ilan gibi belgeli tutarlar. Vergi matrahında indirilecek gideri ayrıca yukarıda belirtin.",
      }),
    ] satisfies Alan[]
  ).map((a) => ({
    ...a,
    gorunur: (g: Ham) => {
      if (["tur", "satisGun", "islem"].includes(a.ad)) return true;
      if (["belgeVergi", "belgeHarc"].includes(a.ad)) return g.tur === "ozel";
      if (g.tur !== "limited" && g.tur !== "senet") return false;
      if (a.ad === "istisna") return g.tur === "limited";
      return true;
    },
  })),
  hesapla(g) {
    const o = oku(g, this.alanlar);
    if (!o.ok) return o;
    const d = o.d,
      tur = d.sec("tur"),
      satisGun = d.tarih("satisGun");
    if (tur === "sec") return red("İşlem ve satıcı türünü seçin.");
    const satirlar: Satir[] = [];
    let vergi = 0,
      harc = 0,
      matrah = 0;
    if (tur === "ozel") {
      if (!d.var("belgeVergi") || !d.var("belgeHarc"))
        return red("Bu rejimin dosyada belirlenmiş vergi ve harç/damga tutarlarını girin. Belgeli sıfır için 0 yazın.");
      vergi = d.para("belgeVergi");
      harc = d.para("belgeHarc");
      satirlar.push({ ne: "Özel rejim · belgede belirlenen vergi " + tl(vergi) + ", harç ve damga " + tl(harc) });
    } else {
      if (!d.var("alisGun") || satisGun < d.tarih("alisGun")) return red("Geçerli iktisap ve satış tarihlerini girin.");
      if (satisGun < "2016-08-09" || d.tarih("alisGun") < "2006-01-01")
        return red("Geçiş dönemi için dosyadaki belgeli vergi ve gider hesabını kullanın.");
      const muaf = tur === "senet" && satisGun > yilEkle(d.tarih("alisGun"), 2);
      if (muaf)
        satirlar.push({
          ne: "Tam mükellef AŞ hisse senedi iki yıldan fazla elde tutuldu. Bu satış için gelir vergisi 0 TL.",
        });
      else {
        if (!d.var("alis") || !d.var("satis") || !d.var("onceEndeks") || !d.var("sonEndeks"))
          return red("Bedelleri ve önceki aylara ait karşılaştırılabilir iki endeksi girin.");
        const once = d.sayi("onceEndeks"),
          son = d.sayi("sonEndeks");
        if (!Number.isSafeInteger(once) || !Number.isSafeInteger(son) || once <= 0 || son <= 0)
          return red("Her iki endeks de pozitif ve geçerli olmalıdır.");
        const alis = d.para("alis");
        const endeksli =
          BigInt(son) * 100n >= BigInt(once) * 110n ? yarimUzak(BigInt(alis) * BigInt(son), BigInt(once)) : alis;
        if (endeksli === null) return red("Endekslenmiş tutar hesap sınırını aşıyor.");
        if (tur === "limited" && !d.var("istisna")) return red("İlgili yılın kalan istisnasını girin. Tükenmişse 0 yazın.");
        if (!d.evet("yilTeyit")) return red("Endeks ve vergi verilerinin işlem yılına ait olduğunu teyit edin.");
        const istisna = tur === "limited" ? d.para("istisna") : 0;
        matrah = Math.max(0, d.para("satis") - endeksli - (d.paraO("gider") ?? 0) - istisna);
        satirlar.push(
          { ne: "Maliyet " + tl(alis) + " → " + tl(endeksli) + " · %10 endeksleme eşiği; satış ayından önceki ayın endeksi (GVK mük. m.81, elden çıkarıldığı ay hariç)" },
          { ne: "Satış − maliyet − gider − istisna (" + tl(istisna) + ") = vergilendirilecek " + tl(matrah) },
        );
        if (matrah > 0) {
          if (!d.var("onceMatrah")) return red("Diğer yıllık matrahı girin. Yoksa 0 yazın.");
          const onceki = d.para("onceMatrah");
          if (!Number.isSafeInteger(onceki + matrah)) return red("Yıllık matrah hesap sınırını aşıyor.");
          const hesap = (m: number) =>
            gelirVergisiTanim.hesapla({
              ...g,
              yil: satisGun.slice(0, 4),
              gelirTuru: "ucret-disi",
              matrah: liraMetni(m as Kurus),
            });
          const tum = hesap(onceki + matrah);
          if (!tum.ok) return tum;
          const ilk = onceki ? hesap(onceki) : null;
          if (ilk && !ilk.ok) return ilk;
          vergi = tum.deger.vergi! - (ilk?.deger.vergi ?? 0);
          satirlar.push({
            ne:
              "Tarife vergisi " +
              tl(tum.deger.vergi!) +
              " − devir öncesi vergi " +
              tl(ilk?.deger.vergi ?? 0) +
              " = " +
              tl(vergi),
          });
        }
      }
      satirlar.push({ ne: "Salt AŞ/limited pay devri işlemi · harç ve pay devir kâğıdının damga vergisi 0 TL." });
    }
    const islem = d.paraO("islem") ?? 0,
      toplam = vergi + harc + islem;
    if (!Number.isSafeInteger(toplam)) return red("Toplam hesap sınırını aşıyor.");
    satirlar.push({
      ne: "Vergi " + tl(vergi) + " + harç/damga " + tl(harc) + " + diğer giderler " + tl(islem) + " = " + tl(toplam),
    });
    return cikti({
      sonuc: { baslik: this.ad, buyuk: tl(toplam), alt: "Satıcı için işlem yükü" },
      satirlar,
      dayanak: ["GVK mük.80, mük.81 ve m.103", "492 sayılı Kanun m.123 ve 488 sayılı Kanun (2) sayılı tablo IV/16"],
      uyarilar: [
        "Gerçek kişi yolu ivazlı iktisap ve şahsi, borsa dışı satışı kapsar. Kurum, borsa, ivazsız iktisap, yabancı pay, birleşme veya ek taahhüt içeren işlemlerde özel rejimi seçin.",
      ],
      deger: { matrah, vergi, harc, islem, toplam },
    });
  },
};
