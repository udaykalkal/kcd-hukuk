import { Children, useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ayaGore, maliOzet } from "../../../alan/mali/sorgular";
import type { MaliGirdi, MaliSecenek, Para } from "../../../alan/mali/tip";
import { Cubuklar, Kart, RakamKarti, RakamKutusu, Segment } from "../../ds";
import { ayAdi, ayKisa, kurusMetni, lira, paraMetni } from "./maliDurum";
import { izgaraDegerleri, kisaTutar, yukseklikOrani, type YilAyi } from "./yilGrafik";

/** One figure of a dashboard: a grey tile that opens the rows behind it. Zero reads "—", only an owed balance (`borc`) takes the danger tone. */
export function Sayi({ ad, deger, acik, alt, borc }: { ad: string; deger: Para | number; acik: () => void; alt?: { metin: string; ac: () => void }; borc?: boolean }) {
  const metin = typeof deger === "number" ? kurusMetni(deger) : paraMetni(deger);
  // amounts in two currencies may take two lines, but an amount is never parted from its currency
  const parcalar = metin.split(" · ").flatMap((p, i) => [...(i ? [" · "] : []), <span key={i} className="mali-para">{p}</span>]);
  const kutu = <RakamKutusu ad={ad} deger={parcalar} ton={borc ? "bad" : undefined} baslik="Kayıtları aç" onClick={acik} />;
  if (!alt) return kutu;
  return (
    <div className="mali-kart-kut">
      {kutu}
      <button type="button" className="btn link mali-oto-satir" onClick={alt.ac}>{alt.metin}</button>
    </div>
  );
}

export function Grup({ baslik, children }: { baslik: string; children: ReactNode }) {
  // in a row of groups each takes room by how many figures it holds, so a one-figure card is not a wide empty panel
  const adet = Children.toArray(children).length;
  return (
    <div className="mali-grup" style={{ flexGrow: Math.max(1, adet), "--adet": Math.max(1, adet), "--iki": Math.min(2, Math.max(1, adet)), "--dar": adet >= 4 ? 2 : Math.max(1, adet) } as CSSProperties}>
      <RakamKarti baslik={baslik} etiket={baslik}>
        {children}
      </RakamKarti>
    </div>
  );
}

/** One card of the Gelir and Masraf tabs: what it measures, the figure, and a line under it. With `acik` the whole tile opens the rows behind it. */
export interface PanoKartiTanimi {
  id: string;
  ad: string;
  deger: string;
  alt?: string;
  acik?: () => void;
}

/** The figures of a dashboard as the grey tiles of one card; a tile with nothing to say is never in the list. */
export function PanoKartlari({ etiket, kartlar }: { etiket: string; kartlar: readonly PanoKartiTanimi[] }) {
  if (kartlar.length === 0) return null;
  return (
    <RakamKarti etiket={etiket}>
      {kartlar.map((k) => (
        <RakamKutusu key={k.id} ad={k.ad} deger={k.deger} alt={k.alt} onClick={k.acik} baslik={k.acik ? "Kayıtları aç" : undefined} />
      ))}
    </RakamKarti>
  );
}

/** The chart of tahsilat by month with last year beside it; a bar opens the rows of that month. */
export function AylikTahsilat({ girdi, secenek, onSec }: { girdi: MaliGirdi; secenek: MaliSecenek; onSec: (ay: string) => void }) {
  const aylar = useMemo(() => ayaGore(girdi, secenek), [girdi, secenek]);
  const net = useMemo(() => maliOzet(girdi, secenek).tahsilat.net, [girdi, secenek]);
  const yabanci = Object.entries(net).filter(([k]) => k !== "TRY");
  return (
    <Kart baslik="Aylara göre tahsilat" aciklama="" etiket="Aylara göre tahsilat">
      <Cubuklar
        ad="Aylara göre tahsilat"
        ozet={`${aylar.aylar.length} ay, toplam ${paraMetni({ TRY: lira(net) })}. Her ayın net tahsilatı, varsa yanında bir yıl öncesi; bir çubuğa basınca o ayın kayıtları açılır.`}
        yon="dikey"
        oncekiAdi="Bir yıl önce"
        veri={aylar.aylar.map((a) => ({ id: a.ay, etiket: ayKisa(a.ay), deger: lira(a.tahsilat), metin: paraMetni(a.tahsilat), onceki: { deger: lira(a.onceki.tahsilat), metin: paraMetni(a.onceki.tahsilat) } }))}
        onSec={onSec}
      />
      {yabanci.length > 0 ? <p className="small muted">Grafik yalnız lirayı gösterir.</p> : null}
    </Kart>
  );
}

