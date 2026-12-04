import { useId, useState, type FormEvent } from "react";
import { buroKodlari, yeniBuroRengi } from "../../../alan/buro/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import type { Red } from "../../../cekirdek/yanit";
import { baslikNorm } from "../../../cekirdek/metin";
import type { BuroProfili, EkipSatiri } from "../../../oturum/ayarVeri";
import type { BuroBaglanan, BuroKapisi } from "../../../oturum/buroTipleri";
import { alindi } from "../../../oturum/kayitSonucu";
import { FormAlani, FormIzgara, Pencere, PencereAlt } from "../../ds";
import { useKomut, useOturum } from "../../kancalar";

const KUTU_ADI: Record<string, string> = { durusma: "Duruşma takvimi", gorev: "Görev takvimi", muvekkil: "Müvekkil klasörü", sablon: "Şablon klasörü" };

const redMetni = (r: Red): string => {
  const kutu = KUTU_ADI[r.p?.neden ?? ""];
  return `${kutu ? `${kutu}: ` : ""}${hataMetni(r.kod, r.p)}`;
};

type Cevap = { tamam: boolean; metin: string } | null;

/** A pasted calendar or folder address with its own "Dene": what Google answered stands under the box until the text changes. */
function YerAlani({ id, ad, deger, onDegis, yardim, dene, saltMetni }: { id: string; ad: string; deger: string; onDegis: (v: string) => void; yardim: string; dene: (v: string) => ReturnType<BuroKapisi["takvimDene"]>; saltMetni: string }) {
  const [cevap, setCevap] = useState<{ icin: string; c: Cevap }>({ icin: "", c: null });
  const [mesgul, setMesgul] = useState(false);
  const gecerli = cevap.icin === deger ? cevap.c : null;
  const anlat = (b: BuroBaglanan): Cevap => ({ tamam: b.yazilir, metin: b.yazilir ? `“${b.ad}” bulundu.` : `“${b.ad}” bulundu ama yalnız okunur. ${saltMetni}` });
  return (
    <FormAlani etiket={ad} htmlFor={id} yardim={yardim}>
      <span className="buro-yer">
        <input id={id} className="input" autoComplete="off" value={deger} onChange={(e) => onDegis(e.target.value)} />
        <button type="button" className="btn" aria-label={`${ad}: dene`} disabled={mesgul || !deger.trim()} onClick={() => {
          setMesgul(true);
          void dene(deger.trim()).then((s) => {
            setCevap({ icin: deger, c: s.ok ? anlat(s.deger) : { tamam: false, metin: hataMetni(s.kod, s.p) } });
            setMesgul(false);
          });
        }}>{mesgul ? "Deneniyor…" : "Dene"}</button>
      </span>
      {gecerli ? <span role="status" className={gecerli.tamam ? "form-yardim buro-cevap-iyi" : "form-yardim buro-cevap-sorun"}>{gecerli.metin}</span> : null}
    </FormAlani>
  );
}

const TAKVIM_SALT = "Google Takvim’de ofis hesabına etkinlikleri değiştirme izni verin.";
const KLASOR_SALT = "Drive’da ofis hesabını bu klasöre düzenleyici yapın.";
const bagliNot = (bagli: string, bos: string) => (bagli ? "Bağlı. Değiştirmek için yenisini yapıştırın; boş kalırsa değişmez." : bos);

/**
 * "Büro ekle", and the same window for an existing büro other than the main one. Nothing is made in Google: the calendars
 * and folders are the ones the office made there, and the relay asks Google about each before it binds it. A büro is
 * switched off, never removed.
 */
