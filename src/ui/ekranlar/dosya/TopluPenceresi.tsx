import { useState } from "react";
import { muvekkilAdi, type Satir } from "../../../alan/dosya/sorguListe";
import { acikMi, SECILIR_DURUMLAR } from "../../../alan/dosya/sorguSecim";
import { alindi, redKodu } from "../../../oturum/kayitSonucu";
import { Pencere } from "../../ds";
import { useKomut } from "../../kancalar";
import { KisiSecimi } from "../ortak/KisiSecimi";
import type { Sekme } from "./listeAdres";
import { LISTE_SEKME } from "./dosyaTur";
import { degisecekler } from "./topluSecim";

/** Files saved together: one save carries a limited number of changes, so a long selection goes in groups. */
const PARTI = 15;

const TURLER = Object.keys(LISTE_SEKME) as (keyof typeof LISTE_SEKME)[];
const turu = (sekme: Sekme) => TURLER.find((t) => LISTE_SEKME[t] === sekme) ?? "dava";
/** The statuses a list of this tab can be moved to: on "Tümü" only those every kind of file knows. */
const durumlar = (sekme: Sekme): readonly string[] => (sekme === "Tümü" ? SECILIR_DURUMLAR.dava.filter((d) => TURLER.every((t) => SECILIR_DURUMLAR[t].includes(d))) : SECILIR_DURUMLAR[turu(sekme)]);

/** "Toplu değiştir" (publish 1.34): one lawyer and/or one status for the listed open files that stay ticked. */
export function TopluPenceresi({ kayitlar, sekme, onKapat }: { kayitlar: readonly Satir[]; sekme: Sekme; onKapat: () => void }) {
  const komut = useKomut();
  // the list as it stood when the window opened: a saved change must not drop files out from under the person
  const [liste] = useState(() => kayitlar.filter((r) => r.kayit && acikMi(r.durum ?? "")));
  const kapali = useState(() => kayitlar.length - liste.length)[0];
  const [secili, setSecili] = useState<ReadonlySet<string>>(() => new Set());
  const [sorumlu, setSorumlu] = useState("");
  const [durum, setDurum] = useState("");
  const [acikIsler, setAcikIsler] = useState(true);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [sonuc, setSonuc] = useState("");

  const degistir = (no: string) => {
    const y = new Set(secili);
    if (!y.delete(no)) y.add(no);
    setSecili(y);
  };

  const yazilacak = degisecekler(liste, secili, sorumlu, durum);

  async function kaydet() {
    setKaydediliyor(true);
    setSonuc("");
    const sira = [...yazilacak];
    const partiler: string[][] = [];
    for (let i = 0; i < sira.length; i += PARTI) partiler.push(sira.slice(i, i + PARTI));
    const biten = new Set<string>();
    let hata = false;
    for (let parti = partiler.shift(); parti; parti = partiler.shift()) {
      const y = await komut.calistir("topluDosyaDegistir", { dosyalar: parti, ...(sorumlu ? { sorumlu, acikIsler } : {}), ...(durum ? { durum } : {}) });
      const kod = redKodu(y)?.kod ?? "";
      if (kod === "toplu_cok" && parti.length > 1) {
        partiler.unshift(parti.slice(0, Math.ceil(parti.length / 2)), parti.slice(Math.ceil(parti.length / 2)));
      } else if (alindi(y) || kod === "degisiklik_yok") {
        for (const no of parti) biten.add(no);
      } else {
        hata = true;
        break;
      }
    }
    setKaydediliyor(false);
    if (!hata) return onKapat();
    // what went through is unticked, so "Kaydet" again carries only the rest
    setSecili(new Set(sira.filter((no) => !biten.has(no))));
    setSonuc(`${biten.size} dosya işlendi, ${sira.length - biten.size} dosya kaldı.`);
  }

  const hepsi = liste.length > 0 && secili.size === liste.length;
  const secildi = sorumlu !== "" || durum !== "";
  return (
    <Pencere baslik="Toplu değiştir" onKapat={onKapat} boyut="M" disKapatir={false}>
      <form aria-label="Toplu değiştir" onSubmit={(e) => { e.preventDefault(); void kaydet(); }}>
        <KisiSecimi id="tp-kisi" etiket="Sorumlu avukat" deger={sorumlu} onDegis={setSorumlu} bos="Değiştirme" />
        {sorumlu ? (
          <label className="small">
            <input type="checkbox" checked={acikIsler} onChange={(e) => setAcikIsler(e.target.checked)} /> Önceki sorumlunun açık görev ve süreleri de geçsin
          </label>
        ) : null}
        <label className="small" htmlFor="tp-durum">Durum</label>
        <select id="tp-durum" className="select" value={durum} onChange={(e) => setDurum(e.target.value)}>
          <option value="">Değiştirme</option>
          {durumlar(sekme).map((d) => <option key={d}>{d}</option>)}
        </select>
        <label className="small">
          <input type="checkbox" checked={hepsi} onChange={() => setSecili(new Set(hepsi ? [] : liste.map((r) => r.kayit as string)))} /> Tümünü seç ({secili.size} / {liste.length})
        </label>
        <div className="tp-liste" role="group" aria-label="Dosyalar">
          {liste.map((r) => (
            <label key={r.kayit}>
              <input type="checkbox" checked={secili.has(r.kayit as string)} onChange={() => degistir(r.kayit as string)} />
              <span>
                {muvekkilAdi(r)}
                <span className="small muted"> · {[r.kayit, r.durum, r.sorumlu].filter(Boolean).join(" · ")}</span>
              </span>
            </label>
          ))}
        </div>
        {kapali > 0 ? <p className="small muted">Kapalı {kapali} dosya listede yok.</p> : null}
        <p className="small muted">Liste, süzdüğünüz dosyalardır. Kalabalık seçim {PARTI} dosyalık gruplar halinde kaydedilir; her grup ayrı geri alınır.</p>
        {secildi && secili.size > yazilacak.length ? <p className="small muted">Seçili {secili.size - yazilacak.length} dosyada bu değer zaten var; yazılmaz.</p> : null}
        {sonuc ? <p className="small" role="status">{sonuc}</p> : null}
        <div className="btn-row">
          <button type="submit" className="btn primary" disabled={kaydediliyor || yazilacak.length === 0 || (!sorumlu && !durum)}>
            {kaydediliyor ? "Kaydediliyor…" : `Kaydet (${yazilacak.length} dosya)`}
          </button>
          <button type="button" className="btn ghost" onClick={onKapat}>Vazgeç</button>
        </div>
      </form>
    </Pencere>
  );
}
