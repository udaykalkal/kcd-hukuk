import { useEffect, useMemo, useState } from "react";
import { DOSYA_SORU_ISTEMI, KONU_SORU_ISTEMI, type HukukiSoru } from "../../../alan/belge/sorgular";
import type { IctihatPlug } from "../../../servis/ictihat";
import { Ikon } from "../../app/Ikon";
import { useOturum } from "../../kancalar";
import { adayDurumu, type EmsalAday } from "../belge/emsalDurum";
import { EmsalBul, kunyeGirdisi, type EmsalBaglami } from "../belge/EmsalBul";
import { emsalDosyayaKaydet } from "../belge/emsalKaydet";
import { EmsalKarar } from "../belge/EmsalKarar";
import { IctihatArama, useKaynaklar } from "../hukuk/IctihatArama";
import type { AcikTaslak, KonusmaDosyasi } from "./AsistanKonusma";

/** The plain search of the Asistan panel: the words of the dosya's subject are searched at once. */
function SozlePanel({ plug, ilkSoz }: { plug: IctihatPlug; ilkSoz: string }) {
  const { kaynaklar, hata } = useKaynaklar(plug);
  return <IctihatArama plug={plug} kaynaklar={kaynaklar} hata={hata} ilkSoz={ilkSoz} />;
}

/**
 * "Emsal bul" inside the Asistan panel (§4i A 1): the same flow as the document window's (`EmsalBul`). In a dosya with no
 * draft open the questions come from the dosya itself (its fields, its saved Dava özeti, its latest notes) and a candidate is
 * kept in its Emsal list; without a dosya they come from the open paper. With a draft open a candidate can also go into it.
 * With no model key it is the plain İçtihat search, the dosya's subject already written in.
 */
