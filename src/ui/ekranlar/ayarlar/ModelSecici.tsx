import { useEffect, useMemo, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { asistanSecenekleri, varsayilanModel } from "../../../oturum/asistanModeller";
import { favoriGecerli, type ModelFavorisi } from "../../../oturum/modelFavori";
import type { ModelGrubu, ModelSecenekleriOturum } from "../../../oturum/oturum";
import { ListeKarti, ListeSatiri } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { EFOR_SEVIYELERI, eforDegeri, eforSeviyesi, eforVarMi, type EforSeviyesi } from "./eforSeviye";
import { AsistanModelleri } from "./AsistanModelleri";
import { grupAdresi } from "./gruplar";
import { modelEtiketi } from "./modelEtiket";
import { modelAdi, ModelPenceresi } from "./ModelPenceresi";
import { useModelFavorileri } from "./modelFavoriKanca";

/** One option carries both the key and the model: the key reference never holds a "|", the model may. */
const degerYaz = (anahtar: string, model: string) => `${anahtar}|${model}`;
const degerOku = (d: string): { anahtar: string; model: string } => {
  const i = d.indexOf("|");
  return { anahtar: d.slice(0, i), model: d.slice(i + 1) };
};
const TUM = "__tum__";
const VARSAYILAN = "__varsayilan__";

/** The keys' lists as the relay gave them; an old relay's one list stands as one group without a key reference. */
function gruplariAl(sec: ModelSecenekleriOturum): ModelGrubu[] {
  return sec.gruplar.length ? sec.gruplar : sec.modeller.length ? [{ anahtar: "", kapsam: "kendi", ad: "", saglayici: sec.saglayici, son4: "", varsayilan: sec.varsayilan, modeller: sec.modeller }] : [];
}

/** The text of one model in the picker: the person's short name, else the readable label, with the maker when the name does not carry it. */
function secenekMetni(f: ModelFavorisi | undefined, g: ModelGrubu, model: string): string {
  const e = modelEtiketi(model);
  if (f?.ad) return f.ad;
  const yapimci = e.saglayici || g.saglayici;
  return [e.ad, /^(diger|diğer|other)$/i.test(yapimci) ? "" : yapimci].filter(Boolean).join(" · ");
}

/**
 * The model a person asks, and with how much effort. First the favourites (their short name, else a readable label), then
 * "Tüm modeller…" with every model of every key. With no favourite the key's default model stands, by its label. Effort is
 * three plain levels, shown only when the chosen model has an effort setting. The choice is kept on this device and used
 * from the next question on. `dar` is the compact form of the Asistan header; `satir` is the Agent panel's one small line,
 * which only names the choice made in Ayarlar and links there. When the office has named its two models, a lawyer's `dar` and `satir`
 * forms show only "Hızlı" and "Ayrıntılı", never a model id or an effort level.
 */
export function ModelSecici({ dar = false, satir = false, tazele = 0, ofisAdlandirma = false }: { dar?: boolean; satir?: boolean; tazele?: number; /** The person may name the office's two models (Hızlı, Ayrıntılı). */ ofisAdlandirma?: boolean }) {
  const oturum = useOturum();
  const yonetici = useYonetici();
  const fav = useModelFavorileri();
  const [sec, setSec] = useState<ModelSecenekleriOturum | null>(null);
  const [ileti, setIleti] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [tumAcik, setTumAcik] = useState(false);
  const secim = oturum.modelSecimi;

  useEffect(() => {
    let iptal = false;
    void oturum.islem.modelSecenekleri().then((s) => {
      if (iptal) return;
      setSec(s.ok ? s.deger : null);
      setIleti(s.ok ? (s.deger.bildirim ?? "") : s.kod === "anahtar_yok" ? "Henüz anahtar yok." : hataMetni(s.kod, s.p));
    });
    return () => {
      iptal = true;
    };
    // read when the panel opens and again after a key was added or removed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tazele]);

  const gruplar = useMemo(() => (sec ? gruplariAl(sec) : []), [sec]);
  // on a screen the choice is for now; in Ayarlar it is the person's default
  const ekranda = dar || satir;
  const secimYaz = (anahtar: string, model: string) => {
    const y = { model, ...(anahtar ? { anahtar } : { anahtar: "" }) };
    if (ekranda) oturum.islem.modelGecici(y);
    else void oturum.islem.modelSecimiYaz(y);
  };
  const ofisSec = asistanSecenekleri(oturum.magaza);

  async function dene() {
    if (mesgul) return;
    setMesgul(true);
    setIleti("Deneniyor…");
    const s = await oturum.islem.anahtarDene();
    setMesgul(false);
    setIleti(s.ok ? `Çalışıyor${s.deger.model ? ` · ${modelAdi(undefined, s.deger.model)}` : ""}` : `Çalışmadı. ${hataMetni(s.kod, s.p)}`);
  }

  if (!sec) return dar || satir ? null : <p role="status" className="small muted ay-not">{ileti || "Modeller okunuyor…"}</p>;
  const kisisel = ekranda ? secim : oturum.modelVarsayilan;
  const asil = varsayilanModel(oturum.modelVarsayilan, oturum.magaza);
  const simdiki = varsayilanModel(kisisel, oturum.magaza);
  const etkinGrup = gruplar.find((g) => g.anahtar === simdiki.anahtar) ?? gruplar[0];
  const etkinModel = simdiki.model || etkinGrup?.varsayilan || "";
  const favoriler = favoriGecerli(fav.liste, gruplar.map((g) => g.anahtar)).flatMap((f) => {
    const g = gruplar.find((x) => x.anahtar === f.anahtar);
    return g && g.modeller.includes(f.model) ? [{ f, g }] : [];
  });
  // the office's own two are named by what the office wrote, whether or not that key lists them
  const buroMu = (x: { anahtar: string; model: string }) => ofisSec.some((o) => o.anahtar === x.anahtar && o.model === x.model);
  const etkinDeger = buroMu(simdiki) ? degerYaz(simdiki.anahtar, simdiki.model) : etkinGrup ? degerYaz(etkinGrup.anahtar, etkinModel) : "";
  const asilDeger = buroMu(asil) ? degerYaz(asil.anahtar, asil.model) : degerYaz(asil.anahtar || etkinGrup?.anahtar || "", asil.model || etkinGrup?.varsayilan || "");
  const isaret = (deger: string, metin: string) => (deger === asilDeger ? `${metin} (varsayılan)` : metin);
  // the starred models say which key they are read from, when the person has more than one
  const yildizli = favoriler.filter(({ f }) => !ofisSec.some((x) => x.anahtar === f.anahtar && x.model === f.model));
  const gorunen = new Set([...ofisSec.map((x) => degerYaz(x.anahtar, x.model)), ...yildizli.map(({ f }) => degerYaz(f.anahtar, f.model))]);

  const model = gruplar.length ? (
    <select
      className="select mm-sec"
      aria-label="Model"
      value={etkinDeger}
      onChange={(e) => {
        if (e.target.value === TUM) {
          setTumAcik(true);
          return;
        }
        if (e.target.value === VARSAYILAN) {
          void oturum.islem.modelSecimiYaz({ model: etkinModel, anahtar: etkinGrup?.anahtar ?? "" });
          return;
        }
        const o = degerOku(e.target.value);
        secimYaz(o.anahtar, o.model);
      }}
    >
      {etkinModel ? null : <option value="">Model seçin</option>}
      {ofisSec.length ? (
        <optgroup label="Büro">
          {ofisSec.map((x) => <option key={x.id} value={degerYaz(x.anahtar, x.model)}>{isaret(degerYaz(x.anahtar, x.model), x.ad)}</option>)}
        </optgroup>
      ) : null}
      {yildizli.length ? (
        <optgroup label="Yıldızlı">
          {yildizli.map(({ f, g }) => <option key={degerYaz(f.anahtar, f.model)} value={degerYaz(f.anahtar, f.model)}>{isaret(degerYaz(f.anahtar, f.model), `${secenekMetni(f, g, f.model)}${gruplar.length > 1 && g.ad ? ` · ${g.ad}` : ""}`)}</option>)}
        </optgroup>
      ) : null}
      {etkinModel && etkinGrup && !gorunen.has(etkinDeger) ? (
        <optgroup label={etkinDeger === asilDeger ? "Varsayılan" : "Seçili"}>
          <option value={etkinDeger}>{isaret(etkinDeger, secenekMetni(undefined, etkinGrup, etkinModel))}</option>
        </optgroup>
      ) : null}
      {ekranda && etkinModel && etkinDeger !== asilDeger ? <option value={VARSAYILAN}>✓ Bunu varsayılan yap</option> : null}
      <option value={TUM}>Tüm modeller ve yıldızlar…</option>
    </select>
  ) : (
    <input className="input" aria-label="Model" placeholder="Model adını yazın" value={secim.model} onChange={(e) => void oturum.islem.modelSecimiYaz({ model: e.target.value })} />
  );

  const eforlar = sec.eforlar;
  const eforVar = eforVarMi(etkinModel, eforlar);
  const efor = eforVar ? (
    <select className="select sm" aria-label="Efor" value={eforSeviyesi(secim.efor, eforlar)} onChange={(e) => void oturum.islem.modelSecimiYaz({ efor: eforDegeri(e.target.value as EforSeviyesi, eforlar) })}>
      {EFOR_SEVIYELERI.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
    </select>
  ) : null;
  const tum = tumAcik ? <ModelPenceresi baslik="Model seç" gruplar={gruplar} secili={{ anahtar: etkinGrup?.anahtar ?? "", model: etkinModel }} onSec={secimYaz} onKapat={() => setTumAcik(false)} yildiz /> : null;

  if (ekranda) {
    // no model chosen: a yönetici gets one calm line to the setting, everyone else nothing technical
    if (!etkinModel) return satir && yonetici ? <p className="ag-model small muted">Asistan için <a href={grupAdresi("asistan")}>Ayarlar › Asistan</a>’dan model seçin</p> : null;
    return (
      <span className="model-sec mm-ekran">
        {model}
        {dar ? efor : null}
        {tum}
      </span>
    );
  }
  const adGoster = etkinModel ? modelAdi(favoriler.find(({ f }) => f.anahtar === etkinGrup?.anahtar && f.model === etkinModel)?.f, etkinModel) : "Seçilmedi";
  const seviye = eforSeviyesi(secim.efor, eforlar);
  return (
    <>
      <ListeKarti baslik="Benim modelim" etiket="Benim modelim" bilgi={<button type="button" className="btn sm" disabled={mesgul} onClick={() => void dene()}>Seçimi dene</button>}>
        {gruplar.length ? (
          <ListeSatiri sinif="ay-model" ton="accent" baslik="Model" alt={adGoster} sag={<span className="ay-yon" aria-hidden="true">›</span>} onClick={() => setTumAcik(true)} />
        ) : (
          <ListeSatiri sinif="ay-model" ton="accent" baslik="Model" sag={<input className="input" aria-label="Model" placeholder="Model adını yazın" value={secim.model} onChange={(e) => void oturum.islem.modelSecimiYaz({ model: e.target.value })} />} />
        )}
        {eforVar ? (
          <ListeSatiri
            sinif="ay-efor"
            ton="tas"
            baslik="Ayrıntı düzeyi"
            sag={
              <div className="seg" role="group" aria-label="Ayrıntı düzeyi">
                {EFOR_SEVIYELERI.map((x) => <button key={x.id} type="button" aria-pressed={seviye === x.id} onClick={() => void oturum.islem.modelSecimiYaz({ efor: eforDegeri(x.id, eforlar) })}>{x.ad}</button>)}
              </div>
            }
          />
        ) : null}
      </ListeKarti>
      {ileti ? <p role="status" className="small muted ay-not">{ileti}</p> : null}
      <p className="small muted ay-not">Seçiminiz yalnız bu cihazda durur.</p>
      {ofisAdlandirma && gruplar.length ? <AsistanModelleri gruplar={gruplar} /> : null}
      {tum}
    </>
  );
}
