import { useState, type FormEvent } from "react";
import { BELGE_GRUPLARI, baslatmaEksigi, turlerDosyaIcin, type KagitDosya, type Sablon } from "../../../alan/belge/sorgular";
import { NedenSatiri } from "../../ds";
import { FormAlt, type YeniFormOz } from "../ortak/FormAlt";
import { taslakAc } from "./taslakDurum";

const BOS_DOSYA: KagitDosya = { tur: "dava", kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };

/** The kind (none chosen at first) and the optional short instruction of a new draft; `yaz` opens the draft, or does nothing while something is missing. */
function useBelgeTaslagi(dosya: KagitDosya | null, zaman: string, kim: string, onAc: (id: string) => void) {
  const [turAd, setTurAd] = useState("");
  const [talimat, setTalimat] = useState("");
  const liste = turlerDosyaIcin(dosya?.tur ?? null);
  // a kind chosen earlier that does not apply to the dosya now chosen counts as not chosen
  const tur = liste.find((t) => t.ad === turAd);
  const eksik = baslatmaEksigi(tur, dosya !== null);
  function yaz() {
    if (!tur || eksik) return;
    const taslak = taslakAc(dosya ?? BOS_DOSYA, tur.ad as Sablon, talimat, zaman, kim);
    onAc(taslak.id);
  }
  return { tur, liste, setTurAd, talimat, setTalimat, eksik, yaz };
}

type Taslagi = ReturnType<typeof useBelgeTaslagi>;

/** The kind of paper and the optional short instruction: the same questions on the dosya page and in the Yeni window. */
function BelgeAlanlari({ t, dosyaVar }: { t: Taslagi; dosyaVar: boolean }) {
  return (
    <>
      <div>
        <div className="section-t">Tür</div>
        {BELGE_GRUPLARI.map((grup) => {
          const turler = t.liste.filter((x) => x.grup === grup);
          if (!turler.length) return null;
          return (
            <div key={grup}>
              <div className="small muted belge-grup">{grup}</div>
              <div className="choices two">
                {turler.map((x) => (
                  <button key={x.id} type="button" className="choice tpl" aria-pressed={t.tur?.id === x.id} onClick={() => t.setTurAd(x.ad)}>
                    <span className="grow"><span className="t">{x.ad}</span><span className="s">{x.kisa}</span></span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <p className="hint">Ofis şablonlarınız Şablonlar sekmesinde; klasör seçilince burada görünür</p>
        {t.tur && !t.tur.dosyaGerekli && !dosyaVar ? <p className="hint">Dosya (isteğe bağlı): üstten bir dosya seçerseniz taraflar ve konu oradan gelir.</p> : null}
      </div>
      <div className="field">
        <label htmlFor="yeni-talimat">Kısa talimat</label>
        <textarea id="yeni-talimat" className="textarea" rows={3} value={t.talimat} onChange={(e) => t.setTalimat(e.target.value)} />
        <p className="hint">İsteğe bağlı. Boş bırakırsanız taslak dosyanın bilgileriyle başlar.</p>
      </div>
    </>
  );
}

export function YeniBelge({
  dosya,
  zaman,
  kim,
  onKapat,
  onAc,
}: {
  dosya: KagitDosya;
  zaman: string;
  kim: string;
  onKapat: () => void;
  onAc: (id: string) => void;
}) {
  const t = useBelgeTaslagi(dosya, zaman, kim, onAc);
  return (
    <div className="sheet open" role="dialog" aria-label="Yeni belge">
      <div className="sheet-h">
        <h2>Yeni belge<span className="sub">Bu dosya. İşaretlenen belge yok.</span></h2>
        <button type="button" className="btn ghost" onClick={onKapat}>Kapat</button>
      </div>
      <div className="sheet-b">
        <div className="field">
          <span className="label">Dosya</span>
          <p>{dosya.kayitNo}{dosya.konu ? ` · ${dosya.konu}` : ""}</p>
        </div>
        <BelgeAlanlari t={t} dosyaVar />
      </div>
      <div className="sheet-f">
        <NedenSatiri neden={t.eksik} />
        <span className="grow" />
        <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
        <button type="button" className="btn primary" disabled={t.eksik !== ""} onClick={t.yaz}>Taslağı aç</button>
      </div>
    </div>
  );
}

/** "Yeni belge" in the Yeni window: the same questions; the draft opens on the dosya page (or the Belgeler list when no dosya was chosen). */
export function YeniBelgeFormu({ dosya, zaman, kim, onAc, onBitti, onKapat }: { dosya: KagitDosya | null; zaman: string; kim: string; onAc: (id: string, dosyaNo: string) => void } & Pick<YeniFormOz, "onBitti" | "onKapat">) {
  const t = useBelgeTaslagi(dosya, zaman, kim, (id) => {
    onAc(id, dosya?.kayitNo ?? "");
    onBitti({ etkinlik: null });
  });
  function gonder(e: FormEvent) {
    e.preventDefault();
    t.yaz();
  }
  return (
    <form onSubmit={gonder} aria-label="Yeni belge">
      <BelgeAlanlari t={t} dosyaVar={dosya !== null} />
      <FormAlt dugme="Taslağı başlat" mesgul={false} devre={t.eksik !== ""} ipucu={t.eksik} onKapat={onKapat} />
    </form>
  );
}
