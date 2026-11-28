import { useState, type FormEvent } from "react";
import { BELGE_GRUPLARI, sablondanTaslakIcerigi, SABLON_TURLERI, baslatmaEksigi, turlerDosyaIcin, type KagitDosya, type Sablon } from "../../../alan/belge/sorgular";
import { hataMetni } from "../../../cekirdek/hata";
import { useOturumOpsiyonel } from "../../kancalar";
import { NedenSatiri } from "../../ds";
import { FormAlt, type YeniFormOz } from "../ortak/FormAlt";
import { tarihMetni } from "./BelgeSecici";
import { useOfisSablonlari } from "./ofisSablonlari";
import { taslakAc, taslakSablondan } from "./taslakDurum";

const BOS_DOSYA: KagitDosya = { tur: "dava", kayitNo: "", merci: "", esas: "", konu: "", muvekkil: "", sifat: "", karsi: "", sorumlu: "" };

/** The kind (none chosen at first) and the optional short instruction of a new draft; `yaz` opens the draft, or does nothing while something is missing. */
function useBelgeTaslagi(dosya: KagitDosya | null, zaman: string, kim: string, onAc: (id: string) => void, sablonBaslangic = "") {
  const o = useOturumOpsiyonel();
  const ofis = useOfisSablonlari();
  const [turAd, setTurAd] = useState("");
  const [sablonId, setSablonId] = useState(sablonBaslangic);
  const [talimat, setTalimat] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState("");
  const liste = turlerDosyaIcin(dosya?.tur ?? null);
  // a kind chosen earlier that does not apply to the dosya now chosen counts as not chosen
  const tur = sablonId ? undefined : liste.find((t) => t.ad === turAd);
  const sablon = ofis.kullanilabilir.find((x) => x.id === sablonId);
  // an office template needs no dosya: its open parts then stay marked
  const eksik = sablon ? "" : sablonId && ofis.durum === "yukleniyor" ? "Şablon okunuyor…" : sablonId ? "Seçtiğiniz şablon listede yok." : baslatmaEksigi(tur, dosya !== null);
  async function yaz() {
    if (mesgul) return;
    if (sablon && o) {
      setMesgul(true);
      setHata("");
      const m = await o.islem.belgeMetni(sablon.id);
      setMesgul(false);
      if (!m.ok) return setHata(hataMetni(m.kod, m.p));
      if (m.deger.kisaltildi) return setHata(hataMetni("sablon_metin_kisa"));
      const taslak = taslakSablondan(dosya ?? BOS_DOSYA, sablon.ad, sablondanTaslakIcerigi(m.deger.metin, dosya ?? BOS_DOSYA, zaman), zaman, kim);
      return onAc(taslak.id);
    }
    if (!tur || eksik) return;
    const taslak = taslakAc(dosya ?? BOS_DOSYA, tur.ad as Sablon, talimat, zaman, kim);
    onAc(taslak.id);
  }
  return {
    tur, liste, talimat, setTalimat, eksik, yaz, mesgul, hata, sablon, sablonId,
    ofisSablonlari: ofis.kullanilabilir, klasorYok: ofis.kok === null,
    setTurAd: (ad: string) => { setSablonId(""); setHata(""); setTurAd(ad); },
    setSablonId: (id: string) => { setTurAd(""); setHata(""); setSablonId(id); },
  };
}

type Taslagi = ReturnType<typeof useBelgeTaslagi>;

/** The kind of paper and the optional short instruction: the same questions on the dosya page and in the Yeni window. */
function BelgeAlanlari({ t, dosyaVar }: { t: Taslagi; dosyaVar: boolean }) {
  return (
    <>
      <div>
        <div className="section-t">Tür</div>
        {t.ofisSablonlari.length > 0 ? (
          <div>
            <div className="small muted belge-grup">Ofis şablonları</div>
            <div className="choices two">
              {t.ofisSablonlari.map((x) => (
                <button key={x.id} type="button" className="choice tpl" aria-pressed={t.sablonId === x.id} onClick={() => t.setSablonId(x.id)}>
                  <span className="grow"><span className="t">{x.ad}</span><span className="s">{[x.tur ? SABLON_TURLERI[x.tur] : "", tarihMetni(x.degisti)].filter(Boolean).join(" · ")}</span></span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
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
        {t.klasorYok ? <p className="hint">Ofis şablonlarınız Şablonlar sekmesinde; klasör seçilince burada görünür</p> : null}
        {t.sablon && !dosyaVar ? <p className="hint">Dosya (isteğe bağlı): üstten bir dosya seçerseniz taraflar ve konu oradan gelir; seçmezseniz o alanlar işaretli kalır.</p> : null}
        {t.hata ? <p role="alert" className="hint">{t.hata}</p> : null}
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
        <button type="button" className="btn primary" disabled={t.eksik !== "" || t.mesgul} onClick={() => void t.yaz()}>Taslağı aç</button>
      </div>
    </div>
  );
}

/** "Yeni belge" in the Yeni window: the same questions; the draft opens on the dosya page (or the Belgeler list when no dosya was chosen). */
export function YeniBelgeFormu({ dosya, zaman, kim, sablon, onAc, onBitti, onKapat }: { dosya: KagitDosya | null; zaman: string; kim: string; /** The office template to start from, when "Bununla yaz" opened this. */ sablon?: string; onAc: (id: string, dosyaNo: string) => void } & Pick<YeniFormOz, "onBitti" | "onKapat">) {
  const t = useBelgeTaslagi(dosya, zaman, kim, (id) => {
    onAc(id, dosya?.kayitNo ?? "");
    onBitti({ etkinlik: null, bekliyor: false });
  }, sablon);
  function gonder(e: FormEvent) {
    e.preventDefault();
    void t.yaz();
  }
  return (
    <form onSubmit={gonder} aria-label="Yeni belge">
      <BelgeAlanlari t={t} dosyaVar={dosya !== null} />
      <FormAlt dugme="Taslağı başlat" mesgul={t.mesgul} devre={t.eksik !== ""} ipucu={t.eksik} onKapat={onKapat} />
    </form>
  );
}
