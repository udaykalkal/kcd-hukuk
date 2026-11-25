import { useMemo } from "react";
import { sorumluKisaYap } from "../../../alan/dosya/sorguListe";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import type { MuvekkilMalisi } from "../../../oturum/maliVeri";
import { Cubuklar, Kart } from "../../ds";
import { ayKisa, gunMetni, kurusMetni, paraMetni } from "../mali/maliDurum";
import { SatirGorunum } from "./DosyaSatiri";
import { DosyaBaglantisi } from "./IsSatirlari";
import { hareketler, yaklasanlar } from "./MuvekkilGenelVeri";
import { alinacakMasraf, type MaliOzetleri } from "./MuvekkilMaliVeri";
import { ParaYazi } from "./MuvekkilParca";
import type { MuvekkilOzeti } from "./MuvekkilVeri";

const SEKME_AD = { dava: "Davalar", icra: "İcra", sorusturma: "Soruşturma", arabuluculuk: "Arabuluculuk" } as const;
const TUR_TON: Record<string, string> = { "Duruşma": "accent", "Süre": "bad", "Görev": "", "Toplantı": "" };
const EN_FAZLA_DOSYA = 6;

/**
 * Genel: the lawyer's overview of one client in two columns. On the left what is coming (hearings, süreler, tasks) and the
 * last things that happened; on the right the open dosyalar and, when the money is read, a twelve-month look at tahsilat.
 */
export function GenelSekmesi({ ozet, ekip, mali, ozetleri, simdi, onSekme }: { ozet: MuvekkilOzeti; ekip: readonly { kisa: string; ad: string }[]; mali: MuvekkilMalisi | null; ozetleri: MaliOzetleri | null; simdi: Date; onSekme: (id: string) => void }) {
  const gun = bugunIso(simdi);
  const yak = useMemo(() => yaklasanlar(ozet, gun), [ozet, gun]);
  const hareket = useMemo(
    () => hareketler(ozet, (ozetleri?.tumu.tahsilatlar ?? []).map((t) => ({ id: t.id, tarih: t.tarih, tutarMetni: paraMetni({ [t.kod]: t.tutar }), aciklama: t.aciklama }))),
    [ozet, ozetleri],
  );
  const acik = useMemo(() => {
    const kisa = sorumluKisaYap(ozet.dosyalar.map((d) => d.satir), ekip);
    const sonraki = new Map<string, number>();
    for (const r of ozet.takvim) if (!sonraki.has(r.dosya)) sonraki.set(r.dosya, r.gun);
    return ozet.dosyalar
      .map((d, i) => ({ ...d, satir: kisa[i] ?? d.satir }))
      .filter((d) => d.grup === "suren")
      .map((d, i) => ({ d, i, g: sonraki.get(d.satir.kayit ?? "") ?? 1e6 }))
      .sort((a, b) => a.g - b.g || a.i - b.i)
      .map((x) => x.d);
  }, [ozet, ekip]);
  const gecikenTaksit = (mali?.anlasmalar ?? []).flatMap((a) => a.taksitler).filter((t) => t.durum === "Gecikti");
  const gecikenToplam = gecikenTaksit.reduce((t, x) => t + x.tutar, 0);
  const alinacak = alinacakMasraf(ozetleri?.tumu.grup ?? null);
  const aylik = ozetleri?.aylik ?? [];
  const toplam12 = aylik.reduce((t, a) => t + a.tutar, 0);

  return (
    <div className="muv-genel">
      <div className="muv-kolon">
        <Kart baslik="Yaklaşanlar" aciklama="Sıradaki duruşma, süre ve görevler.">
          {yak.length === 0 ? (
            <p className="muv-bos">Yaklaşan duruşma, süre ya da görev yok.</p>
          ) : (
            <ul className="muv-yak" aria-label="Yaklaşanlar">
              {yak.map((y) => (
                <li key={y.anahtar} className="muv-yak-satir">
                  <span className={`muv-yak-tarih num dl2-s-${y.ton}`}>{y.zaman}</span>
                  <span className={`chip mini ${TUR_TON[y.tur] ?? ""}`}>{y.tur}</span>
                  <span className="muv-yak-ne" title={y.ne}>{y.ne}</span>
                  <span className="muv-yak-dosya small num"><DosyaBaglantisi no={y.dosya} /></span>
                </li>
              ))}
            </ul>
          )}
        </Kart>
        <Kart baslik="Son hareketler" aciklama="Notlar, biten işler ve tahsilatlar.">
          {hareket.length === 0 ? (
            <p className="muv-bos">Henüz bir hareket yok.</p>
          ) : (
            <ul className="muv-hareket" aria-label="Son hareketler">
              {hareket.map((h) => (
                <li key={h.anahtar} className="muv-hareket-satir">
                  <span className="muv-hareket-tarih small num">{gunMetni(h.iso)}</span>
                  <span className="muv-hareket-ne small">{h.ne}</span>
                  <span className="muv-hareket-metin" title={h.metin}>{h.metin}</span>
                  {h.kim ? <span className="small muted">{h.kim}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </Kart>
      </div>
      <div className="muv-kolon">
        <Kart baslik="Süren dosyalar" aciklama="Sıradaki tarihi en yakın olandan başlayarak." dugmeler={acik.length > EN_FAZLA_DOSYA ? <button type="button" className="btn ghost sm" onClick={() => onSekme("dosyalar")}>Tümü ({acik.length})</button> : acik.length > 0 ? <button type="button" className="btn ghost sm" onClick={() => onSekme("dosyalar")}>Tümü</button> : undefined}>
          {acik.length === 0 ? (
            <p className="muv-bos">Süren dosya yok.</p>
          ) : (
            <div className="dl2-satirlar" role="list" aria-label="Süren dosyalar">
              {acik.slice(0, EN_FAZLA_DOSYA).map((d) => <SatirGorunum key={`${d.tur}-${d.satir.kayit ?? ""}`} r={d.satir} sekme={SEKME_AD[d.tur]} bugunIso={gun} />)}
            </div>
          )}
        </Kart>
        {mali && ozetleri ? (
          <Kart baslik="Mali özet" aciklama="Son on iki ayın tahsilatı." dugmeler={<button type="button" className="btn ghost sm" onClick={() => onSekme("mali")}>Mali sekmesi</button>}>
            <div className="muv-mini">
              {toplam12 === 0 ? (
                <p className="muv-bos">Son on iki ayda tahsilat yok.</p>
              ) : (
                <Cubuklar
                  ad="Aylara göre tahsilat"
                  ozet={`Son 12 ay, toplam ${kurusMetni(toplam12)}`}
                  yon="dikey"
                  veri={aylik.map((a) => ({ id: a.ay, etiket: ayKisa(a.ay), deger: a.tutar, metin: kurusMetni(a.tutar) }))}
                />
              )}
            </div>
            <dl className="muv-satirlar">
              <div><dt>Masraf alınacak</dt><dd><ParaYazi metin={kurusMetni(alinacak)} /></dd></div>
              <div><dt>Vadesi geçen taksit</dt><dd className={gecikenTaksit.length ? "mali-eksi" : ""}><ParaYazi metin={kurusMetni(gecikenToplam)} />{gecikenTaksit.length ? <span className="small muted"> · {gecikenTaksit.length} taksit</span> : null}</dd></div>
            </dl>
          </Kart>
        ) : null}
      </div>
    </div>
  );
}
