import { useEffect, useMemo, useState } from "react";
import { hataMetni } from "../../../cekirdek/hata";
import { baslikNorm as katla } from "../../../cekirdek/metin";
import { asistanSecenekleri } from "../../../oturum/asistanModeller";
import { favoriGecerli, favoriMi, type ModelFavorisi } from "../../../oturum/modelFavori";
import type { ModelGrubu, ModelSecenekleriOturum } from "../../../oturum/oturum";
import { Kart, Pencere } from "../../ds";
import { useOturum, useYonetici } from "../../kancalar";
import { EFOR_SEVIYELERI, eforDegeri, eforSeviyesi, eforVarMi, type EforSeviyesi } from "./eforSeviye";
import { AsistanModelleri } from "./AsistanModelleri";
import { grupAdresi } from "./gruplar";
import { modelEtiketi } from "./modelEtiket";
import { useModelFavorileri } from "./modelFavoriKanca";

/** One option carries both the key and the model: the key reference never holds a "|", the model may. */
const degerYaz = (anahtar: string, model: string) => `${anahtar}|${model}`;
const degerOku = (d: string): { anahtar: string; model: string } => {
  const i = d.indexOf("|");
  return { anahtar: d.slice(0, i), model: d.slice(i + 1) };
};
const TUM = "__tum__";
/** Rows drawn per key in a long list before "Daha fazla göster". */
const SAYFA = 40;

const grupAdi = (g: ModelGrubu) => g.ad || g.saglayici;

/** The keys' lists as the relay gave them; an old relay's one list stands as one group without a key reference. */
function gruplariAl(sec: ModelSecenekleriOturum): ModelGrubu[] {
  return sec.gruplar.length ? sec.gruplar : sec.modeller.length ? [{ anahtar: "", kapsam: "kendi", ad: "", saglayici: sec.saglayici, son4: "", varsayilan: sec.varsayilan, modeller: sec.modeller }] : [];
}

/** The text of one model in the picker: the person's short name, else the readable label, with the maker when the name does not carry it. */
function secenekMetni(f: ModelFavorisi | undefined, g: ModelGrubu, model: string): string {
  const e = modelEtiketi(model);
  if (f?.ad) return f.ad;
  return [e.ad, e.saglayici || g.saglayici].filter(Boolean).join(" · ");
}

