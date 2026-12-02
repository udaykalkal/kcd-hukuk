import type { BelgeKaynagi, BelgeKoku } from "../google/aktarici";
import { tamam } from "../cekirdek/yanit";
import { driveSahte } from "../google/drive.sahte";
import type { DrivePlug } from "../google/drive";
import { belgeAgaciSahte, DOCX_MIME, type SahteDugum } from "./sahteBelgeAgaci";

/** Show layer only (`?sahte=vitrin`): the Drive folder of D-0007 and the office's template folder. Every name and fact is made up. */
export const SAHTE_D7_KLASOR = "sahteDosyaKlasoruD0007";
export const SAHTE_SABLON_KLASOR = "sahteSablonKlasoru0001";
const DAVA_KOKU = "sahteDavaKlasorleriKoku";
const ALT = "sahteD0007Tebligatlar";
const PDF = "application/pdf";
const UDF = "application/octet-stream";
const TARIH = "2026-11-20T09:00:00Z";

const DAVA_DILEKCESI = `İSTANBUL 5. ASLİYE TİCARET MAHKEMESİNE
DAVACI: Kurgu Ltd. (vekili Av. Selin Aydoğdu)
DAVALI: Nehir Lojistik Ltd.
KONU: Taşıma bedeli alacağının tahsili talebidir.

AÇIKLAMALAR
1. Davacı şirket ile davalı şirket arasında 2025 yılı Mart ayında yazılı bir taşıma sözleşmesi yapılmıştır. Sözleşme gereği davacı, davalının depolarındaki malları belirlenen teslim noktalarına ulaştırmayı üstlenmiştir.
2. Davacı edimini eksiksiz yerine getirmiş, teslim tutanakları davalı yetkililerince imzalanmıştır. Buna rağmen 2025 yılı Mayıs ve Haziran aylarına ilişkin 412.500,00 TL tutarındaki faturalar ödenmemiştir.
3. Davalıya gönderilen ihtarnameye de süresinde yanıt verilmemiştir. Bu nedenle alacağın faiziyle birlikte tahsili için işbu dava açılmıştır.

HUKUKİ SEBEPLER: TTK, TBK ve ilgili mevzuat.
DELİLLER: Sözleşme, faturalar, teslim tutanakları, ihtarname, bilirkişi incelemesi ve tanık beyanları.
SONUÇ VE İSTEM: Yargılama giderlerinin davalıya yükletilmesi suretiyle alacağın tahsiline karar verilmesini saygıyla talep ederiz.`;

const CEVAP_DILEKCESI = `İSTANBUL 5. ASLİYE TİCARET MAHKEMESİNE
DOSYA NO: 2026/733 Esas
DAVALI: Nehir Lojistik Ltd. (vekili Av. Ayşe Örnek)
DAVACI: Kurgu Ltd.
KONU: Cevap dilekçemizin sunulmasıdır.

AÇIKLAMALAR
1. Davacının iddiaları gerçeği yansıtmamaktadır. Taraflar arasındaki sözleşme uyarınca ücret, teslim edilen yüklerin eksiksiz ve hasarsız olması şartına bağlıdır.
2. Mayıs ayında teslim edilen yüklerin bir bölümü hasarlı ulaşmış, durum davalı tarafından aynı gün yazılı olarak bildirilmiştir. Hasar bedeli faturalardan mahsup edilmeden ödeme yapılması mümkün değildir.
3. Davacının talep ettiği faiz oranı da sözleşmeye ve yasal düzenlemeye aykırıdır; avans faizi uygulanamaz.

SONUÇ VE İSTEM: Haksız ve hukuka aykırı davanın reddine, yargılama giderleri ile vekalet ücretinin davacıya yükletilmesine karar verilmesini saygıyla arz ve talep ederiz.`;

const BILIRKISI = `BİLİRKİŞİ RAPORU
Mahkeme: İstanbul 5. Asliye Ticaret Mahkemesi, 2026/733 Esas
Bilirkişi: Mali Müşavir Kemal Arıkan

İNCELENEN BELGELER: Taşıma sözleşmesi, 2025 Mayıs ve Haziran tarihli faturalar, teslim tutanakları, taraf yazışmaları ve ticari defterler.

TESPİTLER
1. Davacının defterleri usulüne uygun tutulmuş olup davalı defterleriyle yapılan karşılaştırmada 412.500,00 TL'lik faturaların iki tarafın kayıtlarında da yer aldığı görülmüştür.
2. Mayıs ayı teslimlerinden üç sevkiyat için hasar tutanağı düzenlendiği, tutanakların yalnızca davalı tarafından imzalandığı anlaşılmıştır. Hasar tutarı 38.200,00 TL olarak hesaplanmıştır.
3. Sözleşmede faiz oranı belirtilmediğinden yasal faiz esas alınmıştır.

SONUÇ: Hasar bedeli düşüldüğünde davacının alacağının 374.300,00 TL olduğu kanaatine varılmıştır. Takdir ve değerlendirme Sayın Mahkemeye aittir.`;

