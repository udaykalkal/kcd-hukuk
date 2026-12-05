import { sayfaKimligi, useGeri } from "../../app/geri";
import { useState, type ReactNode } from "react";
import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { gunMetni } from "../../../cekirdek/tarih";
import type { HesapBaglami, Oneri } from "../../../alan/dosya/sorguHesapBaglami";
import { ekBilgiler, ipucuMetni, satirdanListe, secilenToplam } from "./baglamYardimci";

/** What a field is, as far as the strip needs: how it is named and written. */
export interface BaglamAlani {
  ad: string;
  etiket: string;
  tur: string;
  secenekler?: readonly { deger: string; etiket: string }[];
}

/** The columns of a list field of a form (the rows of the file are written cell by cell). */
export interface BaglamListesi {
  ad: string;
  sutunlar: readonly { ad: string }[];
}

/** The way back in the header of a calculator opened from a file (to where the lawyer was, else the file); the plain way back to the list otherwise. Once, never both. */
export function HesapGeriBaglantisi({ dosyaNo, onGeri }: { dosyaNo: string; onGeri: () => void }): ReactNode {
  const geri = useGeri({ href: `#dosyalar?k=${encodeURIComponent(dosyaNo)}`, ad: dosyaNo });
  const kendiDosyasi = !geri.izli || sayfaKimligi(geri.href) === `dosya:${dosyaNo.toUpperCase()}`;
  if (dosyaNo) return <a className="btn ghost sm" href={geri.href} onClick={geri.onClick} aria-label={`${kendiDosyasi ? "Dosyaya dön" : "Geri dön"}: ${geri.ad}`}>‹ {geri.ad}</a>;
  return <button type="button" className="btn ghost sm" onClick={onGeri}>← Hesaplamalar</button>;
}

const deger = (o: Oneri, a: BaglamAlani | undefined): string => {
  if (a?.secenekler) return a.secenekler.find((s) => s.deger === o.deger)?.etiket ?? o.deger;
  if (a?.tur === "tarih") return gunMetni(o.deger);
  if (a?.tur === "evet") return o.deger === "evet" ? "Evet" : "Hayır";
  return o.deger;
};

/**
 * Under the header of a calculator opened from a file: ONE quiet line for everything the file offers beyond the exact facts
 * (those are already in their fields, each with its source). The line opens the offers with their sources; the lawyer ticks
 * and presses. Nothing is typed in by itself. A hint for a field (the client's side) is one quiet sentence.
 */
export function HesapBaglamiSeridi({ baglam, alanlar, listeler = [], uygula, satirEkle }: {
  baglam: HesapBaglami;
  alanlar: readonly BaglamAlani[];
  listeler?: readonly BaglamListesi[];
  /** Writes one value into a field, with the source line shown under it. */
  uygula: (ad: string, deger: string, kaynak: string) => void;
  /** Adds rows (cell by cell) to a list field of the form. */
  satirEkle?: (ad: string, satirlar: string[][]) => void;
}): ReactNode {
  const [acik, setAcik] = useState(false);
  const [secili, setSecili] = useState<Record<string, ReadonlySet<string>>>({});
  const [yazildi, setYazildi] = useState<ReadonlySet<string>>(new Set());
  const ek = ekBilgiler(baglam).filter((o) => alanlar.some((a) => a.ad === o.alan));
  const ipuclari = baglam.ipuclari.filter((i) => alanlar.some((a) => a.ad === i.alan));
  if (!baglam.dosya || (ek.length === 0 && ipuclari.length === 0)) return null;
  const isaretle = (alan: string, no: string, tek: boolean) =>
    setSecili((o) => {
      const s = new Set(tek ? [] : (o[alan] ?? []));
      if (o[alan]?.has(no)) s.delete(no);
      else s.add(no);
      return { ...o, [alan]: s };
    });
  const bitti = (alan: string) => setYazildi((o) => new Set([...o, alan]));
  const alanBul = (ad: string) => alanlar.find((a) => a.ad === ad);
  return (
    <div className="hb-seridi" role="group" aria-label={`Dosya ${baglam.dosya.no}`}>
      {ipuclari.length > 0 ? <p className="small muted hb-ipucu">{ipucuMetni(ipuclari)}</p> : null}
      {ek.length > 0 ? (
        <button type="button" className="btn link hb-satir" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          Dosyadan {ek.length} bilgi daha · {acik ? "Gizle" : "Göster"}
        </button>
      ) : null}
      {acik ? (
        <div className="hb-liste">
          {ek.map((o) => {
            const a = alanBul(o.alan);
            const etiket = a?.etiket ?? o.alan;
            const sec = secili[o.alan] ?? new Set<string>();
            const tamam = yazildi.has(o.alan);
            if (o.tur === "kural") {
              return (
                <div key={o.alan} className="hb-oge">
                  <p className="hb-baslik">{etiket}: <strong>{deger(o, a)}</strong></p>
                  <p className="small muted">{o.kaynak}</p>
                  <button type="button" className="btn sm" aria-label={`${etiket} alanına yaz`} disabled={tamam} onClick={() => { uygula(o.alan, o.deger, o.kaynak); bitti(o.alan); }}>{tamam ? "Yazıldı" : "Alana yaz"}</button>
                </div>
              );
            }
            const satirlar = o.satirlar ?? [];
            const liste = listeler.find((l) => l.ad === o.alan);
            const tek = a?.tur === "tarih";
            const toplam = secilenToplam(satirlar, sec);
            return (
              <div key={o.alan} className="hb-oge">
                <p className="hb-baslik">{etiket}</p>
                <p className="small muted">{o.kaynak}</p>
                <ul className="hb-satirlar">
                  {satirlar.map((s) => (
                    <li key={s.kayitNo}>
                      <label>
                        <input type="checkbox" checked={sec.has(s.kayitNo)} onChange={() => isaretle(o.alan, s.kayitNo, tek)} />
                        <span>{s.tarih ? gunMetni(s.tarih) : "Tarihsiz"} · {s.aciklama}{s.tutar !== null ? ` · ${liraMetni(s.tutar as Kurus)} TL` : ""}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                {a?.tur === "para" ? (
                  <p className="small">
                    {sec.size > 0 ? `${sec.size} kayıt · toplam ${liraMetni(toplam as Kurus)} TL ` : "Kayıtları işaretleyin. "}
                    <button type="button" className="btn sm" aria-label={`${etiket} alanına yaz`} disabled={sec.size === 0 || toplam <= 0} onClick={() => { uygula(o.alan, liraMetni(toplam as Kurus), `${o.kaynak} · ${sec.size} kayıt`); bitti(o.alan); }}>Alana yaz</button>
                  </p>
                ) : tek ? (
                  <p className="small">
                    <button type="button" className="btn sm" disabled={sec.size === 0} onClick={() => { const s = satirlar.find((x) => sec.has(x.kayitNo)); if (s) { uygula(o.alan, s.tarih, `${o.kaynak} · ${gunMetni(s.tarih)}`); bitti(o.alan); } }}>Bu tarihi kullan</button>
                  </p>
                ) : liste && satirEkle ? (
                  <p className="small">
                    <button type="button" className="btn sm" disabled={sec.size === 0} onClick={() => { satirEkle(o.alan, satirlar.filter((s) => sec.has(s.kayitNo)).map((s) => satirdanListe(s, liste.sutunlar))); bitti(o.alan); }}>Kayıtları forma ekle</button>
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
