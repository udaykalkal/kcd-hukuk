import { useState, useSyncExternalStore } from "react";
import { dosyaGorevleri, dosyaNotlari } from "../../../alan/kayit/sorgular";
import type { OfisIzgara } from "../../../alan/dosya/sorgular";
import { bugun, tarihOku } from "../../../cekirdek/tarih";
import { useKomut, useOturum } from "../../kancalar";
import { kayitSatiri } from "../../kayitDurumu";
import { KayitEylemleri } from "../ortak/KayitEylemleri";
import { trGun } from "../ortak/KayitKunyesi";
import { isTaslakDinle, isTaslakSurum, yerelGorevEkle, yerelGorevler, yerelNotEkle, yerelNotlar } from "./isTaslak";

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
  const okunanNot = dosyaNotlari(okuma?.notlar, dosyaNo, okuma?.emekli);
  const yerelG = yerelGorevler(dosyaNo);
  const yerelN = yerelNotlar(dosyaNo);
  const gun = bugun(simdi ?? new Date());
  void surum;

  return (
    <div>
      {yazabilir ? null : <p role="status">{KAPALI}</p>}
      <section aria-label="Görev">
        <h3 className="card-t dy-alt-baslik">Görev</h3>
        {okunanGorev.length === 0 && yerelG.length === 0 ? <p className="muted">Bu dosyada açık görev yok.</p> : null}
        <ul className="rows">
          {okunanGorev.map((s) => {
            const alt = gorevAltSatiri(s, gun);
            const bitti = KAPALI_DURUM.test(s.durum.trim().toLocaleLowerCase("tr"));
            return (
              <li key={s.kayit} title={s.kayit} className={`row ke-satir${bitti ? " ke-bitti-satir" : ""}`}>
                <span className="dy-is-ana">
                  <span className="ke-baslik">{s.gorev}</span>
                  {alt.metin ? <span className={`small dy-is-meta${alt.gec ? " dy-is-gec" : ""}`}>{alt.metin}</span> : null}
                </span>
                <KayitEylemleri tur={s.tur === "Toplantı" ? "toplanti" : "gorev"} kayitNo={s.kayit} baslik={s.gorev} dosya={dosyaNo} durum={s.durum} simdi={simdi} />
              </li>
            );
          })}
          {yerelG.map((s) => (
            <li key={s.id} className="row"><span>{s.metin}</span>{yazabilir ? null : <span className="small">{KAPALI}</span>}</li>
          ))}
        </ul>
        <div className="dy-is-ekle">
          <label className="sr-only" htmlFor="is-gorev">Görev</label>
          <input id="is-gorev" className="input" value={gorev} onChange={(e) => setGorev(e.target.value)} />
          <button
            type="button"
            className="btn sm"
            disabled={komut.calisiyor}
            onClick={() => {
              if (!yazabilir) {
                yerelGorevEkle(dosyaNo, gorev);
                setGorev("");
                return;
              }
              void komut.calistir("gorevEkle", { is: gorev, dosya: dosyaNo }).then((y) => {
                if (y && y.yanit.durum !== "reddedildi") setGorev("");
              });
            }}
          >
            {yazabilir ? "Görevi ekle" : "Görevi tut"}
          </button>
        </div>
      </section>
      <section aria-label="Not">
        <h3 className="card-t dy-alt-baslik">Not</h3>
        {okunanNot.length === 0 && yerelN.length === 0 ? <p className="muted">Bu dosyada not yok.</p> : null}
        <ul className="rows">
          {okunanNot.map((s) => {
            const alt = [s.kim.trim(), s.tarih.trim() ? gunMetni(s.tarih) : ""].filter(Boolean).join(" · ");
            return (
              <li key={s.kayit} title={s.kayit} className="row ke-satir">
                <span className="dy-is-ana">
                  <span className="ke-baslik">{s.metin}</span>
                  {alt ? <span className="small dy-is-meta">{alt}</span> : null}
                </span>
                <KayitEylemleri tur="not" kayitNo={s.kayit} baslik={s.metin.slice(0, 40)} dosya={dosyaNo} simdi={simdi} />
              </li>
            );
          })}
          {yerelN.map((s) => (
            <li key={s.id} className="row"><span>{s.metin}</span>{yazabilir ? null : <span className="small">{KAPALI}</span>}</li>
          ))}
        </ul>
        <div className="dy-is-ekle">
          <label className="sr-only" htmlFor="is-not">Not</label>
          <input id="is-not" className="input" value={not} onChange={(e) => setNot(e.target.value)} />
          <button
            type="button"
            className="btn sm"
            disabled={komut.calisiyor}
            onClick={() => {
              if (!yazabilir) {
                yerelNotEkle(dosyaNo, not);
                setNot("");
                return;
              }
              void komut.calistir("notEkle", { dosya: dosyaNo, metin: not }).then((y) => {
                if (y && y.yanit.durum !== "reddedildi") setNot("");
              });
            }}
          >
            {yazabilir ? "Notu ekle" : "Notu tut"}
          </button>
        </div>
      </section>
    </div>
  );
}
