import { enterMi } from "../../ds/klavye";
import { useEffect, useState } from "react";
import { baslikNorm as katla } from "../../../cekirdek/metin";
import { favoriMi, type ModelFavorisi } from "../../../oturum/modelFavori";
import type { ModelGrubu } from "../../../oturum/oturum";
import { Ikon } from "../../app/Ikon";
import { ListeKarti, ListeSatiri, Pencere } from "../../ds";
import { modelEtiketi } from "./modelEtiket";
import { useModelFavorileri } from "./modelFavoriKanca";

/** Rows drawn per key in a long list before "Daha fazla göster". */
const SAYFA = 40;

export const grupAdi = (g: ModelGrubu): string => g.ad || g.saglayici;

/** The name a person reads for a model: their own short name, else the readable name; the raw id only when nothing better exists. */
export const modelAdi = (f: ModelFavorisi | undefined, model: string): string => f?.ad || modelEtiketi(model).ad || model;

/** A short-name box that keeps what is typed until the person leaves it (a space typed on the way must survive). */
function KisaAd({ etiket, deger, onKaydet }: { etiket: string; deger: string; onKaydet: (ad: string) => void }) {
  const [taslak, setTaslak] = useState(deger);
  useEffect(() => setTaslak(deger), [deger]);
  return (
    <input className="input mm-kisa" aria-label={etiket} placeholder="Kısa ad (isteğe bağlı)" maxLength={24} value={taslak} onChange={(e) => setTaslak(e.target.value)} onBlur={() => onKaydet(taslak)} onKeyDown={(e) => { if (enterMi(e)) onKaydet(taslak); }} />
  );
}

/**
 * The window that picks one model: a search box, then every key's models as one card per key, one row per model, a tick on the
 * chosen one. With `yildiz` each row has a star (a starred model leads its card and may carry a short name). With `bos` a first
 * row, "Seçilmedi", clears the choice. Choosing a row closes the window.
 */
export function ModelPenceresi({ baslik, gruplar, secili, onSec, onKapat, yildiz = false, bos }: { baslik: string; gruplar: readonly ModelGrubu[]; secili: { anahtar: string; model: string }; onSec: (anahtar: string, model: string) => void; onKapat: () => void; yildiz?: boolean; bos?: (() => void) | undefined }) {
  const fav = useModelFavorileri();
  const [ara, setAra] = useState("");
  const [kadar, setKadar] = useState<Record<string, number>>({});
  const q = katla(ara);
  return (
    <Pencere baslik={baslik} onKapat={onKapat} boyut="M">
      <div className="mm-govde">
      <input className="input mm-ara" type="search" aria-label="Model ara" placeholder="Model ara" value={ara} onChange={(e) => setAra(e.target.value)} autoFocus />
      <div className="mm-gruplar">
        {bos ? (
          <ListeKarti etiket="Seçim">
            <ListeSatiri ton={secili.model === "" ? "accent" : "tas"} baslik="Seçilmedi" secili={secili.model === ""} onClick={() => { bos(); onKapat(); }} sag={secili.model === "" ? <Ikon ad="check" /> : undefined} />
          </ListeKarti>
        ) : null}
        {gruplar.map((g) => {
          const uyan = g.modeller.filter((m) => !q || katla(`${m} ${modelEtiketi(m).etiket} ${grupAdi(g)}`).includes(q));
          if (q && uyan.length === 0) return null;
          // starred ones lead their key's list
          const sirali = yildiz ? [...uyan.filter((m) => favoriMi(fav.liste, g.anahtar, m)), ...uyan.filter((m) => !favoriMi(fav.liste, g.anahtar, m))] : uyan;
          const adet = kadar[g.anahtar] ?? SAYFA;
          return (
            <div key={g.anahtar}>
              <ListeKarti baslik={grupAdi(g)} etiket={`${grupAdi(g)} modelleri`}>
                {g.modeller.length === 0 ? <ListeSatiri ton="tas" baslik="Model listesi alınamadı" /> : null}
                {sirali.slice(0, adet).map((m, _i, hepsi) => {
                  const e = modelEtiketi(m);
                  // two models with the same plain name ("Gemma 3") are told apart by their id under the name
                  const ikiz = hepsi.some((x) => x !== m && (modelEtiketi(x).ad || x) === (e.ad || m));
                  const buSecili = secili.anahtar === g.anahtar && secili.model === m;
                  const kayit = fav.liste.find((f) => f.anahtar === g.anahtar && f.model === m);
                  const yildizli = yildiz && favoriMi(fav.liste, g.anahtar, m);
                  const ad = e.ad || m;
                  return (
                    <ListeSatiri
                      key={m}
                      ton={buSecili ? "accent" : "tas"}
                      baslik={kayit?.ad || ad}
                      alt={ikiz ? [e.saglayici, m].filter(Boolean).join(" · ") : e.saglayici || undefined}
                      secili={buSecili}
                      onClick={() => { onSec(g.anahtar, m); onKapat(); }}
                      sag={buSecili ? <Ikon ad="check" /> : undefined}
                      eylemler={yildiz ? <button type="button" className={yildizli ? "mm-yildiz on" : "mm-yildiz"} aria-pressed={yildizli} aria-label={`${ad}: sık kullanılanlara ${yildizli ? "çıkar" : "ekle"}`} onClick={() => fav.degistir(g.anahtar, m)}>{yildizli ? "★" : "☆"}</button> : undefined}
                      ek={yildizli ? <KisaAd etiket={`${ad} için kısa ad`} deger={kayit?.ad ?? ""} onKaydet={(yeni) => fav.adlandir(g.anahtar, m, yeni)} /> : undefined}
                    />
                  );
                })}
              </ListeKarti>
              {sirali.length > adet ? <button type="button" className="btn sm" onClick={() => setKadar({ ...kadar, [g.anahtar]: adet + SAYFA })}>Daha fazla göster ({Math.min(SAYFA, sirali.length - adet)})</button> : null}
            </div>
          );
        })}
      </div>
      </div>
    </Pencere>
  );
}