/** What the chart shows: this year's tahsilat with masraf beside it, this year against last year's tahsilat, or the masraf alone. */
export type GrafikModu = "yil" | "karsilastir" | "masraf";

/** The sentence of one month in the mode: the title of its bars, its name for a screen reader and the line under the chart. */
export function ayMetni(a: YilAyi, mod: GrafikModu, yil: string): string {
  if (mod === "karsilastir") {
    const o = a.onceki === null ? "—" : kurusMetni(a.onceki);
    const d = a.degisim === null ? "" : ` · ${a.degisim > 0 ? "+" : a.degisim < 0 ? "−" : ""}%${Math.abs(a.degisim)}`;
    return `${ayAdi(a.ay)} · ${yil}: ${kurusMetni(a.tahsilat)} · ${Number(yil) - 1}: ${o}${d}`;
  }
  if (mod === "masraf") return `${ayAdi(a.ay)} · masraf ${kurusMetni(a.masraf)}`;
  return `${ayAdi(a.ay)} · tahsilat ${kurusMetni(a.tahsilat)} · masraf ${kurusMetni(a.masraf)}`;
}

/**
 * The year so far by month (`mali-B.png`, drawn like Apple's Stocks and Screen Time): January to this month on one scale, three
 * quiet grid lines with short amounts ("1,2 Mn") on the left, every month in full colour (2.21.1: pale months read as an empty chart), the
 * amount above a bar when there is room, a month with nothing as a hairline. A segmented control chooses what is drawn: "Bu yıl"
 * (tahsilat green with masraf orange beside it), "Geçen yılla karşılaştır" (this year's tahsilat in front of last year's same
 * month as a quiet grey bar; a month last year had nothing in shows no grey bar) or "Masraf". Clicking, tapping or pressing Enter
 * on a month selects it (`secili`; the same month again clears it): the other months fade and its amounts, both years and the change
 * in comparison, are written for it; the arrow keys move between the months. Hovering reads a month without selecting it.
 */
