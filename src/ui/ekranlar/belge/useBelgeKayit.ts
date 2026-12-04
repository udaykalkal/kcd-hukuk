import { useState } from "react";
import { gonderildiIsaretle, KANALLAR, type Kanal, type Taslak } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { red } from "../../../cekirdek/yanit";
import { belgeyiDriveKaydet } from "../../../servis/belgeDrive";
import { disaAktar, pdfSatirlari, type Bicim } from "../../../servis/disaAktar";
import type { useOturumOpsiyonel } from "../../kancalar";
import { MIME, tr, yazdir } from "./belgeYardim";
import { DRIVE_IZI, type BelgeDosyaBilgisi, type Ileti, type Pencere } from "./belgeSekmeler";
import { driveKaydiTamamla, taslakYaz } from "./taslakDurum";

/** What leaves the window: the file download, the print, the save to Drive and the "Sunuldu" mark, with the little state of their forms. */
export function useBelgeKayit(g: {
  oturum: ReturnType<typeof useOturumOpsiyonel>;
  taslak: Taslak;
  simdi: string;
  kim: string;
  dosya: BelgeDosyaBilgisi | undefined;
  guncel: () => Taslak;
  setIleti: (i: Ileti) => void;
  setPencere: (p: Pencere) => void;
}) {
  const { oturum, taslak, simdi, kim, dosya, guncel, setIleti, setPencere } = g;
  const [bicim, setBicim] = useState<Bicim>("docx");
  const [kaydediyor, setKaydediyor] = useState(false);
  const [kanal, setKanal] = useState<Kanal>(KANALLAR[0]);
  const [tarih, setTarih] = useState(tr(simdi));
  const [evrak, setEvrak] = useState("");
  const [isaretHata, setIsaretHata] = useState("");

  /** What the file writers get: the paragraphs with their marks, alignment, indent, lists and the style the lawyer chose. */
  const paragraflar = () => guncel().paragraflar;

  function indir(b: Bicim) {
    if (b === "pdf") { void pdfIndir(); return; }
    const r = disaAktar(paragraflar(), b, guncel().antet);
    if (!r.ok) {
      setIleti({ hata: true, metin: hataMetni(r.kod, r.p ?? {}) });
      return;
    }
    bilgisayaraKoy(r.deger, b);
  }

  function bilgisayaraKoy(bayt: Uint8Array, b: Bicim) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([new Uint8Array(bayt)], { type: MIME[b] }));
    a.download = `${taslak.ad.replace(/[\\/:*?"<>|]/g, " ")}.${b}`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /** The PDF is made by the office's own server from the paper as it stands; printing stays as the other way. */
  async function pdfBayt() {
    const t = guncel();
    return oturum ? oturum.islem.belgePdf(pdfSatirlari(t.paragraflar, t.antet)) : red("giris_yok");
  }

  async function pdfIndir() {
    setIleti({ hata: false, metin: "PDF hazırlanıyor…" });
    const r = await pdfBayt();
    if (!r.ok) {
      setIleti({ hata: true, metin: `PDF yapılamadı. ${hataMetni(r.kod, r.p ?? {})}`, eylem: { ad: "Yazdır", yap: () => yazdir(guncel()) } });
      return;
    }
    bilgisayaraKoy(r.deger, "pdf");
    setIleti(null);
  }

  async function driveKaydet() {
    setPencere(null);
    if (!oturum) return;
    setKaydediyor(true);
    try {
      const drive = await oturum.islem.drive();
      if (!drive) {
        setIleti({ hata: true, metin: "Drive bağlı değil. Belge bu cihazda duruyor." });
        return;
      }
      const t = guncel();
      let pdf: Uint8Array | null = null;
      if (bicim === "pdf") {
        const p = await oturum.islem.belgePdf(pdfSatirlari(t.paragraflar, t.antet));
        if (!p.ok) {
          setIleti({ hata: true, metin: `Kaydedilmedi. PDF yapılamadı. ${hataMetni(p.kod, p.p ?? {})} Belge bu cihazda duruyor.` });
          return;
        }
        pdf = p.deger;
      }
      // the file's version counts the saves to Drive: the first file is v1, whatever happened to the draft before
      const no = t.drive ? t.drive.no + 1 : t.surumler.filter((x) => x.ne.startsWith(DRIVE_IZI)).length + 1;
      const r = await belgeyiDriveKaydet({
        drive,
        oturum: oturum.islem,
        paragraflar: t.paragraflar,
        bicim,
        ...(pdf ? { asilBayt: pdf } : {}),
        ...(t.antet ? {antet:t.antet} : {}),
        baslik: t.ad,
        surum: no,
        tarih: simdi,
        ...(t.dosyaNo ? { dosya: t.dosyaNo } : {}),
        ...(dosya?.muvekkil ? { muvekkil: dosya.muvekkil } : {}),
        ...(dosya?.esas ? { esas: dosya.esas } : {}),
      });
      if (!r.ok) {
        setIleti({ hata: true, metin: `Kaydedilmedi. ${hataMetni(r.kod, r.p ?? {})} Belge bu cihazda duruyor, yeniden deneyin.` });
        return;
      }
      const sonuc = driveKaydiTamamla(t, guncel(), { no, id:r.deger.id, oz:r.deger.oz, url: r.deger.url, ad: r.deger.ad }, kim, simdi);
      taslakYaz(sonuc);
      setIleti({ hata: false, metin: `Drive'a kaydedildi: ${r.deger.ad}${sonuc.degisti ? ". Sonraki düzenlemeler henüz kaydedilmedi." : ""}` });
    } finally {
      setKaydediyor(false);
    }
  }

  function isaretle() {
    const sonuc = gonderildiIsaretle(guncel(), kanal, tarih, simdi, kim);
    if (!sonuc.ok) {
      setIsaretHata(hataMetni(sonuc.kod, sonuc.p ?? {}));
      return;
    }
    const g = sonuc.deger.gonderim;
    taslakYaz(g && evrak.trim() ? { ...sonuc.deger, gonderim: { ...g, evrakNo: evrak.trim() } } : sonuc.deger);
    // the paper went out: the file's open deadlines are offered for closing
    setPencere(taslak.dosyaNo ? "sureler" : null);
    setIsaretHata("");
  }

  return { bicim, setBicim, kaydediyor, kanal, setKanal, tarih, setTarih, evrak, setEvrak, isaretHata, setIsaretHata, indir, driveKaydet, isaretle };
}