export function AgentEmsal({ plug, dosya, bugun, taslak, konu = "", onGeri }: { /** The topic the lawyer typed with the command. */ konu?: string; plug: IctihatPlug; dosya?: KonusmaDosyasi | undefined; bugun: string; taslak?: AcikTaslak | undefined; onGeri: () => void }) {
  const oturum = useOturum();
  // asked once per open flow: no model at all, or an empty key list, leaves the search alone
  const [anahtarVar, setAnahtarVar] = useState<boolean | null>(null);
  const [acik, setAcik] = useState<{ a: EmsalAday; soru: HukukiSoru } | null>(null);
  const [ileti, setIleti] = useState<{ hata: boolean; metin: string } | null>(null);
  useEffect(() => {
    let canli = true;
    void oturum.islem.anahtarDurumu().then((s) => {
      // a host with no key store (the page's own model) answers by itself
      if (canli) setAnahtarVar(!s.ok || s.deger.kendiListe.length + s.deger.ofisListe.length > 0 || Boolean(s.deger.kendi ?? s.deger.ofis));
    });
    return () => {
      canli = false;
    };
    // asked once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the words selected in the open paper start the search, else the typed topic, else the file's own text. Said before anything runs.
  const [secili] = useState(() => (taslak?.baglam?.()?.secilen ?? "").trim());
  const [yazilan] = useState(() => (secili ? "" : konu.trim()));
  // a new topic starts a search of its own: the earlier questions and candidates are not shown as if they were its answer
  const [taslakId] = useState(() => (dosya ? `dosya:${dosya.kayitNo}` : `kagit:${taslak?.baglam?.()?.hedef.belge ?? ""}`) + (yazilan ? `|${yazilan}` : ""));
  const baglam: EmsalBaglami = useMemo(
    () => ({
      taslakId,
      taslak: () => {
        if (yazilan) return { ad: "Yazdığınız konu", metin: yazilan };
        if (dosya) return { ad: secili ? "Seçili metin" : dosya.baslik || dosya.kayitNo, metin: secili || (dosya.emsal?.metin ?? "") };
        const kagit = taslak?.baglam?.();
        return { ad: secili ? "Seçili metin" : (kagit?.ad ?? ""), metin: secili || (kagit?.metin ?? "") };
      },
      dosyaNo: dosya?.kayitNo ?? "",
      ...(yazilan ? { soruIstemi: KONU_SORU_ISTEMI } : dosya ? { soruIstemi: DOSYA_SORU_ISTEMI } : {}),
      ozet: "",
      adlar: dosya?.emsal?.adlar ?? [],
      bugun,
      oturum: oturum.islem,
    }),
    [taslakId, secili, yazilan, dosya, taslak, bugun, oturum.islem],
  );

  function kararAc(a: EmsalAday, soru: HukukiSoru) {
    adayDurumu(taslakId, a.k.kimlik, "incelendi");
    setAcik({ a, soru });
  }
  async function dosyayaEkle(a: EmsalAday, soru: HukukiSoru) {
    if (!dosya) return;
    const s = await emsalDosyayaKaydet(oturum.islem, dosya.kayitNo, kunyeGirdisi(a.k), soru, a.puan?.yon);
    if (!s || !s.hata) adayDurumu(taslakId, a.k.kimlik, "eklendi");
    setIleti(s ?? { hata: false, metin: "Bu karar dosyanın Emsal listesinde zaten var." });
  }
  function taslagaEkle(a: EmsalAday) {
    if (taslak?.atifEkle?.(kunyeGirdisi(a.k))) setIleti({ hata: false, metin: "Karar taslağa eklendi." });
  }
  function alintiEkle(ek: { alinti: string } | { ozet: string }) {
    if (!acik || !taslak?.emsalEkle?.(kunyeGirdisi(acik.a.k), ek, acik.soru, acik.a.puan?.yon)) return;
    adayDurumu(taslakId, acik.a.k.kimlik, "eklendi");
    setAcik(null);
    setIleti({ hata: false, metin: "Karar taslağa eklendi." });
  }

  return (
    <div className="ag-emsal">
      <div className="ag-emsal-bas">
        <button type="button" className="btn ghost sm" onClick={onGeri}><Ikon ad="chevL" sm />Konuşmaya dön</button>
      </div>
      {secili ? <p className="small muted" role="status">Arama seçtiğiniz sözlerden başlayacak: “{secili.length > 160 ? `${secili.slice(0, 157)}…` : secili}”</p> : null}
      {yazilan ? <p className="small muted" role="status">Arama yazdığınız konudan başlayacak: “{yazilan.length > 160 ? `${yazilan.slice(0, 157)}…` : yazilan}”</p> : null}
      {anahtarVar === null ? null : anahtarVar ? (
        <>
          <EmsalBul
            plug={plug}
            baglam={baglam}
            onAc={kararAc}
            onAnahtarYok={() => setAnahtarVar(false)}
            eylem={(a, soru) => (
              <>
                {dosya && a.durum !== "eklendi" ? <button type="button" className="btn sm" onClick={() => void dosyayaEkle(a, soru)}>Dosyanın emsallerine ekle</button> : null}
                {taslak?.atifEkle ? <button type="button" className="btn sm ghost" onClick={() => taslagaEkle(a)}>Taslağa ekle</button> : null}
              </>
            )}
          />
          {ileti ? <p className={ileti.hata ? "err small" : "small muted"} role={ileti.hata ? "alert" : "status"}>{ileti.metin}</p> : null}
        </>
      ) : (
        <>
          <p className="small muted">Emsal bul için bir model anahtarı gerekir (Ayarlar › Asistan). Sözcükle arama çalışır.</p>
          <SozlePanel plug={plug} ilkSoz={yazilan || (dosya?.baslik ?? "")} />
        </>
      )}
      {acik ? (
        <EmsalKarar
          plug={plug}
          karar={acik.a.k}
          soru={acik.soru}
          puan={acik.a.puan}
          ozet={taslak?.emsalEkle ? { oturum: oturum.islem, bugun } : undefined}
          onKapat={() => setAcik(null)}
          onAlinti={taslak?.emsalEkle ? (parca) => alintiEkle({ alinti: parca }) : undefined}
          onOzet={taslak?.emsalEkle ? (cumle) => alintiEkle({ ozet: cumle }) : undefined}
        />
      ) : null}
    </div>
  );
}
