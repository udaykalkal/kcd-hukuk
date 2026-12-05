import { useMemo, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { bugun, gunMetni } from "../../../cekirdek/tarih";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { EVRAK_TURLERI, EVRAK_TURU_ADI, eslestir, type EslesenDosya, type EvrakTuru, type Tani } from "../../../alan/uyap/sorgular";
import { dosyaDurusmalari, evrakDosyaAdi, oneriler, tebligSayilir, varsayilanSecim, type Oneriler } from "../../../alan/uyap/sorguOneri";
import { gorunenMahkeme } from "../../../alan/yazim/sorgular";
import { evrakiDriveKaydet } from "../../../servis/uyapOku";
import { KaydetDugmesi, Anahtar, FormKarti, FormSatiri, ListeKarti, ListeSatiri, Pencere, TarihAlani } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";
import { useYeni } from "../../app/yeniBaglam";
import { KayitSecici } from "../ortak/KayitSecici";
import { TakvimSecimi, takvimBaslangici, takvimIstegi } from "../ortak/TakvimSecimi";
import { sureHesabi } from "./sureHesabi";
import { evrakBasligi, evrakDegistir, type UyapEvraki } from "./uyapDepo";
import { alindi, kaydedildi, bekleyenKomutNo } from "../../../oturum/kayitSonucu";

/** The ways a paper is served, as the tebligat command reads them. */
const UETS = "uets".toLocaleUpperCase("en");
const KANALLAR: { ad: string; deger: string }[] = [
  { ad: "e-Tebligat (UETS)", deger: UETS },
  { ad: "Fiziki", deger: "Fiziki" },
  { ad: "Tefhim (duruşmada)", deger: "Tefhim" },
];

/** A quiet hint under a field that was not read for certain. */
const kuskulu = (a: { deger: string; emin: boolean }): string | undefined => (a.deger === "" ? "Evrakta bulunamadı; evraktan bakarak yazın." : a.emin ? undefined : "Emin değiliz; evraktan kontrol edin.");

/**
 * One paper brought in from UYAP: what was read, as a form the lawyer corrects; the dosya it belongs to; the proposals as
 * switches with their reason. "Onayla ve kaydet" writes the ticked ones in one command.
 */
export function UyapPencere({ evrak, okuma, dosyalar, simdi, onKapat }: { evrak: UyapEvraki; okuma: OfisIzgara | null; dosyalar: readonly EslesenDosya[]; simdi: Date; onKapat: () => void }) {
  const o = useOturum();
  const yeni = useYeni();
  const t = evrak.tani;
  const bugunIso = bugun(simdi);
  const dosya = dosyalar.find((d) => d.kayit === evrak.dosya) ?? null;
  const eslesme = useMemo(() => eslestir(t, dosyalar), [t, dosyalar]);

  function alan(ad: "mahkeme" | "esasNo" | "kararNo" | "tarih" | "durusmaTarihi", deger: string) {
    const yeniTani: Tani = { ...t, [ad]: { deger, emin: true } };
    const bul = !evrak.dosya && (ad === "mahkeme" || ad === "esasNo") ? eslestir(yeniTani, dosyalar).tam : null;
    evrakDegistir(o.islem, evrak.id, { tani: yeniTani, ...(bul ? { dosya: bul.kayit } : {}) });
  }
  const turDegis = (tur: EvrakTuru) => evrakDegistir(o.islem, evrak.id, { tani: { ...t, tur: { deger: tur, emin: true } } });
  const saatDegis = (saat: string) => evrakDegistir(o.islem, evrak.id, { tani: { ...t, durusmaSaati: saat } });
  const dosyaSec = (no: string) => evrakDegistir(o.islem, evrak.id, { dosya: no });

  const o2 = dosya ? oneriler({ tur: t.tur.deger, mahkeme: t.mahkeme.deger, tarih: t.tarih.deger, durusmaTarihi: t.durusmaTarihi.deger, durusmaSaati: t.durusmaSaati, dosya, durusmalar: dosyaDurusmalari(okuma, dosya.kayit, bugunIso), bugun: bugunIso, baytVar: evrak.bayt.length > 0 || !!evrak.drive }) : null;

  return (
    <Pencere baslik={evrakBasligi(evrak) || "UYAP evrakı"} altBaslik={evrak.ad} onKapat={onKapat} disKapatir={false} boyut="L">
      {evrak.okunamadi ? <p className="small uy-uyari" role="status">{hataMetni("belge_metinsiz")} Bilgileri evraktan bakarak aşağıya yazın.</p> : null}
      <div className="uy-govde">
        <FormKarti baslik="Evrak" etiket="Evrak bilgileri">
          <FormSatiri etiket="Türü" htmlFor="uy-tur" not={t.tur.emin ? undefined : "Emin değiliz; evraktan kontrol edin."}>
            <select id="uy-tur" className="select" value={t.tur.deger} onChange={(e) => turDegis(e.target.value as EvrakTuru)}>
              {EVRAK_TURLERI.map((k) => <option key={k} value={k}>{EVRAK_TURU_ADI[k]}</option>)}
            </select>
          </FormSatiri>
          <FormSatiri etiket="Mahkeme" htmlFor="uy-mahkeme" not={kuskulu(t.mahkeme)}>
            <input id="uy-mahkeme" className="input" value={t.mahkeme.deger} onChange={(e) => alan("mahkeme", e.target.value)} />
          </FormSatiri>
          <FormSatiri etiket="Esas no" htmlFor="uy-esas" not={kuskulu(t.esasNo)}>
            <input id="uy-esas" className="input num" placeholder="2025/123" value={t.esasNo.deger} onChange={(e) => alan("esasNo", e.target.value)} />
          </FormSatiri>
          {t.tur.deger === "gerekceli" || t.kararNo.deger ? (
            <FormSatiri etiket="Karar no" htmlFor="uy-karar">
              <input id="uy-karar" className="input num" value={t.kararNo.deger} onChange={(e) => alan("kararNo", e.target.value)} />
            </FormSatiri>
          ) : null}
          <FormSatiri etiket="Evrak tarihi" htmlFor="uy-tarih" not={kuskulu(t.tarih)}>
            <TarihAlani id="uy-tarih" deger={t.tarih.deger} onDegis={(v) => alan("tarih", v)} simdi={simdi} kisayol={false} />
          </FormSatiri>
          <FormSatiri etiket="Sonraki duruşma" htmlFor="uy-durusma" not={t.durusmaTarihi.deger && !t.durusmaTarihi.emin ? "Emin değiliz; evraktan kontrol edin." : undefined}>
            <div className="uy-gun-saat">
              <TarihAlani id="uy-durusma" deger={t.durusmaTarihi.deger} onDegis={(v) => alan("durusmaTarihi", v)} simdi={simdi} kisayol={false} />
              <input className="input num uy-saat" aria-label="Duruşma saati" placeholder="10:30" value={t.durusmaSaati} onChange={(e) => saatDegis(e.target.value)} />
            </div>
          </FormSatiri>
          {t.ozet ? <FormSatiri etiket="Özet"><p className="small uy-ozet">{t.ozet}</p></FormSatiri> : null}
        </FormKarti>

        {dosya ? (
          <ListeKarti baslik="Dosya" etiket="Dosya">
            <ListeSatiri ton="deniz" baslik={`${dosya.kayit}${dosya.muvekkil ? ` · ${dosya.muvekkil}` : ""}`} alt={[dosya.merci ? gorunenMahkeme(dosya.merci) : "", dosya.esas ? `${dosya.esas} Esas` : ""].filter(Boolean).join(" · ") || undefined} eylemler={evrak.onaylandi || evrak.bekliyor ? undefined : <button type="button" className="btn sm" onClick={() => dosyaSec("")}>Değiştir</button>} />
          </ListeKarti>
        ) : (
          <ListeKarti baslik="Hangi dosya?" etiket="Hangi dosya?">
            {eslesme.yakin.map((d) => (
              <ListeSatiri key={d.kayit} ton="tas" baslik={`${d.kayit}${d.muvekkil ? ` · ${d.muvekkil}` : ""}`} alt={[d.merci ? gorunenMahkeme(d.merci) : "", d.esas ? `${d.esas} Esas` : ""].filter(Boolean).join(" · ") || undefined} onClick={() => dosyaSec(d.kayit)} />
            ))}
            <li className="ls uy-secici">
              <KayitSecici dosya muvekkil={false} deger={null} onSec={(s) => s && dosyaSec(s.no)} bugun={bugunIso} etiket="Başka bir dosya" />
              <button type="button" className="btn" onClick={() => { onKapat(); yeni.ac("Dosya"); }}>Yeni dosya aç</button>
            </li>
          </ListeKarti>
        )}
        {dosya && o2 ? <OneriFormu key={`${dosya.kayit}|${t.tur.deger}|${t.durusmaTarihi.deger}`} evrak={evrak} dosya={dosya} oneri={o2} simdi={simdi} onKapat={onKapat} /> : null}
      </div>
      {!dosya ? (
        <div className="btn-row uy-alt">
          <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
          <span className="small muted">Önerileri görmek için dosyayı seçin.</span>
        </div>
      ) : null}
    </Pencere>
  );
}

/** The proposals as switches, each with its reason; the tebligat day and the check box when a süre is ticked; the one button. */
function OneriFormu({ evrak, dosya, oneri, simdi, onKapat }: { evrak: UyapEvraki; dosya: EslesenDosya; oneri: Oneriler; simdi: Date; onKapat: () => void }) {
  const o = useOturum();
  const komut = useKomut();
  const t = evrak.tani;
  const bugunIso = bugun(simdi);
  const [secim, setSecim] = useState(() => varsayilanSecim(oneri));
  const [kanal, setKanal] = useState(UETS);
  const [gun, setGun] = useState("");
  const [ivedi, setIvedi] = useState(false);
  const [evrakKontrol, setEvrakKontrol] = useState(false);
  const [takvim, setTakvim] = useState(() => takvimBaslangici("sure"));
  // nothing moves by accident (N-06): the day in the list stays until the lawyer picks the paper's day
  const [hangi, setHangi] = useState<"uyap" | "liste">("liste");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const koy = (k: keyof typeof secim) => (v: boolean) => setSecim((s) => ({ ...s, [k]: v }));
  const yazabilir = o.magaza !== null && o.profil !== null;
  const uets = kanal === UETS;
  const h = oneri.sure && secim.sure ? sureHesabi({ kuralId: oneri.sure.kuralId, tebligat: uets ? "uets" : kanal === "Tefhim" ? "tefhim" : "fiziki", gun, n: "", birim: "gun", ivedi, tutuklu: false }, bugunIso) : null;
  const d = oneri.durusma;
  const durusmaVar = d.durum === "yeni" || d.durum === "farkli";

  const kapali = evrak.onaylandi || evrak.bekliyor === true;
  const eksik = evrak.onaylandi
    ? "Bu evrak onaylandı."
    : evrak.bekliyor
    ? "Bu evrak yazılmayı bekliyor (Ayarlar › Veri ve bakım)."
    : !Object.entries(secim).some(([k, v]) => v && (k !== "sure" || oneri.sure) && (k !== "durusma" || durusmaVar) && (k !== "belge" || oneri.belge.mumkun))
      ? "Kaydedilecek bir şey seçilmedi."
      : secim.sure && oneri.sure && !gun
        ? "Tebliğ tarihini yazın."
        : h?.durum === "hata"
          ? h.metin
          : secim.sure && oneri.sure && !evrakKontrol
            ? "Evrakı kontrol ettiğinizi işaretleyin."
            : "";

  async function onayla() {
    setHata("");
    setMesgul(true);
    try {
      let belge = evrak.drive;
      if (secim.belge && oneri.belge.mumkun && !belge) {
        const drive = await o.islem.drive();
        if (!drive || !o.magaza) {
          setHata("Drive'a ulaşılamadı; hiçbir şey kaydedilmedi. Biraz sonra yeniden deneyin.");
          return;
        }
        const ad = evrakDosyaAdi({ tarih: t.tarih.deger || bugunIso, ...(dosya.muvekkil ? { muvekkil: dosya.muvekkil } : {}), ...(dosya.esas ? { esas: dosya.esas } : {}), tur: t.tur.deger, uzanti: evrak.bicim === "pdf" ? "pdf" : "udf" });
        const r = await evrakiDriveKaydet(drive, o.magaza, { dosya: dosya.kayit, ad, bicim: evrak.bicim, bayt: evrak.bayt });
        if (!r.ok) {
          setHata(`Drive'a kaydedilmedi; hiçbir şey yazılmadı. ${hataMetni(r.kod, r.p ?? {})}`);
          return;
        }
        belge = r.deger;
        evrakDegistir(o.islem, evrak.id, { drive: belge });
      }
      const sure = secim.sure && oneri.sure && h?.girdi ? h.girdi : null;
      const turAdi = EVRAK_TURU_ADI[t.tur.deger];
      const y = await komut.calistir("uyapEvrakIsle", {
        dosya: dosya.kayit,
        evrak: turAdi,
        ...(secim.belge && belge ? { belge } : {}),
        ...(sure ? { tebligat: { tebligTarihi: sure.baslangic, konu: [turAdi, t.esasNo.deger ? `${t.esasNo.deger} Esas` : ""].filter(Boolean).join(" · "), kanal, evrakKontrol, sure: { kaynak: "uygulama", ...sure, takvim: takvimIstegi("sure", takvim, true) as string } } } : {}),
        ...(secim.durusma && d.durum === "yeni" ? { durusma: { tarih: d.tarih, ...(d.saat ? { saat: d.saat } : {}) } } : {}),
        ...(secim.durusma && d.durum === "farkli" && hangi === "uyap" ? { durusmaTasi: { kayitNo: d.liste.kayit, tarih: d.tarih, ...(d.saat ? { saat: d.saat } : {}) } } : {}),
        ...(secim.gorev ? { gorev: { is: oneri.gorev.is, ...(dosya.sorumlu ? { sorumlu: dosya.sorumlu } : {}), ...(sure ? { son: sure.guvenli, takvim: takvimIstegi("gorev", takvim, true) as string } : {}) } } : {}),
        ...(secim.not ? { not: oneri.not.metin } : {}),
      });
      if (!alindi(y)) return;
      // approved only when it is written; until then the paper waits with its command (audit F02)
      evrakDegistir(o.islem, evrak.id, { ...(kaydedildi(y) ? { onaylandi: true } : { bekleyen: bekleyenKomutNo(y) }), ...(sure ? { sonuc: { teblig: sure.baslangic, tebligSayilir: tebligSayilir(uets, sure.baslangic), sonGun: sure.sonGun } } : {}) });
      onKapat();
    } finally {
      setMesgul(false);
    }
  }

  return (
    <FormKarti baslik="Öneriler" etiket="Öneriler">
      <FormSatiri><Anahtar etiket="Dosyanın Drive klasörüne kaydet" aciklama={oneri.belge.neden} acik={secim.belge && oneri.belge.mumkun} devre={!oneri.belge.mumkun || kapali} onDegis={koy("belge")} /></FormSatiri>
      {oneri.sure ? (
        <>
          <FormSatiri><Anahtar etiket={`Süre: ${oneri.sure.ad}`} aciklama={oneri.sure.neden} acik={secim.sure} devre={kapali} onDegis={koy("sure")} /></FormSatiri>
          {secim.sure ? (
            <>
              <FormSatiri etiket="Nasıl geldi?" htmlFor="uy-kanal">
                <select id="uy-kanal" className="select" value={kanal} onChange={(e) => setKanal(e.target.value)}>
                  {KANALLAR.map((k) => <option key={k.deger} value={k.deger}>{k.ad}</option>)}
                </select>
              </FormSatiri>
              <FormSatiri etiket="Tebliğ tarihi?" htmlFor="uy-teblig" not={uets ? "e-Tebligatta adrese ulaştığı gün; tebliğ, ondan sonraki 5. günün sonunda sayılır." : undefined}>
                <TarihAlani id="uy-teblig" deger={gun} onDegis={setGun} simdi={simdi} kisayol={false} />
              </FormSatiri>
              {t.ulasmaGunu && gun !== t.ulasmaGunu ? (
                <FormSatiri><button type="button" className="btn sm" onClick={() => { setKanal(UETS); setGun(t.ulasmaGunu); }}>Evraktaki ulaşma günü {gunMetni(t.ulasmaGunu)}</button></FormSatiri>
              ) : null}
              <FormSatiri><Anahtar etiket="Adli tatilde görülen iş" aciklama="İş davaları, nafaka, tedbir, iflas ve çekişmesiz yargı gibi işlerde adli tatil süreyi uzatmaz (HMK m.103). Böyle bir işse açın; kapalıyken tatile denk gelen süre tatilden sonraya uzatılır." acik={ivedi} onDegis={setIvedi} /></FormSatiri>
              {h?.durum === "tamam" ? (
                <FormSatiri etiket="Son gün">
                  <div className="uy-son" aria-live="polite">
                    <p className="hk-buyuk num">{h.son}</p>
                    {uets && gun ? <p className="small">Ulaşma {gunMetni(gun)} · tebliğ sayılır {gunMetni(tebligSayilir(true, gun))}</p> : null}
                    <ol className="hk-adimlar">{h.adimlar.map((a, i) => <li key={`${i}-${a}`}>{a}</li>)}</ol>
                  </div>
                </FormSatiri>
              ) : null}
              <FormSatiri><label className="small"><input type="checkbox" checked={evrakKontrol} onChange={(e) => setEvrakKontrol(e.target.checked)} /> Evraktan kontrol ettim</label></FormSatiri>
            </>
          ) : null}
        </>
      ) : null}
      {d.durum === "yeni" ? <FormSatiri><Anahtar etiket="Duruşmayı listeye ve takvime ekle" aciklama={d.neden} acik={secim.durusma} devre={kapali} onDegis={koy("durusma")} /></FormSatiri> : null}
      {d.durum === "farkli" ? (
        <>
          <FormSatiri><Anahtar etiket="Duruşma gününü düzelt" aciklama={d.neden} acik={secim.durusma} devre={kapali} onDegis={koy("durusma")} /></FormSatiri>
          {secim.durusma ? (
            <FormSatiri etiket="Hangisi doğru?">
              <div className="seg" role="group" aria-label="Hangi duruşma günü doğru">
                <button type="button" aria-pressed={hangi === "uyap"} onClick={() => setHangi("uyap")}>UYAP'taki {gunMetni(d.tarih)}</button>
                <button type="button" aria-pressed={hangi === "liste"} onClick={() => setHangi("liste")}>Listedeki {gunMetni(d.liste.tarih)}</button>
              </div>
            </FormSatiri>
          ) : null}
        </>
      ) : null}
      <FormSatiri><Anahtar etiket="Görev aç" aciklama={`${oneri.gorev.is}. ${oneri.gorev.neden}`} acik={secim.gorev} devre={kapali} onDegis={koy("gorev")} /></FormSatiri>
      {secim.sure && oneri.sure && !evrak.onaylandi && !evrak.bekliyor ? (
        <FormSatiri><TakvimSecimi tur="sure" dosya={dosya.kayit} gun="x" sorumlu={o.profil?.kisa ?? ""} deger={takvim} onDegis={setTakvim} /></FormSatiri>
      ) : null}
      <FormSatiri><Anahtar etiket="Dosya geçmişine not" aciklama={oneri.not.metin} acik={secim.not} devre={kapali} onDegis={koy("not")} /></FormSatiri>
      {hata ? <p className="err" role="alert">{hata}</p> : null}
      <div className="btn-row uy-alt">
        {yazabilir ? <KaydetDugmesi type="button" calisiyor={mesgul || komut.calisiyor} disabled={eksik !== ""} onClick={() => void onayla()}>Onayla ve kaydet</KaydetDugmesi> : null}
        <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
        {eksik && yazabilir ? <span className="small muted">{eksik}</span> : null}
      </div>
    </FormKarti>
  );
}