export function BuroEklePenceresi({ kapi, buro, burolar, ekip, onKapat }: { kapi: BuroKapisi; buro: BuroProfili | null; burolar: readonly BuroProfili[]; ekip: readonly EkipSatiri[]; onKapat: () => void }) {
  const o = useOturum();
  const komut = useKomut();
  const kimlik = useId();
  const yeni = buro === null;
  const [kod, setKod] = useState(buro?.kod ?? "");
  const [ad, setAd] = useState(buro?.ad ?? "");
  const [tamAd, setTamAd] = useState(buro?.tamAd ?? "");
  const [renk, setRenk] = useState(buro?.renk || yeniBuroRengi(burolar.map((b) => b.renk)));
  const [durusma, setDurusma] = useState("");
  const [gorev, setGorev] = useState("");
  const [ayni, setAyni] = useState(!buro || buro.yerler.durusma === buro.yerler.gorev);
  const [muvekkil, setMuvekkil] = useState("");
  const [sablon, setSablon] = useState("");
  const [klasorYazma, setKlasorYazma] = useState(buro ? buro.klasorYazma : true);
  const calisiyor = (e: EkipSatiri) => Boolean(buro) && buroKodlari(e.buro).some((k) => baslikNorm(k) === baslikNorm(buro?.kod ?? ""));
  const [secilen, setSecilen] = useState<ReadonlySet<string>>(new Set());
  const [mesgul, setMesgul] = useState(false);
  const [sorun, setSorun] = useState("");
  const baslik = buro ? `${buro.kod} · büro` : "Büro ekle";

  async function bitir() {
    setMesgul(false);
    onKapat();
  }
  async function kaydet(e: FormEvent) {
    e.preventDefault();
    if (mesgul) return;
    setMesgul(true);
    setSorun("");
    const gorevDegeri = ayni ? durusma.trim() : gorev.trim();
    const s = await kapi.kaydet({
      yeni, kod: kod.trim(), ad: ad.trim(), renk: renk.toLowerCase(), klasorYazma,
      ...(durusma.trim() ? { durusma: durusma.trim() } : {}),
      ...(gorevDegeri ? { gorev: gorevDegeri } : {}),
      ...(muvekkil.trim() ? { muvekkil: muvekkil.trim() } : {}),
      ...(sablon.trim() ? { sablon: sablon.trim() } : {}),
      ...(secilen.size ? { kisiler: [...secilen] } : {}),
    });
    if (!s.ok) {
      setSorun(redMetni(s));
      setMesgul(false);
      return;
    }
    // the screens read the büro from the records again; the printed name is written after that, when the büro is known
    await o.islem.baglan();
    if (tamAd.trim() !== (buro?.tamAd ?? "")) {
      const y = await komut.calistir("buroProfiliKaydet", { kod: s.deger.kod, tamAd: tamAd.trim() });
      if (!alindi(y)) {
        setSorun("Büro kaydedildi; yalnız belgelerde yazan ad yazılamadı. Bu pencereyi kapatıp Düzenle ile yeniden deneyin.");
        setMesgul(false);
        return;
      }
    }
    await bitir();
  }
  async function anahtar(kapali: boolean) {
    if (!buro) return;
    setMesgul(true);
    setSorun("");
    const s = await kapi.anahtar({ kod: buro.kod, kapali });
    if (!s.ok) {
      setSorun(redMetni(s));
      setMesgul(false);
      return;
    }
    await o.islem.baglan();
    await bitir();
  }

  return (
    <Pencere baslik={baslik} onKapat={() => { if (!mesgul) onKapat(); }} disKapatir={false} boyut="M" alt={<PencereAlt onVazgec={onKapat} eylem="Kaydet" form={kimlik} calisiyor={mesgul} />}>
      <form id={kimlik} aria-label={baslik} onSubmit={(e) => void kaydet(e)}>
        <FormIzgara>
          {yeni ? (
            <FormAlani etiket="Kısa ad" htmlFor="be-kod" yardim="2–8 harf. Listelerde her kaydın yanında görünür; sonradan değişmez.">
              <input id="be-kod" className="input" autoComplete="off" maxLength={8} value={kod} onChange={(e) => setKod(e.target.value.toLocaleUpperCase("tr-TR"))} />
            </FormAlani>
          ) : null}
          <FormAlani etiket="Büro adı" htmlFor="be-ad"><input id="be-ad" className="input" value={ad} onChange={(e) => setAd(e.target.value)} /></FormAlani>
          <FormAlani etiket="Belgelerde yazan ad" htmlFor="be-tam"><input id="be-tam" className="input" value={tamAd} onChange={(e) => setTamAd(e.target.value)} /></FormAlani>
          <FormAlani etiket="Renk" htmlFor="be-renk"><input id="be-renk" type="color" className="buro-renk" value={renk} onChange={(e) => setRenk(e.target.value)} /></FormAlani>
          <YerAlani id="be-durusma" ad="Duruşma takvimi" deger={durusma} onDegis={setDurusma} saltMetni={TAKVIM_SALT} dene={(v) => kapi.takvimDene(v)} yardim={bagliNot(buro?.yerler.durusma ?? "", "Google Takvim’de açın, ofis hesabıyla paylaşın, “Takvim kimliği”ni kopyalayıp yapıştırın.")} />
          <FormAlani etiketsiz>
            <label className="small"><input type="checkbox" checked={ayni} onChange={(e) => setAyni(e.target.checked)} /> Görevler de bu takvime yazılsın</label>
          </FormAlani>
          {ayni ? null : <YerAlani id="be-gorev" ad="Görev takvimi" deger={gorev} onDegis={setGorev} saltMetni={TAKVIM_SALT} dene={(v) => kapi.takvimDene(v)} yardim={bagliNot(buro?.yerler.gorev ?? "", "Görevler için ayrı takvimin kimliği.")} />}
          <YerAlani id="be-muvekkil" ad="Müvekkil klasörü" deger={muvekkil} onDegis={setMuvekkil} saltMetni={KLASOR_SALT} dene={(v) => kapi.klasorDene(v, "muvekkil", kod.trim())} yardim={bagliNot(buro?.yerler.muvekkil ?? "", "Büronun müvekkil klasörlerinin durduğu Drive klasörünün adresi.")} />
          <YerAlani id="be-sablon" ad="Şablon klasörü" deger={sablon} onDegis={setSablon} saltMetni={KLASOR_SALT} dene={(v) => kapi.klasorDene(v, "sablon", kod.trim())} yardim={bagliNot(buro?.yerler.sablon ?? "", "İsteğe bağlı. Boşsa ana büronun şablonları kullanılır.")} />
          <FormAlani etiketsiz>
            <label className="small"><input type="checkbox" checked={klasorYazma} onChange={(e) => setKlasorYazma(e.target.checked)} /> Program bu büronun Drive klasörlerine yazabilsin</label>
          </FormAlani>
          <FormAlani etiketsiz yardim={yeni ? "Giriş yapanların listesi değişmez." : "Bürodan çıkarmak için Ekip’te kişiyi düzenleyin."}>
            <fieldset className="buro-kisiler">
              <legend className="small">Bu büroda da çalışanlar</legend>
              {ekip.filter((e) => e.aktif).map((e) => (
                <label key={e.kisa} className="small">
                  <input type="checkbox" checked={calisiyor(e) || secilen.has(e.kisa)} disabled={calisiyor(e)} onChange={(ev) => setSecilen((x) => { const y = new Set(x); if (ev.target.checked) y.add(e.kisa); else y.delete(e.kisa); return y; })} /> {e.ad || e.kisa}
                </label>
              ))}
            </fieldset>
          </FormAlani>
        </FormIzgara>
        {buro ? (
          <p className="small muted buro-kapat">
            {buro.kapali ? "Bu büro kapalı: yeni kayıtta sunulmaz." : "Kapatılan büro yeni kayıtta sunulmaz; kayıtları, takvimi ve klasörleri olduğu gibi kalır."}{" "}
            <button type="button" className="btn ghost sm" disabled={mesgul} onClick={() => void anahtar(!buro.kapali)}>{buro.kapali ? "Büroyu yeniden aç" : "Büroyu kapat"}</button>
          </p>
        ) : null}
        {sorun ? <p role="alert" className="small buro-cevap-sorun">{sorun}</p> : null}
      </form>
    </Pencere>
  );
}
