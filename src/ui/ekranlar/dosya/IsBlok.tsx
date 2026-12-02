import { useState, useSyncExternalStore } from "react";
import { dosyaGorevleri, dosyaNotlari } from "../../../alan/kayit/sorgular";
import { notListesi } from "./notSuzgeci";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { bugun, tarihOku } from "../../../cekirdek/tarih";
import { useKomut, useOturum } from "../../kancalar";
import { kayitSatiri } from "../../kayitDurumu";
import { Bolum, BolumBos, ListeSatiri } from "../../ds";
import { trGun } from "../ortak/KayitKunyesi";
import { GorevSatiri, NotSatiri } from "./IsSatirlari";
import { isTaslakDinle, isTaslakSurum, yerelGorevEkle, yerelGorevler, yerelNotEkle, yerelNotlar } from "./isTaslak";
import { alindi } from "../../../oturum/kayitSonucu";

const KAPALI = kayitSatiri({ tur: "kapali" });
export const KAPALI_DURUM = /^(tamam|yapıld|iptal)/i;

/** The first word of a cell that holds a day (and maybe an hour): "2026-11-24 10:30" gives "2026-11-24". */
const ilkSozcuk = (s: string): string => s.trim().split(/[\sT]/)[0] ?? "";

/** A day of the sheet in the lawyer's form (24.11.2026), or what the cell holds when it is no day. */
export const gunMetni = (s: string): string => {
  const o = tarihOku(ilkSozcuk(s));
  return o.ok ? trGun(o.deger) : s.trim();
};

/** Whole days from `iso` to `bugunIso`; positive when `iso` has passed. */
const gunFarki = (iso: string, bugunIso: string): number => Math.round((Date.parse(`${bugunIso}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86_400_000);

interface GorevAlt {
  tur: string;
  durum: string;
  son: string;
  saat: string;
  sorumlu: string;
  tamamlanma: string;
}

/** The muted line under a görev or toplantı: its last day (with how late, in the danger tone) and who has it; or when it was finished. */
export function gorevAltSatiri(s: GorevAlt, bugunIso: string): { metin: string; gec: boolean } {
  const kim = s.sorumlu.trim();
  if (KAPALI_DURUM.test(s.durum.trim().toLocaleLowerCase("tr"))) {
    return { metin: [s.tamamlanma.trim() ? `Tamamlandı ${gunMetni(s.tamamlanma)}` : "Tamamlandı", kim].filter(Boolean).join(" · "), gec: false };
  }
  if (s.tur === "Toplantı") return { metin: [[gunMetni(s.son), s.saat.trim()].filter(Boolean).join(" "), kim].filter(Boolean).join(" · "), gec: false };
  const gun = tarihOku(ilkSozcuk(s.son));
  const fark = gun.ok ? gunFarki(gun.deger, bugunIso) : 0;
  const son = s.son.trim() ? `son gün ${gunMetni(s.son)}${s.saat.trim() ? ` ${s.saat.trim()}` : ""}` : "";
  return { metin: [son, fark > 0 ? `${fark} gün gecikti` : "", kim].filter(Boolean).join(" · "), gec: fark > 0 };
}

export function IsBlok({ dosyaNo, okuma, simdi }: { dosyaNo: string; okuma: OfisIzgara | null; simdi?: Date }) {
  const surum = useSyncExternalStore(isTaslakDinle, isTaslakSurum, isTaslakSurum);
  const o = useOturum();
  const komut = useKomut();
  const yazabilir = o.magaza !== null && o.profil !== null;
  const [gorev, setGorev] = useState("");
  const [not, setNot] = useState("");
  const okunanGorev = dosyaGorevleri(okuma?.gorevler, dosyaNo, okuma?.emekli);
  const okunanNot = notListesi(dosyaNotlari(okuma?.notlar, dosyaNo, okuma?.emekli));
  const yerelG = yerelGorevler(dosyaNo);
  const yerelN = yerelNotlar(dosyaNo);
  const gun = bugun(simdi ?? new Date());
  void surum;

  // the button and Enter do the same; an empty line adds nothing
  function gorevEkle() {
    if (komut.calisiyor || gorev.trim() === "") return;
    if (!yazabilir) {
      yerelGorevEkle(dosyaNo, gorev);
      setGorev("");
      return;
    }
    void komut.calistir("gorevEkle", { is: gorev, dosya: dosyaNo }).then((y) => {
      if (alindi(y)) setGorev("");
    });
  }
  function notEkle() {
    if (komut.calisiyor || not.trim() === "") return;
    if (!yazabilir) {
      yerelNotEkle(dosyaNo, not);
      setNot("");
      return;
    }
    void komut.calistir("notEkle", { dosya: dosyaNo, metin: not }).then((y) => {
      if (alindi(y)) setNot("");
    });
  }

  return (
    <div className="dy-yigin">
      {yazabilir ? null : <p role="status">{KAPALI}</p>}
      <Bolum baslik="Görev" etiket="Görev">
        {okunanGorev.length === 0 && yerelG.length === 0 ? <BolumBos>Bu dosyada açık görev yok.</BolumBos> : null}
        {okunanGorev.length === 0 && yerelG.length === 0 ? null : (
          <ul className="lk-l">
            {okunanGorev.map((s) => <GorevSatiri key={s.kayit} g={s} gun={gun} simdi={simdi} dosya={dosyaNo} />)}
            {yerelG.map((s) => (
              <ListeSatiri key={s.id} ton="tas" baslik={s.metin} alt={yazabilir ? undefined : KAPALI} />
            ))}
          </ul>
        )}
        <div className="dy-is-ekle">
          <label className="sr-only" htmlFor="is-gorev">Görev</label>
          <input id="is-gorev" className="input" placeholder="Görev yazın…" value={gorev} onChange={(e) => setGorev(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); gorevEkle(); } }} />
          <button type="button" className="btn sm" disabled={komut.calisiyor} onClick={gorevEkle}>
            {yazabilir ? "Görevi ekle" : "Görevi tut"}
          </button>
        </div>
      </Bolum>
      <Bolum baslik="Not" etiket="Not">
        {okunanNot.length === 0 && yerelN.length === 0 ? <BolumBos>Bu dosyada not yok.</BolumBos> : null}
        {okunanNot.length === 0 && yerelN.length === 0 ? null : (
          <ul className="lk-l">
            {okunanNot.map((s) => <NotSatiri key={s.kayit} n={s} dosya={dosyaNo} simdi={simdi} />)}
            {yerelN.map((s) => (
              <ListeSatiri key={s.id} ton="tas" baslik={s.metin} alt={yazabilir ? undefined : KAPALI} />
            ))}
          </ul>
        )}
        <div className="dy-is-ekle">
          <label className="sr-only" htmlFor="is-not">Not</label>
          <input id="is-not" className="input" placeholder="Not yazın…" value={not} onChange={(e) => setNot(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); notEkle(); } }} />
          <button type="button" className="btn sm" disabled={komut.calisiyor} onClick={notEkle}>
            {yazabilir ? "Notu ekle" : "Notu tut"}
          </button>
        </div>
      </Bolum>
    </div>
  );
}
