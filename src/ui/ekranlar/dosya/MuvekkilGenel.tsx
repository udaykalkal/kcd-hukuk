import { useMemo } from "react";
import { gorunenEsas, mahkemeKisa, tarafKisa } from "../../../alan/yazim/sorgular";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import type { MuvekkilMalisi } from "../../../oturum/maliVeri";
import { Cubuklar, Kart } from "../../ds";
import { ayKisa, gunMetni, kurusMetni, paraMetni } from "../mali/maliDurum";
import { DosyaBaglantisi } from "./IsSatirlari";
import { hareketler, yaklasanlar } from "./MuvekkilGenelVeri";
import { alinacakMasraf, type MaliOzetleri } from "./MuvekkilMaliVeri";
import { ParaYazi } from "./MuvekkilParca";
import type { MuvekkilOzeti, TakvimSatiri } from "./MuvekkilVeri";

const TUR_TON: Record<string, string> = { "Duruşma": "accent", "Süre": "bad", "Görev": "", "Toplantı": "" };
const EN_FAZLA_DOSYA = 6;

/**
 * One line pair of the narrow "Süren dosyalar" card: the other side (the client is the page), or the subject when there is
 * none; under it the court and the esas; at the right the next date in its kind's tone. The whole row opens the dosya.
 */
function SurenDosya({ r, sonraki }: { r: Record<string, string>; sonraki: TakvimSatiri | undefined }) {
  const karsi = tarafKisa(r.karsi ?? "");
  const mahkemeEsas = [mahkemeKisa(r.merci ?? ""), gorunenEsas(r.esas ?? "")].filter((x) => x !== "").join(" · ");
  // no other side and no subject: the court and esas lead, so the row is never empty
  const ilk = karsi ? `– ${karsi}` : (r.konu ?? "").trim() || mahkemeEsas || "Ayrıntı girilmemiş";
  const alt = ilk === mahkemeEsas ? "" : mahkemeEsas;
  const tarih = sonraki ? (sonraki.bekliyor ? "Sonuç bekleniyor" : `${sonraki.tur === "sure" ? "Süre " : ""}${sonraki.zaman}`) : "";
  return (
    <li>
      <a className="muv-dosya" href={`#dosyalar?k=${encodeURIComponent(r.kayit ?? "")}`}>
        <span className="muv-dosya-ana">
          <span className="muv-dosya-l1" title={ilk}>{ilk}</span>
          {alt ? <span className="muv-dosya-l2 small">{alt}</span> : null}
        </span>
        {tarih ? <span className={`muv-dosya-tarih small num dl2-s-${sonraki?.ton ?? "normal"}`}>{tarih}</span> : null}
      </a>
    </li>
  );
}

/**
 * Genel: the lawyer's overview of one client in two columns. On the left what is coming (hearings, süreler, tasks) and the
 * last things that happened; on the right the open dosyalar and, when the money is read, a twelve-month look at tahsilat.
 */
export function GenelSekmesi({ ozet, mali, ozetleri, simdi, onSekme }: { ozet: MuvekkilOzeti; mali: MuvekkilMalisi | null; ozetleri: MaliOzetleri | null; simdi: Date; onSekme: (id: string) => void }) {
  const gun = bugunIso(simdi);
  const yak = useMemo(() => yaklasanlar(ozet, gun), [ozet, gun]);
  const hareket = useMemo(
    () => hareketler(ozet, (ozetleri?.tumu.tahsilatlar ?? []).map((t) => ({ id: t.id, tarih: t.tarih, tutarMetni: paraMetni({ [t.kod]: t.tutar }), aciklama: t.aciklama }))),
    [ozet, ozetleri],
  );
  // the open dosyalar, the one with the nearest date first, each with its own next date (a passed hearing waits for its result)
  const acik = useMemo(() => {
    const sonraki = new Map<string, TakvimSatiri>();
    for (const r of ozet.takvim) if (!sonraki.has(r.dosya)) sonraki.set(r.dosya, r);
    return ozet.dosyalar
      .filter((d) => d.grup === "suren")
      .map((d, i) => ({ d, i, s: sonraki.get(d.satir.kayit ?? "") }))
      .sort((a, b) => (a.s?.gun ?? 1e6) - (b.s?.gun ?? 1e6) || a.i - b.i);
  }, [ozet]);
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
            <ul className="muv-dosyalar" aria-label="Süren dosyalar">
              {acik.slice(0, EN_FAZLA_DOSYA).map(({ d, s }) => <SurenDosya key={`${d.tur}-${d.satir.kayit ?? ""}`} r={d.satir} sonraki={s} />)}
            </ul>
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
