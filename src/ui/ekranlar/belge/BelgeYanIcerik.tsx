import type { ReactNode } from "react";
import { alanlar, atifKontrolu, atifListeMetni, type AtifSonucu, type Taslak } from "../../../alan/belge/sorgular";
import type { IctihatPlug } from "../../../servis/ictihat";
import { ListeKarti, ListeSatiri, Segment } from "../../ds";
import { AsistanKonusma, type AcikTaslak, type KonusmaDosyasi } from "../asistan/AsistanKonusma";
import { BelgeIctihat, type EmsalEki, type SecilenKarar } from "./BelgeIctihat";
import { BelgeIsAkisi } from "./BelgeIsAkisi";
import { BelgeSurumleri } from "./BelgeSurumleri";
import type { EmsalBaglami } from "./EmsalBul";
import { SEKME_AD, type PanelSekme, type Sekme } from "./belgeSekmeler";
import { bulguSatiri } from "./bulguMetni";
import type { DogrulanacakBulgu } from "./dogrulanacak";
import { bosluklarYeri, taslakMetinden, turkceDisiHarf } from "./taslakDurum";
import type { HukukiSoru, Yon } from "../../../alan/belge/sorgular";

type DogrulanacakKayit = { notlar: string[] } | undefined;

/** What the side panel shows under its tabs: the Asistan, İçtihat, İş akışı, Kontrol, Alanlar and Sürümler. */
export function BelgeYanIcerik(p: {
  mode: "dock" | "page";
  taslak: Taslak;
  simdi: string;
  kim: string;
  panel: Sekme;
  sekmeler: readonly PanelSekme[];
  setGorunum: (s: PanelSekme) => void;
  agentAyar: { simdi: Date; dosya: KonusmaDosyasi } | undefined;
  setAsistanAlani: (e: HTMLDivElement | null) => void;
  /** "Emsalle güçlendir" for the selected claim, drawn at the top of the İçtihat tab. */
  guclendir: ReactNode;
  onTaslakAc: ((id: string) => void) | undefined;
  acikTaslak: AcikTaslak;
  istem: { n: number; yazi: string; karar: { ad: string; metin: string } } | undefined;
  ictihatPlug: IctihatPlug | null;
  emsalBaglami: EmsalBaglami | null;
  ictihatSorgusu: () => string;
  kaynakca: boolean;
  setKaynakca: (v: boolean) => void;
  emsalEkle: (k: SecilenKarar, ek: EmsalEki, soru: HukukiSoru | undefined, yon: Yon | undefined) => boolean;
  atifEkle: (k: SecilenKarar) => boolean;
  alintiEkle: (k: SecilenKarar, secilen: string) => void;
  agenteVer: (k: SecilenKarar, metin: string) => void;
  bulgular: readonly DogrulanacakBulgu[];
  dogrulanacakKayit: DogrulanacakKayit;
  atifSonuc: AtifSonucu[] | null;
  atifBakiliyor: boolean;
  atifHatalari: AtifSonucu[];
  atifKontroluYap: () => Promise<AtifSonucu[]>;
  git: (id: string) => void;
  alan: Record<string, string>;
  setAlan: (a: Record<string, string>) => void;
  alanlariUygula: () => void;
}) {
  const { mode, taslak, simdi, kim, panel, sekmeler, setGorunum, agentAyar, setAsistanAlani, guclendir, onTaslakAc, acikTaslak, istem, ictihatPlug, emsalBaglami, ictihatSorgusu, kaynakca, setKaynakca, emsalEkle, atifEkle, alintiEkle, agenteVer, bulgular, dogrulanacakKayit, atifSonuc, atifBakiliyor, atifHatalari, atifKontroluYap, git, alan, setAlan, alanlariUygula } = p;
  const bosluklar = alanlar(taslak);
  const yabanci = turkceDisiHarf(taslak);
  const bos = bosluklarYeri(taslak);
  const atifBolumu = (taslak.atiflar?.length || atifKontrolu([],taslak.paragraflar,new Map()).length) ? (
    <div className="em-atif">
      <div className="em-bas">
        <button type="button" className="btn sm" disabled={atifBakiliyor} onClick={() => void atifKontroluYap()}>{atifBakiliyor ? "Atıflar okunuyor…" : "Atıf kontrolü"}</button>
        {atifSonuc && !atifBakiliyor ? <span className="small muted" role="status">{atifHatalari.length ? `${atifHatalari.length} atıf tutmuyor.` : `${atifSonuc.length} atıf için künye ve alıntı kontrolü tamamlandı. Hukuki dayanağı avukat değerlendirir.`}</span> : null}
      </div>
      {atifHatalari.length ? (
        <ListeKarti etiket="Tutmayan atıflar">
          {atifHatalari.map((s) => <ListeSatiri key={s.atif.kimlik} ton="kiremit" baslik={atifListeMetni(s.atif)} alt={s.neden} onClick={() => git(s.paragrafId)} />)}
        </ListeKarti>
      ) : null}
    </div>
  ) : null;

  return (
  <>
        {mode === "page" ? (
          <div className="dw-panel-sekmeleri">
            <Segment etiket="Belge paneli" deger={panel} secenekler={sekmeler.map((id) => ({ id, ad: SEKME_AD[id] }))}
              onDegis={(id) => setGorunum(id as PanelSekme)} />
          </div>
        ) : null}
        {agentAyar ? (
          <div className="ag-sar dw-agent" hidden={panel !== "agent"}>
            <div ref={setAsistanAlani} />
            <AsistanKonusma yer="belge" {...(onTaslakAc ? {onTaslakAc} : {})} simdi={agentAyar.simdi} dosya={agentAyar.dosya} onBelgeAc={(ad,metin)=>{const yeni=taslakMetinden(ad,metin,simdi,kim,taslak.dosyaNo);if(onTaslakAc)onTaslakAc(yeni.id);else location.hash=(yeni.dosyaNo ? "#dosyalar?k="+encodeURIComponent(yeni.dosyaNo)+"&b=" : "#belgeler?b=")+encodeURIComponent(yeni.id);return yeni.id;}} taslak={acikTaslak} {...(istem ? { istem } : {})} />
          </div>
        ) : null}
        <div className="dw-panel-b" role="tabpanel" hidden={panel === "agent"}>
          {panel === "ictihat" && ictihatPlug ? (
            <BelgeIctihat
              plug={ictihatPlug}
              emsal={emsalBaglami}
              guclendir={guclendir}
              ust={atifBolumu}
              onEmsal={emsalEkle}
              ilkSorgu={ictihatSorgusu()}
              kaynakca={kaynakca}
              onKaynakca={setKaynakca}
              onAtif={atifEkle}
              onAlinti={alintiEkle}
              onAgent={agenteVer}
            />
          ) : null}
          {panel === "kontrol" ? (
            <>
            {yabanci.length || atifHatalari.length || bulgular.length || dogrulanacakKayit?.notlar.length ? (
              <>
              <ul className="lk lk-l bw-kontrol">
                {bulgular.filter((b) => !(atifHatalari.length && b.tur === "atif" && b.seviye === "hata")).map((b, i) => (
                  <li key={`k${i}`}>
                    <button type="button" className="bw-kt" onClick={() => (b.paragrafId ? git(b.paragrafId) : undefined)}><span className={`kt-ic ${b.seviye === "hata" ? "bad" : b.seviye === "uyari" ? "warn" : "plain"}`} aria-hidden="true" /><span>{bulguSatiri(b)}</span></button>
                  </li>
                ))}
                {yabanci.map((y) => (
                  <li key={`y${y.paragrafId}`}>
                    <button type="button" className="bw-kt" onClick={() => git(y.paragrafId)}><span className="kt-ic warn" aria-hidden="true" /><span>Türkçe dışı harf: {y.kelime}</span></button>
                  </li>
                ))}
                {atifHatalari.map((s) => (
                  <li key={`a${s.atif.kimlik}`}>
                    <button type="button" className="bw-kt" onClick={() => git(s.paragrafId)}><span className="kt-ic bad" aria-hidden="true" /><span>{s.neden}: {atifListeMetni(s.atif)}</span></button>
                  </li>
                ))}
              </ul>
              {dogrulanacakKayit?.notlar.length ? (
                <details className="small bw-kontrol-notlari">
                  <summary>Asistanın kontrol notları ({dogrulanacakKayit.notlar.length})</summary>
                  <ul>{dogrulanacakKayit.notlar.map((n, i) => <li key={i}>{n}</li>)}</ul>
                </details>
              ) : null}
              </>
            ) : bosluklar.length === 0 && bos.length === 0 ? <div className="empty compact"><p>Açık alan veya yazı uyarısı bulunmadı. Hukuki içerik ayrıca incelenmelidir.</p></div> : null
          }
            {bosluklar.length ? (
              <section className="bw-bolum" aria-label="Alanlar">
                {/* each open gap is ONE row: its name (press to go to the place) and its input; places of one kind are numbered */}
                {bosluklar.map((a) => {
                  const yerler = bos.filter((b) => b.etiket === a);
                  return (
                    <div key={a} className="field">
                      <label htmlFor={`alan-${taslak.id}-${a}`}>
                        {yerler[0] ? <button type="button" className="btn link" onClick={() => git(yerler[0]!.paragrafId)}>{yerler.length > 1 ? `${a} (${yerler.length} yer)` : a}</button> : a}
                      </label>
                      <input id={`alan-${taslak.id}-${a}`} className="input" value={alan[a] ?? ""} onChange={(e) => setAlan({ ...alan, [a]: e.target.value })} />
                      {yerler.length > 1 ? (
                        <span className="small">{yerler.map((y, i) => <button key={y.paragrafId} type="button" className="btn link" aria-label={`${a}: ${i + 1}. yer`} onClick={() => git(y.paragrafId)}>{i + 1}</button>)}</span>
                      ) : null}
                    </div>
                  );
                })}
                <button type="button" className="btn sm" onClick={alanlariUygula}>Alanları metne uygula</button>
              </section>
            ) : null}
            </>
          ) : null}
          {panel === "belge" ? (
            <>
              <section className="bw-bolum" aria-label="Sürümler">
                <h3 className="eyebrow">Sürümler</h3>
                <BelgeSurumleri taslak={taslak} kim={kim} zaman={simdi} />
              </section>
              <section className="bw-bolum" aria-label="İş akışı">
                <h3 className="eyebrow">İş akışı</h3>
                <BelgeIsAkisi taslak={taslak} kim={kim} zaman={simdi} />
              </section>
            </>
          ) : null}
        </div>
  </>

  );
}
