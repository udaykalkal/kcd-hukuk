import { useMemo, useState } from "react";
import { kanunYoluAsamasi, SECILIR_DURUMLAR } from "../../../alan/dosya/sorguSecim";
import { muvekkilSatirlari, pasifMi, type DosyaTur, type OfisIzgara } from "../../../alan/dosya/sorgular";
import { gorunenTaraf } from "../../../alan/yazim/sorgular";
import { buroEkipGorunumu } from "../../../oturum/ayarVeri";
import { alindi } from "../../../oturum/kayitSonucu";
import { AramaliSecim, Pencere, PencereAlt } from "../../ds";
import { useYeni } from "../../app/yeniBaglam";
import { useKomut, useOturum } from "../../kancalar";
import { KisiSecimi } from "../ortak/KisiSecimi";
import { TUR_AD } from "./dosyaTur";
import { TurPenceresi } from "./TurPenceresi";

/** What the sheet holds, one entry per thing it can change. */
interface Degerler {
  muvekkil: string;
  sorumlu: string;
  buro: string;
  durum: string;
}

/**
 * "Dosyayı düzenle…" (19-UA-01): who the file belongs to and where it stands, in one sheet. It replaces five separate windows
 * (müvekkil, sorumlu, büro, durum, tür). Only what was changed is sent, one command each, in this order; the first refusal
 * stops the rest and leaves the sheet open under the answer. The kind has its own small window (it shows what moves into the
 * note first) and is opened from here.
 */
export function DosyaDuzenleSayfasi({ tur, no, simdiki, okuma, kapali, onKapat }: { tur: DosyaTur; no: string; simdiki: Degerler; okuma: OfisIzgara | null; kapali: boolean; onKapat: () => void }) {
  const komut = useKomut();
  const o = useOturum();
  const yeni = useYeni();
  const burolar = o.magaza ? buroEkipGorunumu(o.magaza).burolar : [];
  const durumlar = SECILIR_DURUMLAR[tur];
  // the saved values the sheet compares with: they move forward as each command is taken, so a retry sends only what is left
  const [taban, setTaban] = useState<Degerler>(simdiki);
  const [d, setD] = useState<Degerler>(simdiki);
  const [acikIsler, setAcikIsler] = useState(true);
  const [turPenceresi, setTurPenceresi] = useState(false);
  const [sureOner, setSureOner] = useState(false);
  const adaylar = useMemo(
    () => muvekkilSatirlari(okuma?.muvekkiller, okuma?.emekli)
      .filter((m) => (m.kayit ?? "") === simdiki.muvekkil || !pasifMi(m.durum ?? ""))
      .map((m) => ({ id: m.kayit ?? "", ad: gorunenTaraf(m.ad ?? ""), kod: m.kayit ?? "" })),
    [okuma, simdiki.muvekkil],
  );
  const degisen = (Object.keys(d) as (keyof Degerler)[]).filter((k) => d[k] !== taban[k] && d[k] !== "");

  async function kaydet() {
    let son = taban;
    for (const k of degisen) {
      const y = k === "muvekkil" ? await komut.calistir("dosyaAlanDuzenle", { dosya: no, alan: "m", deger: d.muvekkil })
        : k === "sorumlu" ? await komut.calistir("sorumluDegistir", { tur: "dosya", no, sorumlu: d.sorumlu, acikIsler })
        : k === "buro" ? await komut.calistir("buroDegistir", { tur: "dosya", no, buro: d.buro })
        : await komut.calistir("dosyaDurumSec", { dosya: no, durum: d.durum });
      if (!alindi(y)) {
        setTaban(son);
        return;
      }
      son = { ...son, [k]: d[k] };
    }
    setTaban(son);
    // after a decision the appeal period may be running: the same offer the status window made (nothing is added by itself)
    if (degisen.includes("durum") && tur !== "arabuluculuk" && tur !== "sorusturma" && kanunYoluAsamasi(d.durum)) setSureOner(true);
    else onKapat();
  }

  if (sureOner) {
    return (
      <Pencere baslik="Dosyayı düzenle" onKapat={onKapat} boyut="S" alt={<PencereAlt onVazgec={onKapat} vazgec="Şimdi değil" eylem="Süre ekle" onEylem={() => { onKapat(); yeni.ac("Süre", { dosya: no }); }} />}>
        <p>Kanun yolu süresi var mı? Süre, kararın (ya da kanun yolu kararının) tebliğinden başlar.</p>
      </Pencere>
    );
  }
  return (
    <>
      <Pencere baslik="Dosyayı düzenle" onKapat={onKapat} kenar disKapatir={false} alt={<PencereAlt onVazgec={onKapat} eylem="Kaydet" form="dd-sayfa" devreDisi={degisen.length === 0} calisiyor={komut.calisiyor} />}>
        <form id="dd-sayfa" aria-label="Dosyayı düzenle" onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
          <label className="small" htmlFor="dd-muvekkil">Müvekkil</label>
          <AramaliSecim id="dd-muvekkil" etiket="Müvekkil" secenekler={adaylar} deger={d.muvekkil} onDegis={(v) => setD({ ...d, muvekkil: v })} />
          <KisiSecimi id="dd-sorumlu" etiket="Sorumlu avukat" deger={d.sorumlu} onDegis={(v) => setD({ ...d, sorumlu: v })} />
          {d.sorumlu !== taban.sorumlu ? (
            <label className="small">
              <input type="checkbox" checked={acikIsler} onChange={(e) => setAcikIsler(e.target.checked)} /> Açık görev ve süreleri de geçsin
            </label>
          ) : null}
          <label className="small" htmlFor="dd-buro">Büro</label>
          <select id="dd-buro" className="select" value={d.buro} onChange={(e) => setD({ ...d, buro: e.target.value })}>
            {burolar.some((b) => b.kod === simdiki.buro) ? null : <option value={simdiki.buro}>{simdiki.buro || "—"}</option>}
            {burolar.filter((b) => !b.kapali || b.kod === simdiki.buro).map((b) => <option key={b.kod} value={b.kod}>{b.ad || b.kod}</option>)}
          </select>
          {kapali ? null : (
            <>
              <label className="small" htmlFor="dd-durum">Durum</label>
              <select id="dd-durum" className="select" value={d.durum} onChange={(e) => setD({ ...d, durum: e.target.value })}>
                {durumlar.includes(simdiki.durum) ? null : <option value={simdiki.durum}>{simdiki.durum || "—"}</option>}
                {durumlar.map((x) => <option key={x}>{x}</option>)}
              </select>
              <p className="small muted">Dosyayı kapatmak için ⋯ › Dosyayı kapat.</p>
            </>
          )}
          <p className="small">Dosya türü: <strong>{TUR_AD[tur]}</strong> <button type="button" className="btn ghost sm" disabled={kapali} onClick={() => setTurPenceresi(true)}>Türünü değiştir…</button></p>
          <p className="small muted">Takvimde yalnız programın açtığı kayıtlar güncellenir.</p>
        </form>
      </Pencere>
      {turPenceresi ? <TurPenceresi no={no} tur={tur} onKapat={() => setTurPenceresi(false)} /> : null}
    </>
  );
}