const TEBLIGAT = `TEBLİGAT MAZBATASI
Tebliğ edilen evrak: Dava dilekçesi ve duruşma davetiyesi
Tebliğ edilen: Nehir Lojistik Ltd. adına yetkili Hakan Soylu
Tebliğ tarihi: 2026-11-20
Tebliğ şekli: Elden, imza karşılığı

Tebligat 7201 sayılı Kanun'a uygun şekilde yapılmıştır. Evrakın bir örneği muhatap şirketin merkez adresinde teslim alınmış, mazbata mahkeme dosyasına gönderilmiştir. Cevap dilekçesi için kanuni süre tebliğ tarihinden itibaren iki haftadır.`;

const dosya = (id: string, ad: string, ust: string, metin: string): SahteDugum => ({ id, ad, ust, mime: PDF, boyut: metin.length * 2, degisti: TARIH, metin });

/** The made-up documents source of the show layer: read-only, in memory. */
export function sahteBelgeler(): BelgeKaynagi {
  const kokler: BelgeKoku[] = [
    { id: DAVA_KOKU, ad: "Dava klasörleri", rol: "müvekkil kökü", buro: "KCD", yazma: false },
    { id: SAHTE_SABLON_KLASOR, ad: "Şablonlar", rol: "uygulama şablonları", buro: "KCD", yazma: false },
  ];
  const dugumler: SahteDugum[] = [
    { id: SAHTE_D7_KLASOR, ad: "D-0007 Nehir Lojistik", ust: DAVA_KOKU },
    dosya("sahteD7Dava", "Dava dilekçesi.pdf", SAHTE_D7_KLASOR, DAVA_DILEKCESI),
    dosya("sahteD7Cevap", "Cevap dilekçesi.pdf", SAHTE_D7_KLASOR, CEVAP_DILEKCESI),
    dosya("sahteD7Bilirkisi", "Bilirkişi raporu.pdf", SAHTE_D7_KLASOR, BILIRKISI),
    { id: ALT, ad: "Tebligatlar", ust: SAHTE_D7_KLASOR },
    dosya("sahteD7Tebligat", "Tebligat.pdf", ALT, TEBLIGAT),
    { id: "sahteSablonCevap", ad: "Cevap dilekçesi şablonu.docx", ust: SAHTE_SABLON_KLASOR, mime: DOCX_MIME, boyut: 18_400, degisti: TARIH, metin: "Cevap dilekçesi şablonu." },
    { id: "sahteSablonVekalet", ad: "Vekalet_sablonu.udf", ust: SAHTE_SABLON_KLASOR, mime: UDF, boyut: 6_200, degisti: TARIH, metin: "Vekalet şablonu." },
  ];
  return belgeAgaciSahte(kokler, dugumler);
}


/**
 * Show layer only: the office's Vekalet template as a real UDF file with two marked places, so the protected-template window
 * (the editor on its fields, no model) can be looked at in the fake build. Any other file is not readable here.
 */
export function sahteSablonDrive(): DrivePlug {
  const metin = "Sayın {{Mahkeme}}\nMüvekkil: {{Müvekkil adı}}\n";
  const xml = `<template><content><![CDATA[${metin}]]></content><elements><paragraph><content startOffset="0" length="${metin.length - 1}" /></paragraph></elements></template>`;
  const bayt = tekDosyaZip("content.xml", new TextEncoder().encode(xml));
  const d = driveSahte();
  return { ...d, oku: async (id) => (id === "sahteSablonVekalet" ? tamam(bayt) : d.oku(id)) };
}

/** A zip with one stored entry (the fake build's own, so this folder needs nothing from the services). */
function tekDosyaZip(ad: string, veri: Uint8Array): Uint8Array {
  const adB = new TextEncoder().encode(ad);
  const yerel = new Uint8Array(30);
  const y = new DataView(yerel.buffer);
  y.setUint32(0, 0x04034b50, true); y.setUint32(18, veri.length, true); y.setUint32(22, veri.length, true); y.setUint16(26, adB.length, true);
  const merkez = new Uint8Array(46);
  const m = new DataView(merkez.buffer);
  m.setUint32(0, 0x02014b50, true); m.setUint32(20, veri.length, true); m.setUint32(24, veri.length, true); m.setUint16(28, adB.length, true);
  const son = new Uint8Array(22);
  const e = new DataView(son.buffer);
  const yerelUz = 30 + adB.length + veri.length;
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, 1, true); e.setUint16(10, 1, true); e.setUint32(12, 46 + adB.length, true); e.setUint32(16, yerelUz, true);
  const cikti = new Uint8Array(yerelUz + 46 + adB.length + 22);
  let i = 0;
  for (const x of [yerel, adB, veri, merkez, adB, son]) { cikti.set(x, i); i += x.length; }
  return cikti;
}