/** "Tüm modeller…": every model of every key, searchable, grouped by key; the raw id stays in small text. */
function TumModeller({ gruplar, secili, onSec, onKapat }: { gruplar: readonly ModelGrubu[]; secili: { anahtar: string; model: string }; onSec: (anahtar: string, model: string) => void; onKapat: () => void }) {
  const [ara, setAra] = useState("");
  const [kadar, setKadar] = useState<Record<string, number>>({});
  const q = katla(ara);
  return (
    <Pencere baslik="Tüm modeller" onKapat={onKapat} boyut="M">
      <input className="input" type="search" aria-label="Model ara" placeholder="Model ara: ad, sağlayıcı, kimlik" value={ara} onChange={(e) => setAra(e.target.value)} autoFocus />
      <div className="mm-gruplar">
        {gruplar.map((g) => {
          const uyan = g.modeller.filter((m) => !q || katla(`${m} ${modelEtiketi(m).etiket} ${grupAdi(g)}`).includes(q));
          if (q && uyan.length === 0) return null;
          const adet = kadar[g.anahtar] ?? SAYFA;
          return (
            <section key={g.anahtar} aria-label={`${grupAdi(g)} modelleri`}>
              <h4 className="mm-grup">{grupAdi(g)} <span className="muted">· {g.saglayici}</span></h4>
              {g.modeller.length === 0 ? <p className="small muted">Model listesi alınamadı</p> : null}
              <ul className="mm-liste">
                {uyan.slice(0, adet).map((m) => {
                  const e = modelEtiketi(m);
                  const buSecili = secili.anahtar === g.anahtar && secili.model === m;
                  return (
                    <li key={m}>
                      <button type="button" className="mm-model" aria-pressed={buSecili} onClick={() => { onSec(g.anahtar, m); onKapat(); }}>
                        <span className="mm-ad">{e.etiket || m}</span>
                        <span className="mm-id">{m}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {uyan.length > adet ? <button type="button" className="btn sm" onClick={() => setKadar({ ...kadar, [g.anahtar]: adet + SAYFA })}>Daha fazla göster ({Math.min(SAYFA, uyan.length - adet)})</button> : null}
            </section>
          );
        })}
      </div>
    </Pencere>
  );
}

/** A short-name box that keeps what is typed until the person leaves it (a space typed on the way must survive). */
function KisaAd({ etiket, deger, onKaydet }: { etiket: string; deger: string; onKaydet: (ad: string) => void }) {
  const [taslak, setTaslak] = useState(deger);
  useEffect(() => setTaslak(deger), [deger]);
  return (
    <input className="input mm-kisa" aria-label={etiket} placeholder="Kısa ad (isteğe bağlı)" maxLength={24} value={taslak} onChange={(e) => setTaslak(e.target.value)} onBlur={() => onKaydet(taslak)} onKeyDown={(e) => { if (e.key === "Enter") onKaydet(taslak); }} />
  );
}

/** Under each key's models: a star per model and, for a starred one, an optional short name. */
function Favoriler({ gruplar }: { gruplar: readonly ModelGrubu[] }) {
  const fav = useModelFavorileri();
  const [ara, setAra] = useState("");
  const [kadar, setKadar] = useState<Record<string, number>>({});
  const q = katla(ara);
  const anahtarlar = gruplar.map((g) => g.anahtar);
  const adet = favoriGecerli(fav.liste, anahtarlar).length;
  return (
    <Kart
      baslik="Sık kullandığım modeller"
      aciklama="Yıldızladığınız modeller, Asistan’ın model seçiminde en başta durur; isterseniz kısa bir ad verin. Her kişinin anahtarları farklı olduğundan liste kişiye özeldir; bu cihazda, yalnız sizin için durur."
      durum={adet ? `${adet} model yıldızlı` : "Henüz yıldızlı model yok. Asistan, anahtarın varsayılan modelini kullanır."}
    >
      <input className="input" type="search" aria-label="Modellerde ara" placeholder="Modellerde ara" value={ara} onChange={(e) => setAra(e.target.value)} />
      {gruplar.map((g) => {
        const uyan = g.modeller.filter((m) => !q || katla(`${m} ${modelEtiketi(m).etiket}`).includes(q));
        // starred ones lead their key's list
        const sirali = [...uyan.filter((m) => favoriMi(fav.liste, g.anahtar, m)), ...uyan.filter((m) => !favoriMi(fav.liste, g.anahtar, m))];
        const sayi = kadar[g.anahtar] ?? SAYFA;
        return (
          <details key={g.anahtar} className="mm-anahtar" open={gruplar.length === 1 || q !== ""}>
            <summary>{grupAdi(g)} <span className="muted">· {g.saglayici} · {g.modeller.length} model</span></summary>
            {g.modeller.length === 0 ? <p className="small muted">Model listesi alınamadı</p> : null}
            <ul className="mm-liste">
              {sirali.slice(0, sayi).map((m) => {
                const e = modelEtiketi(m);
                const yildiz = favoriMi(fav.liste, g.anahtar, m);
                const kayit = fav.liste.find((f) => f.anahtar === g.anahtar && f.model === m);
                const ad = e.ad || m;
                return (
                  <li key={m} className="mm-satir">
                    <button type="button" className={yildiz ? "mm-yildiz on" : "mm-yildiz"} aria-pressed={yildiz} aria-label={`${ad}: sık kullanılanlara ${yildiz ? "çıkar" : "ekle"}`} onClick={() => fav.degistir(g.anahtar, m)}>{yildiz ? "★" : "☆"}</button>
                    <span className="mm-metin">
                      <span className="mm-ad">{e.etiket || m}</span>
                      <span className="mm-id">{m}</span>
                    </span>
                    {yildiz ? <KisaAd etiket={`${ad} için kısa ad`} deger={kayit?.ad ?? ""} onKaydet={(yeni) => fav.adlandir(g.anahtar, m, yeni)} /> : null}
                  </li>
                );
              })}
            </ul>
            {sirali.length > sayi ? <button type="button" className="btn sm" onClick={() => setKadar({ ...kadar, [g.anahtar]: sayi + SAYFA })}>Daha fazla göster ({Math.min(SAYFA, sirali.length - sayi)})</button> : null}
          </details>
        );
      })}
    </Kart>
  );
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
  const secimYaz = (anahtar: string, model: string) => void oturum.islem.modelSecimiYaz({ model, ...(anahtar ? { anahtar } : {}) });
  const ofisSec = asistanSecenekleri(oturum.magaza);
  const ofisSecili = ofisSec.find((x) => x.model === secim.model && x.anahtar === (secim.anahtar ?? ""));
  const ilkOfis = ofisSec[0];
  // the office named its models: a stored choice that is none of them is replaced by the first, so the words on screen are the model asked
  useEffect(() => {
    if ((dar || satir) && ilkOfis && !ofisSecili) secimYaz(ilkOfis.anahtar, ilkOfis.model);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dar, satir, ilkOfis?.model, ilkOfis?.anahtar, ofisSecili]);

  async function dene() {
    if (mesgul) return;
    setMesgul(true);
    setIleti("Deneniyor…");
    const s = await oturum.islem.anahtarDene();
    setMesgul(false);
    setIleti(s.ok ? `Çalışıyor${s.deger.model ? ` · ${modelEtiketi(s.deger.model).etiket || s.deger.model}` : ""}` : `Çalışmadı. ${hataMetni(s.kod, s.p)}`);
  }

  if ((dar || satir) && ofisSec.length > 0) {
    if (satir) return <p className="ag-model small muted">Model: {(ofisSecili ?? ilkOfis)?.ad} · <a href={grupAdresi("asistan")}>değiştir</a></p>;
    if (ofisSec.length === 1) return <span className="chip">{ofisSec[0]?.ad}</span>;
    return (
      <div className="seg" role="group" aria-label="Model">
        {ofisSec.map((x) => <button key={x.id} type="button" aria-pressed={ofisSecili?.id === x.id} onClick={() => secimYaz(x.anahtar, x.model)}>{x.ad}</button>)}
      </div>
    );
  }
  if (!sec) return dar || satir ? null : <Kart baslik="Model ve efor" aciklama="Modeller her anahtarın sağlayıcısından okunur." durum={<span role="status">{ileti || "Modeller okunuyor…"}</span>} />;
  const etkinGrup = gruplar.find((g) => g.anahtar === (secim.anahtar ?? "")) ?? gruplar[0];
  const etkinModel = secim.model || etkinGrup?.varsayilan || "";
  const favoriler = favoriGecerli(fav.liste, gruplar.map((g) => g.anahtar)).flatMap((f) => {
    const g = gruplar.find((x) => x.anahtar === f.anahtar);
    return g && g.modeller.includes(f.model) ? [{ f, g }] : [];
  });
  const etkinFavori = etkinGrup ? favoriler.some(({ f }) => f.anahtar === etkinGrup.anahtar && f.model === etkinModel) : false;

  const model = gruplar.length ? (
    <select
      className="select mm-sec"
      aria-label="Model"
      value={etkinGrup ? degerYaz(etkinGrup.anahtar, etkinModel) : ""}
      onChange={(e) => {
        if (e.target.value === TUM) {
          setTumAcik(true);
          return;
        }
        const o = degerOku(e.target.value);
        secimYaz(o.anahtar, o.model);
      }}
    >
      {etkinModel ? null : <option value="">Model seçin</option>}
      {favoriler.length ? (
        <optgroup label="Sık kullanılanlar">
          {favoriler.map(({ f, g }) => <option key={degerYaz(f.anahtar, f.model)} value={degerYaz(f.anahtar, f.model)}>{secenekMetni(f, g, f.model)}</option>)}
        </optgroup>
      ) : null}
      {etkinModel && etkinGrup && !etkinFavori ? (
        <optgroup label={favoriler.length ? "Seçili" : "Varsayılan"}>
          <option value={degerYaz(etkinGrup.anahtar, etkinModel)}>{secenekMetni(undefined, etkinGrup, etkinModel)}</option>
        </optgroup>
      ) : null}
      <option value={TUM}>Tüm modeller…</option>
    </select>
  ) : (
    <input className="input" aria-label="Model" placeholder="Model adını yazın" value={secim.model} onChange={(e) => void oturum.islem.modelSecimiYaz({ model: e.target.value })} />
  );

  const eforlar = sec.eforlar;
  const efor = eforVarMi(etkinModel, eforlar) ? (
    <select className="select sm" aria-label="Efor" value={eforSeviyesi(secim.efor, eforlar)} onChange={(e) => void oturum.islem.modelSecimiYaz({ efor: eforDegeri(e.target.value as EforSeviyesi, eforlar) })}>
      {EFOR_SEVIYELERI.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
    </select>
  ) : null;
  const tum = tumAcik ? <TumModeller gruplar={gruplar} secili={{ anahtar: etkinGrup?.anahtar ?? "", model: etkinModel }} onSec={secimYaz} onKapat={() => setTumAcik(false)} /> : null;

  if (satir) {
    // no model chosen: a yönetici gets one calm line to the setting, everyone else nothing technical
    if (!etkinModel) return yonetici ? <p className="ag-model small muted">Asistan için <a href={grupAdresi("asistan")}>Ayarlar › Asistan</a>’dan model seçin</p> : null;
    const ad = favoriler.find(({ f }) => f.anahtar === etkinGrup?.anahtar && f.model === etkinModel)?.f.ad || modelEtiketi(etkinModel).etiket || etkinModel;
    const seviye = eforVarMi(etkinModel, eforlar) ? EFOR_SEVIYELERI.find((x) => x.id === eforSeviyesi(secim.efor, eforlar))?.ad : undefined;
    return (
      <p className="ag-model small muted">
        Model: {ad}{seviye ? ` · ${seviye}` : ""} · <a href={grupAdresi("asistan")}>değiştir</a>
      </p>
    );
  }
  if (dar) return <span className="model-sec" style={{ display: "inline-flex", gap: 6 }}>{model}{efor}{tum}</span>;
  return (
    <>
      <Kart
        baslik="Model ve efor"
        aciklama="Modeller her anahtarın sağlayıcısından okunur. Seçim bu cihazda durur. Efor her modelde yoktur; olmayan modelde gösterilmez."
        durum={ileti ? <span role="status">{ileti}</span> : `Seçili: ${etkinModel ? modelEtiketi(etkinModel).etiket || etkinModel : "model seçilmedi"}`}
        dugmeler={<button type="button" className="btn" disabled={mesgul} onClick={() => void dene()}>Seçimi dene</button>}
      >
        <div className="ayar-secimler">
          {model}
          {efor}
        </div>
      </Kart>
      {ofisAdlandirma && gruplar.length ? <AsistanModelleri gruplar={gruplar} /> : null}
      {gruplar.length ? <Favoriler gruplar={gruplar} /> : null}
      {tum}
    </>
  );
}
