import { KisiAvatar } from "../../app/KisiAvatar";
import { useMemo } from "react";
import { gorunenEsas, mahkemeKisa, tarafKisa } from "../../../alan/yazim/sorgular";
import { bugun as bugunIso } from "../../../cekirdek/tarih";
import type { MuvekkilMalisi } from "../../../oturum/maliVeri";
import type { DosyaTur } from "../../../alan/dosya/sorgular";
import { Bolum, BolumBos, BosAlan, Cubuklar, Dugme, FormAlani, FormIzgara, Rozet, type ListeTon, type TintAilesi } from "../../ds";
import type { IkonAd } from "../../app/Ikon";
import { KayitSatiri } from "./KayitSatiri";
import { ayKisa, gunMetni, kurusMetni, paraMetni } from "../mali/maliDurum";
import { DosyaBaglantisi } from "./IsSatirlari";
import { hareketler, yaklasanlar } from "./MuvekkilGenelVeri";
import { alinacakMasraf, type MaliOzetleri } from "./MuvekkilMaliVeri";
import { ParaYazi } from "./MuvekkilParca";
import type { MuvekkilOzeti, TakvimSatiri } from "./MuvekkilVeri";

/** The kind colour of a coming item and of a kind of dosya: the same bars as the lists. */
const YAK_TON: Record<string, ListeTon> = { "Duruşma": "durusma", "Süre": "sure", "Görev": "gorev", "Toplantı": "toplanti" };
const YAK_ROZET: Record<string, TintAilesi> = { "Duruşma": "blue", "Süre": "red", "Görev": "green", "Toplantı": "teal" };
const DOSYA_KUTU: Record<DosyaTur, { ikon: IkonAd; ton: TintAilesi }> = { dava: { ikon: "mahkeme", ton: "blue" }, icra: { ikon: "icra", ton: "orange" }, sorusturma: { ikon: "sorusturma", ton: "teal" }, arabuluculuk: { ikon: "arabuluculuk", ton: "purple" } };
const EN_FAZLA_DOSYA = 6;

/**
 * One line pair of the narrow "Süren dosyalar" card: the other side (the client is the page), or the subject when there is
 * none; under it the court and the esas; at the right the next date in its kind's tone. The whole row opens the dosya.
 */
function SurenDosya({ r, tur, sonraki }: { r: Record<string, string>; tur: DosyaTur; sonraki: TakvimSatiri | undefined }) {
  const karsi = tarafKisa(r.karsi ?? "");
  const mahkemeEsas = [mahkemeKisa(r.merci ?? ""), gorunenEsas(r.esas ?? "")].filter((x) => x !== "").join(" · ");
  // no other side and no subject: the court and esas lead, so the row is never empty
  const ilk = karsi || (r.konu ?? "").trim() || mahkemeEsas || "Ayrıntı girilmemiş";
  const alt = ilk === mahkemeEsas ? "" : mahkemeEsas;
  const tarih = sonraki ? (sonraki.bekliyor ? "Sonuç bekleniyor" : `${sonraki.tur === "sure" ? "Süre " : ""}${sonraki.zaman}`) : "";
  return (
    <KayitSatiri
      ton="tas"
      ikon={DOSYA_KUTU[tur].ikon}
      kutuTon={DOSYA_KUTU[tur].ton}
      baslik={ilk}
      alt={alt || undefined}
      sag={tarih ? <Rozet ton={sonraki?.bekliyor ? "orange" : sonraki?.tur === "sure" ? "red" : "blue"}>{tarih}</Rozet> : null}
      href={`#dosyalar?k=${encodeURIComponent(r.kayit ?? "")}`}
    />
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

  const paraVar = mali !== null && ozetleri !== null && (toplam12 !== 0 || alinacak !== 0 || gecikenToplam !== 0);
  // nothing coming, nothing happened, no running dosya: one line, not three empty cards (19-UA-06)
  if (yak.length === 0 && hareket.length === 0 && acik.length === 0 && !paraVar) {
    return <div className="muv-genel"><BosAlan metin="Bu müvekkilin açık işi yok." boyut="satir" /></div>;
  }
  return (
    <div className="muv-genel">
      <div className="muv-kolon">
        <Bolum baslik="Yaklaşanlar">
          {yak.length === 0 ? (
            <BolumBos>Yaklaşan duruşma, süre ya da görev yok.</BolumBos>
          ) : (
            <ul className="lk-l" aria-label="Yaklaşanlar">
              {yak.map((y) => (
                <KayitSatiri
                  key={y.anahtar}
                  ton={YAK_TON[y.tur] ?? "gok"}
                  baslik={y.ne}
                  alt={<>{y.tur} · <DosyaBaglantisi no={y.dosya} /></>}
                  sag={<Rozet ton={YAK_ROZET[y.tur] ?? "blue"}>{y.zaman}</Rozet>}
                />
              ))}
            </ul>
          )}
        </Bolum>
        <Bolum baslik="Son hareketler">
          {hareket.length === 0 ? (
            <BolumBos>Henüz bir hareket yok.</BolumBos>
          ) : (
            <ul className="lk-l" aria-label="Son hareketler">
              {hareket.map((h) => (
                <KayitSatiri
                  key={h.anahtar}
                  ton="kum"
                  baslik={h.metin}
                  alt={[gunMetni(h.iso), h.ne].filter(Boolean).join(" · ")}
                  sag={h.kim ? <KisiAvatar kisi={h.kim} boyut="sm" /> : null}
                />
              ))}
            </ul>
          )}
        </Bolum>
      </div>
      <div className="muv-kolon">
        <Bolum baslik="Süren dosyalar" eylemler={acik.length > 0 ? <Dugme tur="yazi" onClick={() => onSekme("dosyalar")}>{acik.length > EN_FAZLA_DOSYA ? `Tümü (${acik.length})` : "Tümü"}</Dugme> : undefined}>
          {acik.length === 0 ? (
            <BolumBos>Süren dosya yok.</BolumBos>
          ) : (
            <ul className="lk-l" aria-label="Süren dosyalar">
              {acik.slice(0, EN_FAZLA_DOSYA).map(({ d, s }) => <SurenDosya key={`${d.tur}-${d.satir.kayit ?? ""}`} r={d.satir} tur={d.tur} sonraki={s} />)}
            </ul>
          )}
        </Bolum>
        {mali && ozetleri ? (
          <Bolum baslik="Mali özet" eylemler={<Dugme tur="yazi" onClick={() => onSekme("mali")}>Mali sekmesi</Dugme>}>
            <div className="muv-mini">
              {aylik.slice(-6).every((a) => a.tutar === 0) ? (
                <p className="muv-bos">Bu dönemde tahsilat yok.</p>
              ) : (
                <Cubuklar ad="Aylara göre tahsilat" ozet={`Son 12 ay, toplam ${kurusMetni(toplam12)}`} yon="dikey" veri={aylik.map((a) => ({ id: a.ay, etiket: ayKisa(a.ay), deger: a.tutar, metin: kurusMetni(a.tutar) }))} />
              )}
            </div>
            <FormIzgara etiket="Mali durum">
              <FormAlani etiket="Masraf alınacak"><ParaYazi metin={kurusMetni(alinacak)} /></FormAlani>
              <FormAlani etiket="Vadesi geçen taksit"><span><ParaYazi metin={kurusMetni(gecikenToplam)} />{gecikenTaksit.length ? <span className="small muted"> · {gecikenTaksit.length} taksit</span> : null}</span></FormAlani>
            </FormIzgara>
          </Bolum>
        ) : null}
      </div>
    </div>
  );
}