export function YilGrafik({ aylar, secili, onSec, mod, onMod, yil }: { aylar: readonly YilAyi[]; secili: string | null; onSec: (ay: string | null) => void; mod: GrafikModu; onMod: (m: GrafikModu) => void; yil: string }) {
  const [uzerinde, uzerine] = useState<string | null>(null);
  if (aylar.length === 0) return null;
  const onceYil = String(Number(yil) - 1);
  const ana = (a: YilAyi): number => (mod === "masraf" ? a.masraf : a.tahsilat);
  const en = Math.max(0, ...aylar.flatMap((a) => (mod === "yil" ? [a.tahsilat, a.masraf] : mod === "karsilastir" ? [a.tahsilat, a.onceki ?? 0] : [a.masraf])));
  const izgara = izgaraDegerleri(en);
  const ust = izgara[0];
  const gosterilen = aylar.find((a) => a.ay === uzerinde) ?? null; // a month line only while one is pointed at
  const ozet = aylar.map((a) => ayMetni(a, mod, yil).replace(`${ayAdi(a.ay)} · `, `${ayKisa(a.ay)}: `)).join("; ");
  const yuk = (v: number): string => `${yukseklikOrani(v, ust) * 100}%`;
  const ok = (e: KeyboardEvent<HTMLButtonElement>) => {
    const yon = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (yon === 0) return;
    e.preventDefault();
    const dugmeler = [...(e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button.mali-ay-cift") ?? [])];
    dugmeler[dugmeler.indexOf(e.currentTarget) + yon]?.focus();
  };
  return (
    <figure className={`mali-ay mali-ay-${mod}`} aria-label="Bu yıl: aylara göre tahsilat ve masraf">
      <Segment etiket="Grafik" tur="secim" secenekler={[{ id: "yil", ad: "Bu yıl" }, { id: "karsilastir", ad: "Geçen yılla karşılaştır" }, { id: "masraf", ad: "Masraf" }]} deger={mod} onDegis={(id) => onMod(id as GrafikModu)} />
      <div className="mali-ay-alan">
        <div className="mali-ay-eksen" aria-hidden="true">
          {izgara.map((d) => <span key={d} className="num">{d === 0 ? "0" : kisaTutar(d)}</span>)}
        </div>
        <div className="mali-ay-plan">
          <div className="mali-ay-izgara" aria-hidden="true"><i /><i /><i /></div>
          <div className={`mali-ay-cubuklar${secili ? " secimli" : ""}`} role="group" aria-label={ozet} style={{ gridTemplateColumns: `repeat(${aylar.length}, minmax(0, 1fr))` }}>
            {aylar.map((a) => {
              const bos = mod === "yil" ? a.bos : ana(a) === 0 && (mod !== "karsilastir" || a.onceki === null);
              return (
                <button
                  key={a.ay}
                  type="button"
                  className={`mali-ay-cift${a.simdiki ? " simdiki" : ""}${bos ? " bos" : ""}${a.ay === secili ? " secili" : ""}`}
                  title={ayMetni(a, mod, yil)}
                  aria-label={ayMetni(a, mod, yil)}
                  aria-pressed={a.ay === secili}
                  onPointerEnter={(e) => { if (e.pointerType === "mouse") uzerine(a.ay); }}
                  onPointerLeave={() => uzerine(null)}
                  onFocus={() => uzerine(a.ay)}
                  onBlur={() => uzerine(null)}
                  onKeyDown={ok}
                  onClick={() => onSec(a.ay === secili ? null : a.ay)}
                >
                  <span className="mali-ay-yan" {...(ana(a) > 0 ? { "data-d": kisaTutar(ana(a)) } : {})} style={{ "--ust": yuk(ana(a)) } as CSSProperties}>
                    {bos ? <b className="mali-ay-ince" /> : null}
                    {mod === "karsilastir" && a.onceki !== null ? <i className="mali-ay-o" style={{ height: yuk(a.onceki) }} /> : null}
                    {mod !== "masraf" ? <i className="mali-ay-t" style={{ height: yuk(a.tahsilat) }} /> : null}
                    {mod !== "karsilastir" ? <i className="mali-ay-m" style={{ height: yuk(a.masraf) }} /> : null}
                  </span>
                  <span className="mali-ay-ad" data-ad={ayKisa(a.ay).split(" ")[0]} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mali-ay-alt">
        <figcaption className="mali-ay-anahtar">
          {mod === "karsilastir" ? <><span><i className="mali-ay-t" aria-hidden="true" />{yil}</span><span><i className="mali-ay-o" aria-hidden="true" />{onceYil}</span></> : null}
          {mod === "yil" ? <><span><i className="mali-ay-t" aria-hidden="true" />Tahsilat</span><span><i className="mali-ay-m" aria-hidden="true" />Masraf</span></> : null}
          {mod === "masraf" ? <span><i className="mali-ay-m" aria-hidden="true" />Masraf</span> : null}
        </figcaption>
        {secili ? null : <p className="mali-ay-oku num" aria-live="polite">{gosterilen ? ayMetni(gosterilen, mod, yil) : ""}</p>}
      </div>
    </figure>
  );
}
